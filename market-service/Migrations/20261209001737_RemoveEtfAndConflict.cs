using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace market_service.Migrations
{
    /// <inheritdoc />
    public partial class RemoveEtfAndConflict : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ETF satırları Type kolonu düşmeden önce silinir; sonrasında ayırt edilemezler.
            migrationBuilder.Sql("DELETE FROM \"Instruments\" WHERE \"Type\" = 'etf';");

            migrationBuilder.DropColumn(
                name: "IsConflict",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "Type",
                table: "Instruments");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsConflict",
                table: "Instruments",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Type",
                table: "Instruments",
                type: "text",
                nullable: false,
                defaultValue: "");

            // Kalan satırların hepsi hisse. Silinen ETF satırları geri gelmez.
            migrationBuilder.Sql("UPDATE \"Instruments\" SET \"Type\" = 'stock';");
        }
    }
}
