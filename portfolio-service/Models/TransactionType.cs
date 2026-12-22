namespace portfolio_service.Models;

// AssetSplit: hisse bölünmesinin eklediği adet. Kullanıcı girmez, SplitAdjuster yazar; para hareketi değildir.
public enum TransactionType { AssetBuy, AssetSell, AssetSplit }
