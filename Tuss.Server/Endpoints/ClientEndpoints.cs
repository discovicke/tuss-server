using Microsoft.AspNetCore.SignalR;
using Tuss.Server.Hubs;

namespace Tuss.Server.Endpoints;

public static class ClientEndpoints
{
    public static void MapClientEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/clients", () =>
        {
            var clients = FileHub.ActiveClients.Values.Select(c => new
            {
                c.Ip,
                c.UserAgent,
                c.ConnectedAt
            });
            return Results.Ok(clients);
        });
    }
}