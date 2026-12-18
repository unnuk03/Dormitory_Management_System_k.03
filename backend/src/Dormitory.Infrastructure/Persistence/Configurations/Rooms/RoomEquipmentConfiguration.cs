using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Rooms;

public sealed class RoomEquipmentConfiguration : IEntityTypeConfiguration<RoomEquipment>
{
    public void Configure(EntityTypeBuilder<RoomEquipment> builder)
    {
        builder.ToTable("room_equipment", tableBuilder =>
        {
            tableBuilder.HasCheckConstraint(
                "ck_room_equipment_quantity_positive",
                "quantity > 0");
        });

        builder.HasKey(e => e.Id);

        builder.Property(e => e.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(e => e.RoomId)
            .HasColumnName("room_id")
            .HasColumnType("integer")
            .IsRequired();

        builder.Property(e => e.ItemName)
            .HasColumnName("item_name")
            .HasColumnType("varchar(150)")
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(e => e.Quantity)
            .HasColumnName("quantity")
            .HasColumnType("smallint")
            .IsRequired();

        builder.HasIndex(e => new { e.RoomId, e.ItemName })
            .IsUnique()
            .HasDatabaseName("ux_room_equipment_room_id_item_name");

        builder.HasOne(e => e.Room)
            .WithMany(r => r.Equipment)
            .HasForeignKey(e => e.RoomId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
