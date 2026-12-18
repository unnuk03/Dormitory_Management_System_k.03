using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Tests.Unit;

public sealed class DormitoryDbContextModelTests
{
    private static DormitoryDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseNpgsql("Host=localhost;Port=5432;Database=dormitory_model_test;Username=postgres")
            .Options;

        return new DormitoryDbContext(options);
    }

    [Fact]
    public void Model_ShouldMapIdentityTablesToSnakeCasePerSpec27()
    {
        using var context = CreateContext();

        Assert.Equal("asp_net_users", context.Model.FindEntityType(typeof(ApplicationUser))?.GetTableName());
        Assert.Equal("asp_net_roles", context.Model.FindEntityType(typeof(ApplicationRole))?.GetTableName());
        Assert.Equal("asp_net_user_roles", context.Model.FindEntityType(typeof(IdentityUserRole<Guid>))?.GetTableName());
        Assert.Equal("asp_net_user_claims", context.Model.FindEntityType(typeof(IdentityUserClaim<Guid>))?.GetTableName());
        Assert.Equal("asp_net_role_claims", context.Model.FindEntityType(typeof(IdentityRoleClaim<Guid>))?.GetTableName());
        Assert.Equal("asp_net_user_logins", context.Model.FindEntityType(typeof(IdentityUserLogin<Guid>))?.GetTableName());
        Assert.Equal("asp_net_user_tokens", context.Model.FindEntityType(typeof(IdentityUserToken<Guid>))?.GetTableName());
    }

    [Fact]
    public void UserRole_ShouldEnforceUniqueUserIdIndexAndRestrictDelete()
    {
        using var context = CreateContext();
        var userRoleEntity = context.Model.FindEntityType(typeof(IdentityUserRole<Guid>));

        Assert.NotNull(userRoleEntity);

        var singleRoleIndex = userRoleEntity.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "ux_user_single_role");

        Assert.NotNull(singleRoleIndex);
        Assert.True(singleRoleIndex.IsUnique);

        foreach (var fk in userRoleEntity.GetForeignKeys())
        {
            Assert.Equal(DeleteBehavior.Restrict, fk.DeleteBehavior);
        }
    }

    [Fact]
    public void RoleClaim_ShouldEnforceRestrictDeleteBehavior()
    {
        using var context = CreateContext();
        var roleClaimEntity = context.Model.FindEntityType(typeof(IdentityRoleClaim<Guid>));

        Assert.NotNull(roleClaimEntity);
        var roleFk = Assert.Single(roleClaimEntity.GetForeignKeys());
        Assert.Equal(typeof(ApplicationRole), roleFk.PrincipalEntityType.ClrType);
        Assert.Equal(DeleteBehavior.Restrict, roleFk.DeleteBehavior);
    }

    [Fact]
    public void ApplicationUser_ShouldEnforceUniqueEmailIndexPerSpec27()
    {
        using var context = CreateContext();
        var userEntity = context.Model.FindEntityType(typeof(ApplicationUser));

        Assert.NotNull(userEntity);

        var emailIndex = userEntity.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "EmailIndex");

        Assert.NotNull(emailIndex);
        Assert.True(emailIndex.IsUnique);
        Assert.Equal([nameof(ApplicationUser.NormalizedEmail)], emailIndex.Properties.Select(p => p.Name).ToArray());
    }

    [Fact]
    public void Model_ShouldMatchLatestMigrationSnapshotWithoutPendingChanges()
    {
        using var context = CreateContext();

        Assert.False(context.Database.HasPendingModelChanges());
    }
}
