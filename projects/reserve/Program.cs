using Microsoft.Data.Sqlite;

var app = WebApplication.CreateBuilder(args).Build();
var connectionString = new SqliteConnectionStringBuilder {
    DataSource = Environment.GetEnvironmentVariable("RESERVE_DB") ?? "seats.db",
    DefaultTimeout = 5
}.ToString();

using (var db = new SqliteConnection(connectionString))
{
    db.Open();
    using var init = db.CreateCommand();
    init.CommandText = """
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS bookings (
            seat INTEGER PRIMARY KEY CHECK(seat BETWEEN 1 AND 100),
            request_id TEXT UNIQUE NOT NULL
        );
        """;
    init.ExecuteNonQuery();
}

app.MapPost("/bookings", (Booking b) =>
{
    if (b.Seat is < 1 or > 100 || b.RequestId == Guid.Empty)
        return Results.BadRequest();
    using var db = new SqliteConnection(connectionString);
    db.Open();
    try
    {
        // Both guarantees are enforced by the database, including across processes.
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            INSERT INTO bookings VALUES ($seat, $id) ON CONFLICT DO NOTHING
            """;
        cmd.Parameters.AddWithValue("$seat", b.Seat);
        cmd.Parameters.AddWithValue("$id", b.RequestId.ToString());
        if (cmd.ExecuteNonQuery() == 1)
            return Results.Json(new { b.Seat, state = "created" }, statusCode: 201);

        cmd.CommandText = "SELECT seat FROM bookings WHERE request_id=$id";
        var existing = cmd.ExecuteScalar();
        if (existing is long seat && seat == b.Seat)
            return Results.Ok(new { b.Seat, state = "replayed" });
        return Results.Conflict(new { state = existing is null ? "occupied" : "key_reused" });
    }
    catch (SqliteException e) when (e.SqliteErrorCode is 5 or 6)
    {
        return Results.StatusCode(503);
    }
});
app.Run();

record Booking(int Seat, Guid RequestId);
