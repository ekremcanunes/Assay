using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using Serilog;
using Serilog.Templates;

namespace payment_service.Common;

// Log ve iz ayarı; diğer servislerle aynı şema (LOGGING.md §2, §12).
public static class Telemetry
{
    private const string LogTemplate =
        "{ {timestamp: UtcDateTime(@t), level: @l, message: @m, trace_id: @tr, span_id: @sp, exception: @x, ..@p} }\n";

    public static void AddTelemetry(this WebApplicationBuilder builder)
    {
        var version = builder.Configuration["APP_VERSION"];
        version = string.IsNullOrWhiteSpace(version) ? "dev" : version[..Math.Min(7, version.Length)];

        builder.Services.AddSerilog((services, cfg) =>
        {
            cfg.ReadFrom.Configuration(builder.Configuration)
               .ReadFrom.Services(services)
               .Enrich.FromLogContext()
               .Enrich.WithProperty("version", version);

            if (builder.Environment.IsDevelopment())
                cfg.WriteTo.Console();
            else
                cfg.WriteTo.Console(new ExpressionTemplate(LogTemplate));
        });

        // Hedef adres yoksa iz üretilmez.
        if (string.IsNullOrWhiteSpace(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"])) return;
        builder.Services.AddOpenTelemetry()
            .ConfigureResource(resource => resource.AddService("payment-service", serviceVersion: version))
            .WithTracing(tracing => tracing
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddSource("Npgsql")
                .AddOtlpExporter());
    }
}
