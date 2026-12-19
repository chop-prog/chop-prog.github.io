using Microsoft.EntityFrameworkCore;

class Publisher(IServiceScopeFactory scopes, IHttpClientFactory clients) : BackgroundService {
    static long Now => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

    protected override async Task ExecuteAsync(CancellationToken stop) {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(150));
        using var client = clients.CreateClient("events");
        while (await timer.WaitForNextTickAsync(stop)) {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<Store>();
            long now = Now;
            var d = await db.Outbox.Where(x=>x.State=="pending" && x.Due<=now)
                .OrderBy(x=>x.Due).FirstOrDefaultAsync(stop);
            if (d is null) continue;
            var ticket = await db.Tickets.SingleAsync(x=>x.Id==d.Id,stop);
            using var request = new HttpRequestMessage(HttpMethod.Post, client.BaseAddress) {
                Content=JsonContent.Create(new { type="ticket.created", ticket })
            };
            await request.Content.LoadIntoBufferAsync(stop);
            request.Headers.Add("Idempotency-Key",d.Id.ToString());
            int status;
            try {
                using var response = await client.SendAsync(request, stop);
                status = (int)response.StatusCode;
            } catch (HttpRequestException) { status=0; }
              catch (OperationCanceledException) when (!stop.IsCancellationRequested) { status=0; }
            d.Attempts++;
            d.LastStatus=status;
            bool transient = status is 0 or 408 or 429 or >=500;
            d.State = status is >=200 and <300 ? "sent" :
                transient && d.Attempts<4 ? "pending" : "dead";
            d.Due = d.State=="pending" ? Now + (500L << (d.Attempts-1)) : 0;
            await db.SaveChangesAsync(stop);
        }
    }
}

