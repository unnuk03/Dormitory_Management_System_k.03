using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Rooms;

public sealed class RoomServiceTypeConfiguration : IEntityTypeConfiguration<RoomServiceType>
{
    public void Configure(EntityTypeBuilder<RoomServiceType> builder)
    {
        builder.ToTable("room_service_types", tableBuilder =>
        {
            tableBuilder.HasCheckConstraint(
                "ck_room_service_types_code_allowed",
                "code IN ('kitchen', 'laundry', 'study', 'restroom', 'commandant_office', 'technical', 'elevator')");
        });

        builder.HasKey(t => t.Id);

        builder.Property(t => t.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(t => t.Code)
            .HasColumnName("code")
            .HasColumnType("varchar(30)")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(t => t.Name)
            .HasColumnName("name")
            .HasColumnType("varchar(100)")
            .HasMaxLength(100)
            .IsRequired();

        builder.HasIndex(t => t.Code)
            .IsUnique()
            .HasDatabaseName("ux_room_service_types_code");

        builder.HasIndex(t => t.Name)
            .IsUnique()
            .HasDatabaseName("ux_room_service_types_name");
    }
}
