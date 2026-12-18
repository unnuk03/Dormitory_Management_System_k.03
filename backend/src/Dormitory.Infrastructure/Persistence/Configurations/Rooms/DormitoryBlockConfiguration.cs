using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Rooms;

public sealed class DormitoryBlockConfiguration : IEntityTypeConfiguration<DormitoryBlock>
{
    public void Configure(EntityTypeBuilder<DormitoryBlock> builder)
    {
        builder.ToTable("dormitory_blocks", tableBuilder =>
        {
            tableBuilder.HasCheckConstraint(
                "ck_dormitory_blocks_floors_count",
                "floors_count >= 2");

            tableBuilder.HasCheckConstraint(
                "ck_dormitory_blocks_living_rooms_per_floor",
                "living_rooms_per_floor >= 1");
        });

        builder.HasKey(b => b.Id);

        builder.Property(b => b.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(b => b.Code)
            .HasColumnName("code")
            .HasColumnType("varchar(30)")
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(b => b.Name)
            .HasColumnName("name")
            .HasColumnType("varchar(100)")
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(b => b.RoomSuffix)
            .HasColumnName("room_suffix")
            .HasColumnType("varchar(10)")
            .HasMaxLength(10)
            .IsRequired();

        builder.Property(b => b.FloorsCount)
            .HasColumnName("floors_count")
            .HasColumnType("smallint")
            .HasDefaultValue((short)4)
            .IsRequired();

        builder.Property(b => b.LivingRoomsPerFloor)
            .HasColumnName("living_rooms_per_floor")
            .HasColumnType("smallint")
            .HasDefaultValue((short)10)
            .IsRequired();

        builder.Property(b => b.HasElevator)
            .HasColumnName("has_elevator")
            .HasColumnType("boolean")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(b => b.IsActive)
            .HasColumnName("is_active")
            .HasColumnType("boolean")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(b => b.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.HasIndex(b => b.Code)
            .IsUnique()
            .HasDatabaseName("ux_dormitory_blocks_code");

        builder.HasIndex(b => b.Name)
            .IsUnique()
            .HasDatabaseName("ux_dormitory_blocks_name");
    }
}
