using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.StaticFiles;
using Tuss.Server.Hubs;
using Tuss.Server.Models;
using Tuss.Server.Services;

namespace Tuss.Server.Endpoints;

/// <summary>
/// Ruttdefinitioner för bulk-operationer (radera, flytta, ladda upp).
/// </summary>
public static class BulkEndpoints
{
    private static readonly FileExtensionContentTypeProvider ContentTypeProvider = new();
    public static void MapBulkEndpoints(this IEndpointRouteBuilder app)
    {
        // Bulk-radera
        app.MapPost("/api/files/bulk-delete", async (string[] paths, FileRepository files, IHubContext<FileHub> hub) =>
        {
            foreach (var path in paths)
            {
                var entry = files.GetByName(path);
                files.DeleteEntry(path);
                var eventType = entry is { IsFile: true } 
                    ? SyncEventType.FileDeleted 
                    : SyncEventType.FolderDeleted;
                await hub.Clients.All.SendAsync("Event", (int)eventType, path);
            }
            return Results.Ok();
        });

        // Bulk-flytta
        app.MapPost("/api/files/bulk-move", async (BulkMoveRequest req, FileRepository files, IHubContext<FileHub> hub) =>
        {
            foreach (var name in req.paths)
            {
                var entry = files.GetByName(name);
                var shortName = name.Contains('/') ? name[(name.LastIndexOf('/') + 1)..] : name;
                var newName = string.IsNullOrEmpty(req.targetFolder)
                    ? shortName
                    : $"{req.targetFolder}/{shortName}";

                files.MoveEntry(name, newName);

                var deleteType = entry is { IsFile: true } 
                    ? SyncEventType.FileDeleted 
                    : SyncEventType.FolderDeleted;
                var createType = entry is { IsFile: true } 
                    ? SyncEventType.FileCreated 
                    : SyncEventType.FolderCreated;
                await hub.Clients.All.SendAsync("Event", (int)deleteType, name);
                await hub.Clients.All.SendAsync("Event", (int)createType, newName);
            }
            return Results.Ok();
        });

        // Bulk-importera (upload)
        app.MapPost("/api/files/bulk-upload", async (HttpRequest request, FileRepository files, IHubContext<FileHub> hub) =>
        {
            if (!request.HasFormContentType)
                return Results.BadRequest("Missing form content");

            var form         = await request.ReadFormAsync();
            var targetFolder = form["targetFolder"].ToString();

            foreach (var file in form.Files)
            {
                var path = string.IsNullOrEmpty(targetFolder)
                    ? file.FileName
                    : $"{targetFolder}/{file.FileName}";

                var existedBefore = files.GetByName(path) is not null;

                using var ms = new MemoryStream();
                await file.CopyToAsync(ms);

                // Härleda MIME-typ från filändelsen om webbläsaren inte angett en giltig typ
                var mimeType = file.ContentType;
                if (string.IsNullOrEmpty(mimeType) || mimeType == "application/octet-stream")
                {
                    ContentTypeProvider.TryGetContentType(file.FileName, out mimeType);
                    mimeType ??= "application/octet-stream";
                }

                await files.UpsertAsync(path, ms.ToArray(), mimeType);

                var eventType = existedBefore 
                    ? SyncEventType.FileUpdated 
                    : SyncEventType.FileCreated;
                await hub.Clients.All.SendAsync("Event", (int)eventType, path);
            }
            return Results.Ok();
        });
    }
}

