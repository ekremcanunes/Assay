namespace market_service.Clients;

public interface ITwelveDataClient
{
    // Bir borsanın tam hisse listesi (/stocks). Hata ya da boş cevapta boş liste döner.
    Task<List<TwelveDataListing>> GetStocksAsync(string exchange, CancellationToken ct);
}
