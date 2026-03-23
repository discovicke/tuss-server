using Microsoft.AspNetCore.SignalR;

namespace Tuss.Server.Hubs;

/// <summary>
/// SignalR-hub för realtidsnotifikationer om filändringar.
/// Lyssnar på /api/events/signalr.
/// </summary>
public class FileHub : Hub;

