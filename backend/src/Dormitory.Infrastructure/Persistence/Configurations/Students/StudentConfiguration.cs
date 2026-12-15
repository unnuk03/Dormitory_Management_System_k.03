using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Students;

public sealed class StudentConfiguration : IEntityTypeConfiguration<Student>
{
    public void Configure(EntityTypeBuilder<Student> builder)
    {
        builder.ToTable("students");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Id)
            .HasColumnName("id")
            .HasColumnType("integer");

        builder.Property(s => s.UserId)
            .HasColumnName("user_id")
            .HasColumnType("uuid")
            .IsRequired(false);

        builder.Property(s => s.FullName)
            .HasColumnName("full_name")
            .HasColumnType("varchar(200)")
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(s => s.FacultyId)
            .HasColumnName("faculty_id")
            .HasColumnType("integer")
            .IsRequired();

        builder.Property(s => s.Course)
            .HasColumnName("course")
            .HasColumnType("smallint")
            .IsRequired();

        builder.Property(s => s.PassportData)
            .HasColumnName("passport_data")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(s => s.PassportHash)
            .HasColumnName("passport_hash")
            .HasColumnType("varchar(128)")
            .HasMaxLength(128)
            .IsRequired();

        builder.Property(s => s.Phone)
            .HasColumnName("phone")
            .HasColumnType("varchar(50)")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(s => s.Status)
            .HasColumnName("status")
            .HasColumnType("varchar")
            .IsRequired();

        builder.Property(s => s.Gender)
            .HasColumnName("gender")
            .HasColumnType("varchar")
            .IsRequired();

        builder.Property(s => s.AvatarUrl)
            .HasColumnName("avatar_url")
            .HasColumnType("text")
            .IsRequired(false);

        builder.Property(s => s.IsArchived)
            .HasColumnName("is_archived")
            .HasColumnType("boolean")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(s => s.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.Property(s => s.UpdatedAt)
            .HasColumnName("updated_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.HasIndex(s => s.UserId)
            .IsUnique()
            .HasFilter("user_id IS NOT NULL")
            .HasDatabaseName("ux_students_user_id");

        builder.HasIndex(s => s.PassportHash)
            .IsUnique()
            .HasDatabaseName("ux_students_passport_hash");

        builder.HasIndex(s => s.FacultyId)
            .HasDatabaseName("ix_students_faculty_id");

        builder.HasOne(s => s.Faculty)
            .WithMany(f => f.Students)
            .HasForeignKey(s => s.FacultyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Student>(s => s.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
