using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var file = Environment.GetEnvironmentVariable("DISPATCH_DB") ?? "dispatch.db";
builder.Services.AddDbContext<Store>(o => o.UseSqlite(
    new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder { DataSource=file }.ToString()));
var receiver = new Uri(builder.Configuration["Receiver"] ?? "http://127.0.0.1:5099/events");
if (!receiver.IsLoopback || receiver.Scheme != "http")
    throw new InvalidOperationException("Demo accepts a local HTTP receiver only.");
builder.Services.AddHttpClient("events", client => {
    client.BaseAddress = receiver;
    client.Timeout = TimeSpan.FromSeconds(2);
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect=false });
builder.Services.AddHostedService<Publisher>();
var app = builder.Build();
using (var scope = app.Services.CreateScope())
    await scope.ServiceProvider.GetRequiredService<Store>().Database.EnsureCreatedAsync();

app.MapPost("/tickets", async (Ticket ticket, Store db) => {
    if (ticket.Id == Guid.Empty || string.IsNullOrWhiteSpace(ticket.Subject) || ticket.Subject.Length > 120)
        return Results.BadRequest();
    var known = await db.Tickets.AsNoTracking().SingleOrDefaultAsync(t=>t.Id==ticket.Id);
    if (known is not null)
        return known.Subject==ticket.Subject ? Results.Ok(known) : Results.Conflict();
    // A concurrent insert can still win after this fast path.
    db.Tickets.Add(ticket);
    db.Outbox.Add(new Delivery { Id=ticket.Id });
    try {
        // EF Core commits both inserts in a single transaction.
        await db.SaveChangesAsync();
        return Results.Accepted($"/deliveries/{ticket.Id}", ticket);
    } catch (DbUpdateException e) when (e.InnerException is Microsoft.Data.Sqlite.SqliteException { SqliteErrorCode:19 }) {
        var original = await db.Tickets.AsNoTracking().SingleAsync(t=>t.Id==ticket.Id);
        return original.Subject==ticket.Subject ? Results.Ok(original) : Results.Conflict();
    }
});
app.MapGet("/deliveries/{id:guid}", async (Guid id, Store db) =>
    await db.Outbox.FindAsync(id) is Delivery d ? Results.Ok(d) : Results.NotFound());
app.MapPost("/deliveries/{id:guid}/retry", async (Guid id, Store db) => {
    int changed = await db.Outbox.Where(x=>x.Id==id && x.State=="dead")
        .ExecuteUpdateAsync(s=>s.SetProperty(x=>x.State,"pending")
            .SetProperty(x=>x.Attempts,0).SetProperty(x=>x.Due,0L));
    return changed==1 ? Results.Accepted() : Results.Conflict();
});
app.Run();

record Ticket(Guid Id, string Subject);
class Delivery {
    public Guid Id {get;set;}
    public string State {get;set;}="pending";
    public int Attempts {get;set;}
    public long Due {get;set;}
    public int? LastStatus {get;set;}
}
class Store(DbContextOptions<Store> options) : DbContext(options) {
    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<Delivery> Outbox => Set<Delivery>();
    protected override void OnModelCreating(ModelBuilder b) {
        b.Entity<Delivery>().HasIndex(x=>new {x.State,x.Due});
        b.Entity<Delivery>().HasOne<Ticket>().WithOne().HasForeignKey<Delivery>(x=>x.Id);
    }
}

