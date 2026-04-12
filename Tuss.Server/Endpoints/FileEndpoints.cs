using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.StaticFiles;
using Tuss.Server.Helpers;
using Tuss.Server.Hubs;
using Tuss.Server.Services;

namespace Tuss.Server.Endpoints;

/// <summary>
/// Ruttdefinitioner för CRUD-operationer på filer och mappar.
/// </summary>
public static class FileEndpoints
{
    private static readonly FileExtensionContentTypeProvider ContentTypeProvider = new();
    public static void MapFileEndpoints(this IEndpointRouteBuilder app)
    {
        // GET /api/files – alla filer och mappar (top-level med nästlat innehåll)
        app.MapGet("/api/files", (FileRepository files) =>
        {
            var all = files.GetAll();
            var result = new Dictionary<string, object>();

            foreach (var file in all)
            {
                if (file.Name.Contains('/')) 
                    continue;
                result[file.Name] = file.IsFile
                    ? FileDtoMapper.ToFileDto(file)
                    : FileDtoMapper.ToFolderDto(file, files);
            }
            return Results.Ok(result);
        });

        // GET /api/files/{*path} – hämta fil (innehåll) eller mapp (JSON)
        app.MapGet("/api/files/{*path}", (
            string path, FileRepository files, HttpContext context, SyncLogService syncLog) =>
        {
            var machine = context.Request.Headers["X-Machine-Name"].ToString();
            if (!string.IsNullOrEmpty(machine))
            {
                var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                syncLog.Record(machine, $"GET {path}", ip);
            }
            var entry = files.GetByName(path);
            if (entry is null) 
                return Results.NotFound();

            if (entry.IsFile)
            {
                var (stream, mimeType) = files.OpenRead(entry);
                if (stream is null) 
                    return Results.NotFound();

                // Fallback: härleda MIME-typ från filändelsen om lagrad typ är okänd/generisk
                if (string.IsNullOrEmpty(mimeType) || mimeType == "application/octet-stream")
                {
                    ContentTypeProvider.TryGetContentType(entry.Name, out var fallback);
                    if (!string.IsNullOrEmpty(fallback)) 
                        mimeType = fallback;
                }

                FileDtoMapper.ApplyHeaders(context, entry);
                return Results.Stream(stream, mimeType);
            }

            var children = files.GetDirectChildren(path);
            var result   = new Dictionary<string, object>();
            var prefix   = path + "/";

            foreach (var child in children)
            {
                var shortName = child.Name[prefix.Length..];
                result[shortName] = child.IsFile
                    ? FileDtoMapper.ToFileDto(child)
                    : FileDtoMapper.ToFolderDto(child, files);
            }

            return Results.Ok(result);
        });

        // POST /api/files/{*path} – skapa fil (med body) eller mapp (utan body)
        app.MapPost("/api/files/{*path}", async (string path, FileRepository files, HttpContext context, 
            IHubContext<FileHub> hub, CancellationToken ct) =>
        {
            if (!FileDtoMapper.HasBody(context))
            {
                var created = await files.CreateFolderAsync(path, ct);
                if (created)
                    await hub.Clients.All.SendAsync("Event", (int)SyncEventType.FolderCreated, path, ct);
                return created 
                    ? Results.Ok() 
                    : Results.Conflict();
            }

            var (content, mimeType) = await context.Request.ReadFileContentAsync(path, ct);
            var fileCreated = await files.TryCreateAsync(path, content, mimeType, ct);
            if (fileCreated)
                await hub.Clients.All.SendAsync("Event", (int)SyncEventType.FileCreated, path, ct);
            
            return fileCreated 
                ? Results.Ok() 
                : Results.Conflict();
        });

        // PUT /api/files/{*path} – skapa/uppdatera fil eller mapp
        app.MapPut("/api/files/{*path}", async (
            string path, FileRepository files, HttpContext context, 
            IHubContext<FileHub> hub, SyncLogService syncLog, CancellationToken ct) =>
        {
            var machine = context.Request.Headers["X-Machine-Name"].ToString();
            if (!string.IsNullOrEmpty(machine))
            {
                var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                syncLog.Record(machine, $"push", ip);
            }
            var existedBefore = files.GetByName(path) is not null;

            if (!FileDtoMapper.HasBody(context))
            {
                await files.UpsertFolderAsync(path, ct);
                var folderEvent = existedBefore 
                    ? SyncEventType.FileUpdated 
                    : SyncEventType.FolderCreated;
                await hub.Clients.All.SendAsync("Event", (int)folderEvent, path, ct);
                return Results.Ok();
            }

            var (content, mimeType) = await context.Request.ReadFileContentAsync(path, ct);
            await files.UpsertAsync(path, content, mimeType, ct);
            var fileEvent = existedBefore 
                ? SyncEventType.FileUpdated 
                : SyncEventType.FileCreated;
            await hub.Clients.All.SendAsync("Event", (int)fileEvent, path, ct);
            return Results.Ok();
        });

        // POST /api/favorite/{*path} – toggla favorit
        app.MapPost("/api/favorite/{*path}", async (string path, FileRepository files, CancellationToken ct) =>
        {
            var toggled = await files.ToggleFavoriteAsync(path, ct);
            return toggled 
                ? Results.Ok() 
                : Results.NotFound();
        });

        // HEAD /api/files/{*path}
        app.MapMethods("/api/files/{*path}", ["HEAD"], (string path, FileRepository files, HttpContext context) =>
        {
            var entry = files.GetByName(path);
            if (entry is null) 
                return Results.NotFound();
            FileDtoMapper.ApplyHeaders(context, entry);
            return Results.Ok();
        });

        // DELETE /api/files/{*path} – soft delete (papperskorg)
        app.MapDelete("/api/files/{*path}", async (string path, FileRepository files, IHubContext<FileHub> hub,
            CancellationToken ct) =>
        {
            var entry = files.GetByName(path);
            await files.DeleteEntryAsync(path, ct);
            var eventType = entry is { IsFile: true } 
                ? SyncEventType.FileDeleted 
                : SyncEventType.FolderDeleted;
            await hub.Clients.All.SendAsync("Event", (int)eventType, path, ct);
            return Results.Ok();
        });

        // ─── Papperskorg (Trash) ───────────────────────────────────────────────

        // GET /api/trash – lista raderade filer
        app.MapGet("/api/trash", (FileRepository files) =>
        {
            var deleted = files.GetDeleted();
            return Results.Ok(deleted.Select(f => new {
                f.Id,
                f.Name,
                f.DeletedAt,
                f.IsFile,
                f.Bytes,
                f.Extension
            }));
        });

        // POST /api/trash/{id:long}/restore – återställ från papperskorg
        app.MapPost("/api/trash/{id:long}/restore", async (long id, FileRepository files,
            CancellationToken ct) =>
        {
            await files.RestoreEntryAsync(id, ct);
            return Results.Ok();
        });

        // DELETE /api/trash/{id:long} – töm papperskorgen (hard delete)
        app.MapDelete("/api/trash/{id:long}", async (long id, FileRepository files,
            CancellationToken ct) =>
        {
            await files.HardDeleteEntryAsync(id, ct);
            return Results.Ok();
        });

        // PATCH /api/files/{*path} – flytta fil/mapp
        app.MapMethods("/api/files/{*path}", ["PATCH"], async (string path, string newPath, 
            FileRepository files, IHubContext<FileHub> hub, CancellationToken ct) =>
        {
            path    = Uri.UnescapeDataString(path);
            newPath = Uri.UnescapeDataString(newPath);
            var entry = files.GetByName(path);
            await files.MoveEntryAsync(path, newPath, ct);

            var moveType = entry is { IsFile: true } 
                ? SyncEventType.FileMoved 
                : SyncEventType.FolderMoved;
            await hub.Clients.All.SendAsync("Event", (int)moveType, path, newPath, ct);
            return Results.Ok();
        });
    }
}

