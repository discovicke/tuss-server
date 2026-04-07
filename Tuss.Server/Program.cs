using Tuss.Server.Endpoints;
using Tuss.Server.Hubs;
using Microsoft.EntityFrameworkCore;
using Tuss.Server.Services;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 1_000_000_000; // 1 GB
});

builder.Services.AddOpenApi();
builder.Services.AddCors();
builder.Services.AddSignalR();


// Registrera databasen och repositories
var dbPath = Path.Combine(builder.Environment.ContentRootPath, "tuss.db");
builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlite($"Data Source={dbPath}"));
builder.Services.AddScoped<DatabaseService>();
builder.Services.AddScoped<DiffService>();
builder.Services.AddScoped<VersionRepository>();
builder.Services.AddScoped<FileRepository>();
builder.Services.AddSingleton<SyncLogService>();

var app = builder.Build();

// Skapa tabellerna om de inte finns (körs en gång vid uppstart)
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<DatabaseService>().Initialize();
}

// ─── Middleware ───────────────────────────────────────────────────────────────

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors(x => x
    .AllowAnyOrigin()
    .AllowAnyMethod()
    .AllowAnyHeader());

app.UseDefaultFiles();
app.UseStaticFiles();

// ─── Endpoints ───────────────────────────────────────────────────────────────

app.MapBulkEndpoints();       // Måste registreras före fil-endpoints (mer specifika rutter först)
app.MapVersionEndpoints();
app.MapFileEndpoints();
app.MapClientEndpoints();
app.MapGet("/api/sync-log", (SyncLogService syncLog) => Results.Ok(syncLog.All));

// ─── SignalR ─────────────────────────────────────────────────────────────────

app.MapHub<FileHub>("/api/events/signalr");

// ─── SPA fallback ────────────────────────────────────────────────────────────

app.MapFallback(async context =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return;
    }

    context.Response.ContentType = "text/html; charset=utf-8";
    await context.Response.SendFileAsync(Path.Combine(app.Environment.WebRootPath, "index.html"));
});

app.Run();


