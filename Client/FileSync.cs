using System.Net.Http.Json;

namespace Client;

public static class FileSync
{
    private sealed class RemoteTree
    {
        public List<string> Files { get; } = [];
        public List<string> Folders { get; } = [];
    }

    public static async Task<int> PullAsync(HttpClient http, string cwd)
    {
        var serverTree = await FetchRemoteTreeAsync(http);
        if (serverTree is null)
            return 1;

        var localFiles = GetLocalRelativeFilePaths(cwd);
        foreach (var localFile in localFiles.Except(serverTree.Files))
        {
            File.Delete(Path.Combine(cwd, localFile));
            Console.WriteLine($"Borttagen lokalt: {localFile}");
        }

        var localFolders = GetLocalRelativeFolderPaths(cwd);
        var staleLocalFolders = localFolders
            .Except(serverTree.Folders)
            .OrderByDescending(GetPathDepth)
            .ToList();

        foreach (var localFolder in staleLocalFolders)
        {
            var fullPath = Path.Combine(cwd, localFolder);
            if (Directory.Exists(fullPath))
            {
                Directory.Delete(fullPath, recursive: true);
                Console.WriteLine($"Borttagen lokal mapp: {localFolder}");
            }
        }

        foreach (var folder in serverTree.Folders)
        {
            Directory.CreateDirectory(Path.Combine(cwd, folder));
        }

        foreach (var relativePath in serverTree.Files)
        {
            try
            {
                var encoded = EncodeRelativePath(relativePath);
                var response = await http.GetAsync($"/api/files/{encoded}");
                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Kunde inte ladda ner: {relativePath}");
                    return 1;
                }

                var fullPath = Path.Combine(cwd, relativePath);
                Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
                var content = await response.Content.ReadAsStringAsync();
                await File.WriteAllTextAsync(fullPath, content);
                Console.WriteLine($"Hämtad: {relativePath}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Fel vid nedladdning av {relativePath}: {ex.Message}");
                return 1;
            }
        }

        return 0;
    }

    public static async Task<int> PushAsync(HttpClient http, string cwd)
    {
        var localFiles = GetLocalRelativeFilePaths(cwd);
        var localFolders = GetLocalRelativeFolderPaths(cwd);

        foreach (var folder in localFolders)
        {
            try
            {
                var encoded = EncodeRelativePath(folder);
                var response = await http.PutAsync($"/api/files/{encoded}", content: null);
                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Misslyckades att skapa mapp: {folder}");
                    return 1;
                }

                Console.WriteLine($"Mapp synkad: {folder}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Skapande av mapp {folder} misslyckades: {ex.Message}");
                return 1;
            }
            catch (TaskCanceledException)
            {
                Console.WriteLine($"Skapande av mapp {folder} tog för lång tid (timeout).");
                return 1;
            }
        }

        foreach (var relativePath in localFiles)
        {
            try
            {
                var fullPath = Path.Combine(cwd, relativePath);
                var content = await File.ReadAllBytesAsync(fullPath);
                var encoded = EncodeRelativePath(relativePath);
                var response = await http.PutAsync($"/api/files/{encoded}", new ByteArrayContent(content));

                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Misslyckades att ladda upp: {relativePath}");
                    return 1;
                }

                Console.WriteLine($"Uppladdad: {relativePath}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Uppladdning av {relativePath} misslyckades: {ex.Message}");
                return 1;
            }
            catch (TaskCanceledException)
            {
                Console.WriteLine($"Uppladdning av {relativePath} tog för lång tid (timeout).");
                return 1;
            }
        }

        var serverTree = await FetchRemoteTreeAsync(http);
        if (serverTree is null)
            return 1;

        foreach (var name in serverTree.Files.Except(localFiles))
        {
            try
            {
                var encoded = EncodeRelativePath(name);
                var response = await http.DeleteAsync($"/api/files/{encoded}");
                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Misslyckades att ta bort fil på server: {name}");
                    return 1;
                }

                Console.WriteLine($"Borttagen på server: {name}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Borttagning av {name} misslyckades: {ex.Message}");
                return 1;
            }
        }

        var foldersToDelete = serverTree.Folders
            .Except(localFolders)
            .OrderByDescending(GetPathDepth)
            .ToList();

        foreach (var folder in foldersToDelete)
        {
            try
            {
                var encoded = EncodeRelativePath(folder);
                var response = await http.DeleteAsync($"/api/files/{encoded}");
                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Misslyckades att ta bort mapp på server: {folder}");
                    return 1;
                }

                Console.WriteLine($"Borttagen mapp på server: {folder}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Borttagning av mapp {folder} misslyckades: {ex.Message}");
                return 1;
            }
        }

        return 0;
    }

    private static async Task<RemoteTree?> FetchRemoteTreeAsync(HttpClient http)
    {
        try
        {
            var response = await http.GetAsync("/api/files");
            if (!response.IsSuccessStatusCode)
            {
                Console.WriteLine($"Server svarade med fel: {response.StatusCode}");
                return null;
            }
            var tree = await response.Content
                .ReadFromJsonAsync<Dictionary<string, ServerEntry>>();
            if (tree is null)
                return null;

            var result = new RemoteTree();
            FlattenTree(tree, "", result);
            return result;

        }
        catch (HttpRequestException ex)
        {
            Console.WriteLine($"Kunde inte nå servern: {ex.Message}");
            return null;
        }
        catch (TaskCanceledException)
        {
            Console.WriteLine("Anslutningen tog för lång tid (timeout).");
            return null;
        }
    }
    
    private static void FlattenTree(
        Dictionary<string, ServerEntry> entries,
        string prefix,
        RemoteTree result)
    {
        foreach (var (name, entry) in entries)
        {
            var path = string.IsNullOrEmpty(prefix) 
                ? name 
                : $"{prefix}/{name}";

            if (entry.IsFile)
            {
                result.Files.Add(path);
            }
            else if (entry.Content is not null)
            {
                result.Folders.Add(path);
                FlattenTree(entry.Content, path, result);
            }
        }
    }

    private static List<string> GetLocalRelativeFilePaths(string cwd)
        => Directory
            .EnumerateFiles(cwd, "*", SearchOption.AllDirectories)
            .Select(f => Path.GetRelativePath(cwd, f).Replace('\\', '/'))
            .ToList();

    private static List<string> GetLocalRelativeFolderPaths(string cwd)
        => Directory
            .EnumerateDirectories(cwd, "*", SearchOption.AllDirectories)
            .Select(d => Path.GetRelativePath(cwd, d).Replace('\\', '/'))
            .ToList();

    private static int GetPathDepth(string path)
        => path.Count(ch => ch == '/');

    private static string EncodeRelativePath(string relativePath)
        => Uri.EscapeDataString(relativePath).Replace("%2F", "/");
}