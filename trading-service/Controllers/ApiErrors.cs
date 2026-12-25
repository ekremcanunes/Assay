namespace trading_service.Controllers;

// Web'in okuduğu ortak hata biçimi (web/src/lib/apiError.js).
public static class ApiErrors
{
    public static object Of(string code, string message, object? @params = null) => new { error = new { code, message, @params } };
}
