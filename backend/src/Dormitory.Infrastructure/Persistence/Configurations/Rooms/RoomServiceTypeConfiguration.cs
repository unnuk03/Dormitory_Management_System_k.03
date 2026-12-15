using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Rooms;

public sealed class RoomServiceTypeConfiguration : IEntityTypeConfiguration<RoomServiceType>
{
    public void Configure(EntityTypeBuilder<RoomServiceType> builder)
    {
        builder.ToTable("room_service_types");

        builder.HasKey(t => t.Id);

        builder.Property(t => t.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(t => t.Code)
            .HasColumnName("code")
            .HasColumnType("varchar")
            .IsRequired();

        builder.Property(t => t.Name)
            .HasColumnName("name")
            .HasColumnType("varchar")
            .IsRequired();

        builder.HasIndex(t => t.Code)
            .IsUnique()
            .HasDatabaseName("ux_room_service_types_code");

        builder.HasIndex(t => t.Name)
            .IsUnique()
            .HasDatabaseName("ux_room_service_types_name");
    }
}
