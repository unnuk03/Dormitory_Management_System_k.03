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
                "ck_rooms_floor_positive",
                "floor >= 1");

            tableBuilder.HasCheckConstraint(
                "ck_rooms_floor_purpose_consistency",
                "(is_service_room = false AND floor >= 2) OR (is_service_room = true)");

            tableBuilder.HasCheckConstraint(
                "ck_rooms_service_type_consistency",
                "(is_service_room = false AND service_type_id IS NULL) OR (is_service_room = true AND service_type_id IS NOT NULL)");

            tableBuilder.HasCheckConstraint(
                "ck_rooms_capacity_consistency",
                "(is_service_room = false AND capacity >= 1) OR (is_service_room = true AND capacity = 0)");
        });

        builder.HasKey(r => r.Id);

        // Составной альтернативный ключ для строгого внешнего ключа AccommodationHistory (только жилые комнаты)
        builder.HasAlternateKey(r => new { r.Id, r.IsServiceRoom })
            .HasName("ak_rooms_id_is_service_room");

        builder.Property(r => r.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(r => r.BlockId)
            .HasColumnName("block_id")
            .HasColumnType("integer")
            .IsRequired();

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

        builder.HasIndex(r => new { r.BlockId, r.RoomNumber })
            .IsUnique()
            .HasFilter("is_archived = false")
            .HasDatabaseName("ux_rooms_block_id_room_number_active");

        builder.HasIndex(r => r.BlockId)
            .HasDatabaseName("ix_rooms_block_id");

        builder.HasIndex(r => r.ServiceTypeId)
            .HasDatabaseName("ix_rooms_service_type_id");

        builder.HasOne(r => r.BlockEntity)
            .WithMany(b => b.Rooms)
            .HasForeignKey(r => r.BlockId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.ServiceType)
            .WithMany(t => t.Rooms)
            .HasForeignKey(r => r.ServiceTypeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
