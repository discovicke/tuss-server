using Tuss.Server.Helpers;
using Tuss.Server.Services;

namespace Tuss.Server.Endpoints;

/// <summary>
/// Ruttdefinitioner för CRUD-operationer på filer och mappar.
/// </summary>
public static class FileEndpoints
{
    public static void MapFileEndpoints(this IEndpointRouteBuilder app)
    {
        // GET /api/files – alla filer och mappar (top-level med nästlat innehåll)
        app.MapGet("/api/files", (FileRepository files) =>
        {
            var all    = files.GetAll();
            var result = new Dictionary<string, object>();

            foreach (var f in all)
            {
                if (f.Name.Contains('/')) continue;
                result[f.Name] = f.IsFile
                    ? FileDtoMapper.ToDto(f)
                    : FileDtoMapper.ToFolderDto(f, files);
            }

            return Results.Ok(result);
        });

        // GET /api/files/{*path} – hämta fil (innehåll) eller mapp (JSON)
        app.MapGet("/api/files/{*path}", (string path, FileRepository files, HttpContext context) =>
        {
            var entry = files.GetByName(path);
            if (entry is null) return Results.NotFound();

            if (entry.IsFile)
            {
                var (stream, mimeType) = files.OpenRead(entry);
                if (stream is null) return Results.NotFound();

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
                    ? FileDtoMapper.ToDto(child)
                    : FileDtoMapper.ToFolderDto(child, files);
            }

            return Results.Ok(result);
        });

        // POST /api/files/{*path} – skapa fil (med body) eller mapp (utan body)
        app.MapPost("/api/files/{*path}", async (string path, FileRepository files, HttpContext context) =>
        {
            if (!FileDtoMapper.HasBody(context))
            {
                var created = files.CreateFolder(path);
                return created ? Results.Ok() : Results.Conflict();
            }

            var (content, mimeType) = await context.Request.ReadFileContentAsync(path);
            var fileCreated = await files.TryCreateAsync(path, content, mimeType);
            return fileCreated ? Results.Ok() : Results.Conflict();
        });

        // PUT /api/files/{*path} – skapa/uppdatera fil eller mapp
        app.MapPut("/api/files/{*path}", async (string path, FileRepository files, HttpContext context) =>
        {
            if (!FileDtoMapper.HasBody(context))
            {
                files.UpsertFolder(path);
                return Results.Ok();
            }

            var (content, mimeType) = await context.Request.ReadFileContentAsync(path);
            await files.UpsertAsync(path, content, mimeType);
            return Results.Ok();
        });

        // HEAD /api/files/{*path}
        app.MapMethods("/api/files/{*path}", ["HEAD"], (string path, FileRepository files, HttpContext context) =>
        {
            var entry = files.GetByName(path);
            if (entry is null) return Results.NotFound();
            FileDtoMapper.ApplyHeaders(context, entry);
            return Results.Ok();
        });

        // DELETE /api/files/{*path} – soft delete (papperskorg)
        app.MapDelete("/api/files/{*path}", (string path, FileRepository files) =>
        {
            files.DeleteEntry(path);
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
        app.MapPost("/api/trash/{id:long}/restore", (long id, FileRepository files) =>
        {
            files.RestoreEntry(id);
            return Results.Ok();
        });

        // DELETE /api/trash/{id:long} – töm papperskorgen (hard delete)
        app.MapDelete("/api/trash/{id:long}", (long id, FileRepository files) =>
        {
            files.HardDeleteEntry(id);
            return Results.Ok();
        });

        // PATCH /api/files/{*path} – flytta fil/mapp
        app.MapMethods("/api/files/{*path}", ["PATCH"], (string path, string newPath, FileRepository files) =>
        {
            path    = Uri.UnescapeDataString(path);
            newPath = Uri.UnescapeDataString(newPath);
            files.MoveEntry(path, newPath);
            return Results.Ok();
        });
    }
}

