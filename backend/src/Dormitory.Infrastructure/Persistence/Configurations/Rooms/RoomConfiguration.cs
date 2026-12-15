using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Rooms;

public sealed class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable("rooms", tableBuilder =>
        {
            tableBuilder.HasCheckConstraint(
                "ck_rooms_block_allowed",
                "block IN ('Корпус А', 'Корпус Б')");

            tableBuilder.HasCheckConstraint(
                "ck_rooms_service_type_consistency",
                "(is_service_room = false AND service_type_id IS NULL) OR (is_service_room = true AND service_type_id IS NOT NULL)");
        });

        builder.HasKey(r => r.Id);

        // Составной альтернативный ключ для строгого внешнего ключа AccommodationHistory (только жилые комнаты)
        builder.HasAlternateKey(r => new { r.Id, r.IsServiceRoom })
            .HasName("ak_rooms_id_is_service_room");

        builder.Property(r => r.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(r => r.RoomNumber)
            .HasColumnName("room_number")
            .HasColumnType("varchar(30)")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(r => r.Block)
            .HasColumnName("block")
            .HasColumnType("varchar")
            .IsRequired();

        builder.Property(r => r.Floor)
            .HasColumnName("floor")
            .HasColumnType("smallint")
            .IsRequired();

        builder.Property(r => r.IsServiceRoom)
            .HasColumnName("is_service_room")
            .HasColumnType("boolean")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(r => r.Capacity)
            .HasColumnName("capacity")
            .HasColumnType("smallint")
            .IsRequired();

        builder.Property(r => r.GenderPreference)
            .HasColumnName("gender_preference")
            .HasColumnType("varchar")
            .IsRequired(false);

        builder.Property(r => r.RoomType)
            .HasColumnName("room_type")
            .HasColumnType("varchar")
            .IsRequired(false);

        builder.Property(r => r.HasBalcony)
            .HasColumnName("has_balcony")
            .HasColumnType("boolean")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(r => r.Notes)
            .HasColumnName("notes")
            .HasColumnType("text")
            .IsRequired(false);

        builder.Property(r => r.ServiceTypeId)
            .HasColumnName("service_type_id")
            .HasColumnType("integer")
            .IsRequired(false);

        builder.Property(r => r.OperatingHours)
            .HasColumnName("operating_hours")
            .HasColumnType("varchar")
            .IsRequired(false);

        builder.Property(r => r.StatusNotes)
            .HasColumnName("status_notes")
            .HasColumnType("text")
            .IsRequired(false);

        builder.Property(r => r.IsArchived)
            .HasColumnName("is_archived")
            .HasColumnType("boolean")
            .HasDefaultValue(false)
            .IsRequired();

        builder.HasIndex(r => new { r.Block, r.RoomNumber })
            .IsUnique()
            .HasDatabaseName("ux_rooms_block_room_number");

        builder.HasIndex(r => r.ServiceTypeId)
            .HasDatabaseName("ix_rooms_service_type_id");

        builder.HasOne(r => r.ServiceType)
            .WithMany(t => t.Rooms)
            .HasForeignKey(r => r.ServiceTypeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
