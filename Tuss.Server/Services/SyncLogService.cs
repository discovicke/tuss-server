using System.Collections.Concurrent;

namespace Tuss.Server.Services;

public record SyncEntry(string Machine, string LastCommand, string Ip, DateTime LastSync);

public class SyncLogService
{
    private readonly ConcurrentDictionary<string, SyncEntry> _log = new();
    public IEnumerable<SyncEntry> All => _log.Values;
    
    public void Record(string machine, string command, string ip)
    => _log[machine] = new SyncEntry(machine, command, ip, DateTime.UtcNow);
}