using Microsoft.EntityFrameworkCore;
using trading_service.Messaging;
using trading_service.Models;

namespace trading_service.Data;

public class TradingDbContext(DbContextOptions<TradingDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Position> Positions => Set<Position>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();
    public DbSet<InboxMessage> Inbox => Set<InboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Order>(e =>
        {
            e.Property(o => o.Side).HasConversion<string>().HasMaxLength(8);
            e.Property(o => o.Status).HasConversion<string>().HasMaxLength(16);
            e.Property(o => o.IdempotencyKey).HasMaxLength(64);
            e.Property(o => o.ReservedAmount).HasPrecision(18, 2);
            e.Property(o => o.Price).HasPrecision(18, 8);
            e.Property(o => o.Commission).HasPrecision(18, 2);
            e.Property(o => o.RealizedProfit).HasPrecision(18, 2);
            e.HasIndex(o => new { o.UserId, o.IdempotencyKey }).IsUnique();
            e.HasIndex(o => o.CreatedAt).HasFilter("\"Status\" = 'Open'").HasDatabaseName("IX_Orders_Open");
        });
        modelBuilder.Entity<Position>(e =>
        {
            e.Property(p => p.AverageCost).HasPrecision(18, 8);
            e.HasIndex(p => new { p.UserId, p.Symbol }).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("CK_Positions_Quantity",
                "\"LockedQuantity\" >= 0 AND \"Quantity\" >= \"LockedQuantity\""));
        });
        modelBuilder.Entity<OutboxMessage>(e =>
        {
            e.HasKey(m => m.Sequence);
            e.HasIndex(m => m.Sequence).HasFilter("\"SentAt\" IS NULL").HasDatabaseName("IX_Outbox_Unsent");
        });
        modelBuilder.Entity<InboxMessage>(e =>
        {
            e.HasKey(m => m.MessageId);
            e.Property(m => m.MessageId).ValueGeneratedNever();
        });
    }
}
