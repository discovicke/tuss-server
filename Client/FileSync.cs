using System.Net.Http.Json;
using System.Text.Json;

namespace Client;

public static class FileSync
{
    public static async Task<int> PullAsync(HttpClient http, string cwd)
    {
        var serverFiles = await FetchFlatFileListAsync(http);
        if (serverFiles is null) 
            return 1;

        var localRelative = GetLocalRelativePaths(cwd);
        foreach (var local in localRelative.Except(serverFiles))
        {
            File.Delete(Path.Combine(cwd, local));
            Console.WriteLine($"Borttagen lokalt: {local}");
        }
        
        foreach (var relativePath in serverFiles)
        {
            try
            {
                var response = await http.GetAsync($"/api/files/{relativePath}");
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
        var localFiles = GetLocalRelativePaths(cwd);

        foreach (var relativePath in localFiles)
        {
            try
            {
                var fullPath = Path.Combine(cwd, relativePath);
                var content = await File.ReadAllBytesAsync(fullPath);
                var encoded = Uri.EscapeDataString(relativePath).Replace("%2F", "/");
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

        var serverFiles = await FetchFlatFileListAsync(http);
        if (serverFiles is null) return 1;

        foreach (var name in serverFiles.Except(localFiles))
        {
            try
            {
                var encoded = Uri.EscapeDataString(name).Replace("%2F", "/");
                await http.DeleteAsync($"/api/files/{encoded}");
                Console.WriteLine($"Borttagen på server: {name}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Borttagning av {name} misslyckades: {ex.Message}");
                return 1;
            }
        }

        return 0;
    }

    private static async Task<List<string>?> FetchFlatFileListAsync(HttpClient http)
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
            
            var result = new List<string>();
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
        List<string> result)
    {
        foreach (var (name, entry) in entries)
        {
            var path = string.IsNullOrEmpty(prefix) 
                ? name 
                : $"{prefix}/{name}";

            if (entry.IsFile)
                result.Add(path);
            else if (entry.Content is not null)
                FlattenTree(entry.Content, path, result);
        }
    }

    private static List<string> GetLocalRelativePaths(string cwd)
    {
        return Directory
            .EnumerateFiles(cwd, "*", SearchOption.AllDirectories)
            .Select(f => Path.GetRelativePath(cwd, f).Replace('\\', '/'))
            .ToList();
    }
}