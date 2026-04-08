using Microsoft.AspNetCore.SignalR;
using Tuss.Server.Hubs;
using Tuss.Server.Services;

namespace Tuss.Server.Endpoints;

/// <summary>
/// Ruttdefinitioner för versionshantering av filer.
/// </summary>
public static class VersionEndpoints
{
    public static void MapVersionEndpoints(this IEndpointRouteBuilder app)
    {
        // Lista alla versioner av en fil baserat på namn
        app.MapGet("/api/files/{filename}/versions",
            (string filename, FileRepository files, VersionRepository versions) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) 
                    return Results.NotFound();

                var result = versions.GetVersions(file.Id).Select(v => new
                {
                    version   = v.Version,
                    createdAt = v.CreatedAt,
                    bytes     = v.Bytes,
                    mimeType  = v.MimeType,
                    path      = v.PathSnapshot,
                    isDiff    = v.IsDiff,
                    isCurrent = v.Version == (file.CurrentVersion ?? 1),
                });

                return Results.Ok(result);
            });

        // Lista alla versioner baserat på File ID (säkrare vid flytt/radering)
        app.MapGet("/api/versions/{fileId:long}",
            (long fileId, FileRepository files, VersionRepository versions) =>
            {
                var file = files.GetById(fileId);
                if (file is null) return Results.NotFound();

                var result = versions.GetVersions(fileId).Select(v => new
                {
                    version   = v.Version,
                    createdAt = v.CreatedAt,
                    bytes     = v.Bytes,
                    mimeType  = v.MimeType,
                    path      = v.PathSnapshot,
                    isDiff    = v.IsDiff,
                    isCurrent = v.Version == (file.CurrentVersion ?? 1),
                });

                return Results.Ok(result);
            });

        // Hämta en specifik version av en fil
        app.MapGet("/api/files/{filename}/versions/{version:int}",
            (string filename, int version, FileRepository files, VersionRepository versions) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) 
                    return Results.NotFound();

                var (content, mimeType) = versions.GetContent(file.Id, version);
                return content is null 
                    ? Results.NotFound() 
                    : Results.File(content, mimeType);
            });

        // Hämta en specifik version baserat på ID och version
        app.MapGet("/api/versions/{fileId:long}/{version:int}",
            (long fileId, int version, FileRepository files, VersionRepository versions) =>
            {
                var (content, mimeType) = versions.GetContent(fileId, version);
                return content is null 
                    ? Results.NotFound() 
                    : Results.File(content, mimeType);
            });

        // Återställ en specifik version
        app.MapPost("/api/files/{filename}/versions/{version:int}/restore",
            async (string filename, int version, FileRepository files, VersionRepository versions, 
                IHubContext<FileHub> hub, CancellationToken ct) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) 
                    return Results.NotFound();

                var (content, mimeType) = versions.GetContent(file.Id, version);
                if (content is null) 
                    return Results.NotFound();
                
                // Vid restore skapar vi en NY version med det gamla innehållet
                await files.UpsertAsync(filename, content, mimeType, ct);
                await hub.Clients.All.SendAsync("Event", (int)SyncEventType.FileUpdated, filename, ct);
                return Results.Ok();
            });
    }
}
