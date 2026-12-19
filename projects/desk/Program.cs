using Npgsql;
using StackExchange.Redis;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
await using var db = NpgsqlDataSource.Create(Environment.GetEnvironmentVariable("DESK_DB") ??
    "Host=127.0.0.1;Port=55439;Username=postgres;Database=postgres");
using var redis = await ConnectionMultiplexer.ConnectAsync(
    (Environment.GetEnvironmentVariable("CACHE") ?? "127.0.0.1:16379") + ",abortConnect=false,connectTimeout=800,asyncTimeout=500");
var cache = redis.GetDatabase();
await using (var init = db.CreateCommand("""
    CREATE TABLE IF NOT EXISTS deals(
        id serial PRIMARY KEY, title varchar(80) NOT NULL, amount int NOT NULL CHECK(amount>0),
        stage int NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 2), version int DEFAULT 1 NOT NULL);
    CREATE TABLE IF NOT EXISTS deal_log(
        seq serial PRIMARY KEY, deal int REFERENCES deals, stage int NOT NULL);
    """)) await init.ExecuteNonQueryAsync();

async Task<IResult> Board(HttpResponse response)
{
    // A committed change produces a new cache key. Old readers cannot overwrite newer data.
    await using var cursor = db.CreateCommand("SELECT coalesce(max(seq),0) FROM deal_log");
    var key = "desk:v1:" + await cursor.ExecuteScalarAsync();
    try
    {
        if (redis.IsConnected && await cache.StringGetAsync(key) is { HasValue: true } hit)
        {
            response.Headers["X-Cache"] = "HIT";
            return Results.Content(hit.ToString(), "application/json");
        }
    }
    catch (RedisException) { }
    response.Headers["X-Cache"] = "MISS";
    await using var query = db.CreateCommand("""
        SELECT json_build_object('rows',coalesce(json_agg(d ORDER BY id DESC),'[]'))::text FROM deals d
        """);
    var body = (string)(await query.ExecuteScalarAsync())!;
    try
    {
        if (redis.IsConnected) await cache.StringSetAsync(key, body, TimeSpan.FromSeconds(30));
    }
    catch (RedisException) { }
    return Results.Content(body, "application/json");
}
app.MapGet("/api/desk", Board);
app.MapPost("/api/desk", async (Edit e, HttpResponse response) =>
{
    await using var conn = await db.OpenConnectionAsync();
    await using var tx = await conn.BeginTransactionAsync();
    // Serialize the short journal commit so version keys follow commit order.
    await using (var gate = new NpgsqlCommand("SELECT pg_advisory_xact_lock(726184)", conn, tx))
        await gate.ExecuteNonQueryAsync();
    await using var cmd = new NpgsqlCommand { Connection = conn, Transaction = tx };
    if (e.Id == 0)
    {
        if (string.IsNullOrWhiteSpace(e.Title) || e.Title.Length > 80 || e.Amount is < 1 or > 100000000)
            return Results.BadRequest();
        cmd.CommandText = "INSERT INTO deals(title,amount) VALUES (@title,@amount) RETURNING id";
        cmd.Parameters.AddWithValue("title", e.Title.Trim());
        cmd.Parameters.AddWithValue("amount", e.Amount);
    }
    else
    {
        if (e.Stage is < 0 or > 2) return Results.BadRequest();
        cmd.CommandText = """
            UPDATE deals SET stage=@stage,version=version+1
            WHERE id=@id AND version=@version AND abs(stage-@stage)=1 RETURNING id
            """;
        cmd.Parameters.AddWithValue("stage", e.Stage);
        cmd.Parameters.AddWithValue("id", e.Id);
        cmd.Parameters.AddWithValue("version", e.Version);
    }
    if (await cmd.ExecuteScalarAsync() is not int id) return Results.Conflict();
    await using var log = new NpgsqlCommand("INSERT INTO deal_log(deal,stage) SELECT id,stage FROM deals WHERE id=@id", conn, tx);
    log.Parameters.AddWithValue("id", id);
    await log.ExecuteNonQueryAsync();
    await tx.CommitAsync();
    return await Board(response);
});
app.Run();
record Edit(int Id, int Version, int Stage, string? Title, int Amount);
