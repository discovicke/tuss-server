using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace Tuss.Server.Hubs;

/// <summary>
/// SignalR-hub för realtidsnotifikationer om filändringar.
/// Lyssnar på /api/events/signalr.
/// </summary>

public record ConnectedClient(string ConnectionId, string Ip, string UserAgent, DateTime ConnectedAt);

public class FileHub : Hub
{
    public static readonly ConcurrentDictionary<string, ConnectedClient> ActiveClients = new();

    public override async Task OnConnectedAsync()
    {
        var http = Context.GetHttpContext();
        var ip = http?.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var userAgent = http?.Request.Headers.UserAgent.ToString() ?? "unknown";
        ActiveClients[Context.ConnectionId] = new ConnectedClient(Context.ConnectionId, ip, userAgent, DateTime.UtcNow);
        await Clients.All.SendAsync("ClientsChanged");
        await base.OnConnectedAsync();
    }
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        ActiveClients.TryRemove(Context.ConnectionId, out _);
        await Clients.All.SendAsync("ClientsChanged");
        await base.OnDisconnectedAsync(exception);
    }
}

