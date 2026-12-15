using Dormitory.Domain.Invitations;
using Dormitory.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dormitory.Infrastructure.Persistence.Configurations.Invitations;

public sealed class StudentAccountInvitationConfiguration : IEntityTypeConfiguration<StudentAccountInvitation>
{
    public void Configure(EntityTypeBuilder<StudentAccountInvitation> builder)
    {
        builder.ToTable("student_account_invitations");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.Id)
            .HasColumnName("id")
            .HasColumnType("uuid");

        builder.Property(i => i.StudentId)
            .HasColumnName("student_id")
            .HasColumnType("integer")
            .IsRequired();

        builder.Property(i => i.TokenHash)
            .HasColumnName("token_hash")
            .HasColumnType("varchar(128)")
            .HasMaxLength(128)
            .IsRequired();

        builder.Property(i => i.FailedAttempts)
            .HasColumnName("failed_attempts")
            .HasColumnType("smallint")
            .HasDefaultValue((short)0)
            .IsRequired();

        builder.Property(i => i.MaxAttempts)
            .HasColumnName("max_attempts")
            .HasColumnType("smallint")
            .HasDefaultValue((short)5)
            .IsRequired();

        builder.Property(i => i.LastFailedAttemptAt)
            .HasColumnName("last_failed_attempt_at")
            .HasColumnType("timestamptz")
            .IsRequired(false);

        builder.Property(i => i.ExpiresAt)
            .HasColumnName("expires_at")
            .HasColumnType("timestamptz")
            .IsRequired();

        builder.Property(i => i.UsedAt)
            .HasColumnName("used_at")
            .HasColumnType("timestamptz")
            .IsRequired(false);

        builder.Property(i => i.RevokedAt)
            .HasColumnName("revoked_at")
            .HasColumnType("timestamptz")
            .IsRequired(false);

        builder.Property(i => i.RevokedReason)
            .HasColumnName("revoked_reason")
            .HasColumnType("varchar")
            .IsRequired(false);

        builder.Property(i => i.CreatedByUserId)
            .HasColumnName("created_by_user_id")
            .HasColumnType("uuid")
            .IsRequired();

        builder.Property(i => i.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.HasIndex(i => i.TokenHash)
            .IsUnique()
            .HasDatabaseName("ux_student_account_invitations_token_hash");

        builder.HasIndex(i => i.StudentId, "ux_active_invite_per_student")
            .IsUnique()
            .HasFilter("used_at IS NULL AND revoked_at IS NULL");

        builder.HasIndex(i => i.StudentId, "ix_student_account_invitations_student_id");

        builder.HasIndex(i => i.CreatedByUserId)
            .HasDatabaseName("ix_student_account_invitations_created_by_user_id");

        builder.HasOne(i => i.Student)
            .WithMany(s => s.AccountInvitations)
            .HasForeignKey(i => i.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(i => i.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
