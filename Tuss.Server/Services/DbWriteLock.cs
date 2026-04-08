namespace Tuss.Server.Services;

/// <summary>
/// Singleton-lås för alla skrivoperationer mot SQLite.
/// Förhindrar (check-then-act) race conditions vid parallella requests.
/// Kombinerar request-CancellationToken med applikationens shutdown-token så att
/// väntande trådar aldrig hänger vid server-nedstängning.
/// Sealed är ett designval så att jag vet att klassen inte ska ärvas från (iom IDisposable inte ska ärvas enligt StackOverflow).
/// Du får gärna komma med motargument om du misstycker eller tänker annorlunda.
/// </summary>
public sealed class DbWriteLock(IHostApplicationLifetime appLifetime) : IDisposable
{
    private readonly SemaphoreSlim _semaphore = new(1, 1);
    private readonly CancellationToken _appStopping = appLifetime.ApplicationStopping;

    /// <summary>
    /// Väntar asynkront på låset och returnerar ett IDisposable som släpper det.
    /// Kastar OperationCanceledException om klienten kopplar från ELLER servern stängs.
    /// Användning: using var _ = await writeLock.AcquireAsync(ct);
    /// </summary>
    public async Task<IDisposable> AcquireAsync(CancellationToken requestCt = default)
    {
        // Skapa en länkad token enbart om requestCt faktiskt kan avbrytas.
        // På så sätt undviker vi onödiga allokeringar för anrop utan CT.
        CancellationTokenSource? linked = requestCt.CanBeCanceled
            ? CancellationTokenSource.CreateLinkedTokenSource(requestCt, _appStopping)
            : null;

        try
        {
            await _semaphore.WaitAsync(linked?.Token ?? _appStopping);
            return new Releaser(_semaphore);
        }
        finally
        {
            // Dispose linked CTS oavsett om WaitAsync kastade eller inte.
            linked?.Dispose();
        }
    }

    public void Dispose() => _semaphore.Dispose();

    // Intern hjälpklass som garanterar att Release alltid anropas exakt en gång.
    private sealed class Releaser(SemaphoreSlim semaphore) : IDisposable
    {
        private bool _disposed;
        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            semaphore.Release();
        }
    }
}
