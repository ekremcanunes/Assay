using Microsoft.EntityFrameworkCore;
using payment_service.Messaging;
using payment_service.Models;

namespace payment_service.Data;

public class PaymentDbContext(DbContextOptions<PaymentDbContext> options) : DbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<LedgerTransaction> LedgerTransactions => Set<LedgerTransaction>();
    public DbSet<LedgerEntry> LedgerEntries => Set<LedgerEntry>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<FxQuote> FxQuotes => Set<FxQuote>();
    public DbSet<Hold> Holds => Set<Hold>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();
    public DbSet<InboxMessage> Inbox => Set<InboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Account>(e =>
        {
            e.Property(a => a.Kind).HasConversion<string>().HasMaxLength(20);
            e.Property(a => a.Currency).HasMaxLength(3);
            e.Property(a => a.Balance).HasPrecision(18, 2);
            e.HasIndex(a => new { a.Owner, a.Kind, a.Currency }).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("CK_Accounts_Balance", "\"Balance\" >= 0"));
        });
        modelBuilder.Entity<LedgerTransaction>(e =>
        {
            e.Property(t => t.Kind).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(t => new { t.Kind, t.Reference }).IsUnique();
            e.HasMany(t => t.Entries).WithOne(x => x.Transaction).HasForeignKey(x => x.TransactionId);
        });
        modelBuilder.Entity<LedgerEntry>(e =>
        {
            e.Property(x => x.Amount).HasPrecision(18, 2);
            e.HasOne(x => x.Account).WithMany().HasForeignKey(x => x.AccountId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<Payment>(e =>
        {
            e.Property(p => p.Status).HasConversion<string>().HasMaxLength(16);
            e.Property(p => p.Amount).HasPrecision(18, 2);
            e.Property(p => p.IdempotencyKey).HasMaxLength(64);
            e.HasIndex(p => new { p.UserId, p.IdempotencyKey }).IsUnique();
            e.HasIndex(p => p.NextAttemptAt).HasFilter("\"Status\" IN ('Pending', 'Processing', 'Review')");
        });
        modelBuilder.Entity<FxQuote>(e =>
        {
            e.Property(q => q.FromAmount).HasPrecision(18, 2);
            e.Property(q => q.ToAmount).HasPrecision(18, 2);
            e.Property(q => q.Rate).HasPrecision(18, 6);
        });
        modelBuilder.Entity<Hold>(e =>
        {
            e.HasKey(h => h.OrderId);
            e.Property(h => h.OrderId).ValueGeneratedNever();
            e.Property(h => h.Amount).HasPrecision(18, 2);
            e.Property(h => h.Status).HasConversion<string>().HasMaxLength(16);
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
