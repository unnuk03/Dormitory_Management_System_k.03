using Dormitory.Domain.Accommodation;
using Dormitory.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Accommodation;

public sealed class AccommodationHistoryConfiguration : IEntityTypeConfiguration<AccommodationHistory>
{
    public void Configure(EntityTypeBuilder<AccommodationHistory> builder)
    {
        builder.ToTable("accommodation_history", tableBuilder =>
        {
            tableBuilder.HasCheckConstraint(
                "ck_accommodation_history_room_is_service_false",
                "room_is_service = false");
        });

        builder.HasKey(h => h.Id);

        builder.Property(h => h.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(h => h.StudentId)
            .HasColumnName("student_id")
            .HasColumnType("integer")
            .IsRequired();

        builder.Property(h => h.RoomId)
            .HasColumnName("room_id")
            .HasColumnType("integer")
            .IsRequired();

        builder.Property(h => h.RoomIsService)
            .HasColumnName("room_is_service")
            .HasColumnType("boolean")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(h => h.SettledAt)
            .HasColumnName("settled_at")
            .HasColumnType("date")
            .IsRequired();

        builder.Property(h => h.EvictedAt)
            .HasColumnName("evicted_at")
            .HasColumnType("date")
            .IsRequired(false);

        builder.Property(h => h.EvictionReason)
            .HasColumnName("eviction_reason")
            .HasColumnType("text")
            .IsRequired(false);

        builder.Property(h => h.SettledByUserId)
            .HasColumnName("settled_by_user_id")
            .HasColumnType("uuid")
            .IsRequired(false);

        builder.Property(h => h.EvictedByUserId)
            .HasColumnName("evicted_by_user_id")
            .HasColumnType("uuid")
            .IsRequired(false);

        builder.Property(h => h.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.HasIndex(h => h.StudentId, "ux_active_accommodation_per_student")
            .IsUnique()
            .HasFilter("evicted_at IS NULL");

        builder.HasIndex(h => h.StudentId, "ix_accommodation_history_student_id");

        builder.HasIndex(h => new { h.RoomId, h.RoomIsService })
            .HasDatabaseName("ix_accommodation_history_room_id_room_is_service");

        builder.HasIndex(h => h.SettledByUserId)
            .HasDatabaseName("ix_accommodation_history_settled_by_user_id");

        builder.HasIndex(h => h.EvictedByUserId)
            .HasDatabaseName("ix_accommodation_history_evicted_by_user_id");

        builder.HasOne(h => h.Student)
            .WithMany(s => s.AccommodationHistory)
            .HasForeignKey(h => h.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        // Составной внешний ключ на Room(Id, IsServiceRoom) с жёсткой фиксацией RoomIsService = false
        builder.HasOne(h => h.Room)
            .WithMany(r => r.AccommodationHistory)
            .HasForeignKey(h => new { h.RoomId, h.RoomIsService })
            .HasPrincipalKey(r => new { r.Id, r.IsServiceRoom })
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(h => h.SettledByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(h => h.EvictedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
