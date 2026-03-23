namespace Tuss.Server.Hubs;

/// <summary>
/// Typ av händelse som skickas via SignalR.
/// </summary>
public enum FileEventType
{
    FileCreated,
    FileUpdated,
    FileDeleted,
    FolderCreated,
    FolderUpdated,
    FolderDeleted,
}

