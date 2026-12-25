namespace trading_service.Models;

public enum OrderSide { Buy, Sell }

// AwaitingFunds: alışta paranın ayrılması bekleniyor. Open: fiyat bekleniyor.
public enum OrderStatus { AwaitingFunds, Open, Filled, Rejected, Cancelled }

public class Order
{
    public static readonly OrderStatus[] Active = [OrderStatus.AwaitingFunds, OrderStatus.Open];

    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public required string IdempotencyKey { get; set; }
    public required string Symbol { get; set; }
    public OrderSide Side { get; set; }
    public int Quantity { get; set; }
    public OrderStatus Status { get; set; }
    // insufficient_funds, price_moved, user
    public string? Reason { get; set; }
    // Alışta cüzdanda ayrılan tutar
    public decimal ReservedAmount { get; set; }
    public decimal? Price { get; set; }
    public decimal? Commission { get; set; }
    // Satışta gerçekleşen kâr/zarar (komisyon düşülmüş)
    public decimal? RealizedProfit { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
}

public class Position
{
    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public required string Symbol { get; set; }
    public int Quantity { get; set; }
    // Bekleyen satış emirlerinin tuttuğu adet; ikinci kez satılamaz.
    public int LockedQuantity { get; set; }
    // Alış komisyonu dahil
    public decimal AverageCost { get; set; }
}
