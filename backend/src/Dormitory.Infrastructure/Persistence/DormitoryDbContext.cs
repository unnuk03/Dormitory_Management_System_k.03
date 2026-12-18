using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Invitations;
using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Infrastructure.Persistence;

/// <summary>
/// Контекст данных PostgreSQL (EF Core + ASP.NET Core Identity + доменные сущности редакции 2.7).
/// </summary>
public class DormitoryDbContext
    : IdentityDbContext<ApplicationUser, ApplicationRole, Guid>
{
    public DormitoryDbContext(DbContextOptions<DormitoryDbContext> options)
        : base(options)
    {
    }

    public DbSet<Faculty> Faculties => Set<Faculty>();

    public DbSet<Student> Students => Set<Student>();

    public DbSet<DormitoryBlock> DormitoryBlocks => Set<DormitoryBlock>();

    public DbSet<RoomServiceType> RoomServiceTypes => Set<RoomServiceType>();

    public DbSet<Room> Rooms => Set<Room>();

    public DbSet<RoomEquipment> RoomEquipment => Set<RoomEquipment>();

    public DbSet<AccommodationHistory> AccommodationHistory => Set<AccommodationHistory>();

    public DbSet<StudentAccountInvitation> StudentAccountInvitations => Set<StudentAccountInvitation>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>(entity =>
        {
            entity.ToTable("asp_net_users");

            entity.Property(u => u.Id).HasColumnName("id");
            entity.Property(u => u.UserName).HasColumnName("user_name").HasMaxLength(256).IsRequired();
            entity.Property(u => u.NormalizedUserName).HasColumnName("normalized_user_name").HasMaxLength(256).IsRequired();
            entity.Property(u => u.Email).HasColumnName("email").HasMaxLength(256).IsRequired();
            entity.Property(u => u.NormalizedEmail).HasColumnName("normalized_email").HasMaxLength(256).IsRequired();
            entity.Property(u => u.EmailConfirmed).HasColumnName("email_confirmed");
            entity.Property(u => u.PasswordHash).HasColumnName("password_hash");
            entity.Property(u => u.SecurityStamp).HasColumnName("security_stamp").IsRequired();
            entity.Property(u => u.ConcurrencyStamp).HasColumnName("concurrency_stamp");
            entity.Property(u => u.PhoneNumber).HasColumnName("phone_number").HasMaxLength(50);
            entity.Property(u => u.PhoneNumberConfirmed).HasColumnName("phone_number_confirmed");
            entity.Property(u => u.TwoFactorEnabled).HasColumnName("two_factor_enabled");
            entity.Property(u => u.LockoutEnd).HasColumnName("lockout_end");
            entity.Property(u => u.LockoutEnabled).HasColumnName("lockout_enabled");
            entity.Property(u => u.AccessFailedCount).HasColumnName("access_failed_count");

            entity.Property(u => u.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
            entity.Property(u => u.Office).HasColumnName("office").HasMaxLength(200);
            entity.Property(u => u.OfficeHours).HasColumnName("office_hours").HasMaxLength(150);
            entity.Property(u => u.StatusNotice).HasColumnName("status_notice").HasMaxLength(150);
            entity.Property(u => u.AvatarUrl).HasColumnName("avatar_url");
            entity.Property(u => u.IsActive).HasColumnName("is_active").HasDefaultValue(true);
            entity.Property(u => u.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");

            // Спецификация 2.7 (раздел 3.2, asp_net_users): normalized_email должен иметь уникальный индекс EmailIndex
            entity.HasIndex(u => u.NormalizedEmail)
                .IsUnique()
                .HasDatabaseName("EmailIndex");
        });

        builder.Entity<ApplicationRole>(entity =>
        {
            entity.ToTable("asp_net_roles");

            entity.Property(r => r.Id).HasColumnName("id");
            entity.Property(r => r.Name).HasColumnName("name").HasMaxLength(256).IsRequired();
            entity.Property(r => r.NormalizedName).HasColumnName("normalized_name").HasMaxLength(256).IsRequired();
            entity.Property(r => r.ConcurrencyStamp).HasColumnName("concurrency_stamp");
        });

        builder.Entity<IdentityUserRole<Guid>>(entity =>
        {
            entity.ToTable("asp_net_user_roles");

            entity.Property(ur => ur.UserId).HasColumnName("user_id");
            entity.Property(ur => ur.RoleId).HasColumnName("role_id");

            // Инвариант v2.7: не более 1 роли на одного пользователя (минимум 1 обеспечивается на уровне транзакций/триггеров БД)
            entity.HasIndex(ur => ur.UserId)
                .IsUnique()
                .HasDatabaseName("ux_user_single_role");

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(ur => ur.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<ApplicationRole>()
                .WithMany()
                .HasForeignKey(ur => ur.RoleId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<IdentityUserClaim<Guid>>(entity =>
        {
            entity.ToTable("asp_net_user_claims");

            entity.Property(c => c.Id).HasColumnName("id");
            entity.Property(c => c.UserId).HasColumnName("user_id");
            entity.Property(c => c.ClaimType).HasColumnName("claim_type");
            entity.Property(c => c.ClaimValue).HasColumnName("claim_value");

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<IdentityRoleClaim<Guid>>(entity =>
        {
            entity.ToTable("asp_net_role_claims");

            entity.Property(c => c.Id).HasColumnName("id");
            entity.Property(c => c.RoleId).HasColumnName("role_id");
            entity.Property(c => c.ClaimType).HasColumnName("claim_type");
            entity.Property(c => c.ClaimValue).HasColumnName("claim_value");

            entity.HasOne<ApplicationRole>()
                .WithMany()
                .HasForeignKey(c => c.RoleId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<IdentityUserLogin<Guid>>(entity =>
        {
            entity.ToTable("asp_net_user_logins");

            entity.Property(l => l.LoginProvider).HasColumnName("login_provider").HasMaxLength(128);
            entity.Property(l => l.ProviderKey).HasColumnName("provider_key").HasMaxLength(128);
            entity.Property(l => l.ProviderDisplayName).HasColumnName("provider_display_name");
            entity.Property(l => l.UserId).HasColumnName("user_id");

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<IdentityUserToken<Guid>>(entity =>
        {
            entity.ToTable("asp_net_user_tokens");

            entity.Property(t => t.UserId).HasColumnName("user_id");
            entity.Property(t => t.LoginProvider).HasColumnName("login_provider").HasMaxLength(128);
            entity.Property(t => t.Name).HasColumnName("name").HasMaxLength(128);
            entity.Property(t => t.Value).HasColumnName("value");

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(t => t.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.ApplyConfigurationsFromAssembly(typeof(DormitoryDbContext).Assembly);
    }
}
