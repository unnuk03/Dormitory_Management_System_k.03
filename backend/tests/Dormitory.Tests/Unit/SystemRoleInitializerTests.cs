using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging.Abstractions;

namespace Dormitory.Tests.Unit;

public sealed class SystemRoleInitializerTests
{
    [Fact]
    public async Task InitializeAsync_ShouldCreateAllThreeSystemRolesWithoutMaster()
    {
        var store = new InMemoryRoleStore();
        using var roleManager = CreateRoleManager(store);
        var initializer = new SystemRoleInitializer(roleManager, NullLogger<SystemRoleInitializer>.Instance);

        await initializer.InitializeAsync();

        Assert.Equal(3, store.CreatedCount);
        Assert.Equal(3, store.Roles.Count);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Admin);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Commandant);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Student);
        Assert.DoesNotContain(store.Roles, r => string.Equals(r.Name, "Master", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task InitializeAsync_WhenRunTwice_ShouldNotCreateDuplicateRoles()
    {
        var store = new InMemoryRoleStore();
        using var roleManager = CreateRoleManager(store);
        var initializer = new SystemRoleInitializer(roleManager, NullLogger<SystemRoleInitializer>.Instance);

        await initializer.InitializeAsync();
        await initializer.InitializeAsync();

        Assert.Equal(3, store.CreatedCount);
        Assert.Equal(3, store.Roles.Count);
        Assert.Equal(1, store.Roles.Count(r => r.Name == SystemRoles.Admin));
        Assert.Equal(1, store.Roles.Count(r => r.Name == SystemRoles.Commandant));
        Assert.Equal(1, store.Roles.Count(r => r.Name == SystemRoles.Student));
        Assert.DoesNotContain(store.Roles, r => string.Equals(r.Name, "Master", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task InitializeAsync_WhenSomeRolesExist_ShouldCreateOnlyMissingRoles()
    {
        var store = new InMemoryRoleStore();
        using var roleManager = CreateRoleManager(store);
        await roleManager.CreateAsync(new ApplicationRole(SystemRoles.Admin));
        store.ResetCreatedCount();

        var initializer = new SystemRoleInitializer(roleManager, NullLogger<SystemRoleInitializer>.Instance);

        await initializer.InitializeAsync();

        Assert.Equal(2, store.CreatedCount);
        Assert.Equal(3, store.Roles.Count);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Admin);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Commandant);
        Assert.Contains(store.Roles, r => r.Name == SystemRoles.Student);
    }

    private static RoleManager<ApplicationRole> CreateRoleManager(InMemoryRoleStore store)
    {
        return new RoleManager<ApplicationRole>(
            store,
            Array.Empty<IRoleValidator<ApplicationRole>>(),
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            NullLogger<RoleManager<ApplicationRole>>.Instance);
    }

    private sealed class InMemoryRoleStore : IQueryableRoleStore<ApplicationRole>
    {
        private readonly List<ApplicationRole> _roles = [];

        public IReadOnlyList<ApplicationRole> Roles => _roles;
        public int CreatedCount { get; private set; }
        IQueryable<ApplicationRole> IQueryableRoleStore<ApplicationRole>.Roles => _roles.AsQueryable();

        public void ResetCreatedCount() => CreatedCount = 0;

        public Task<IdentityResult> CreateAsync(ApplicationRole role, CancellationToken cancellationToken)
        {
            if (_roles.Any(r => string.Equals(r.NormalizedName, role.NormalizedName, StringComparison.Ordinal)))
            {
                return Task.FromResult(IdentityResult.Failed(new IdentityError
                {
                    Code = "DuplicateRoleName",
                    Description = $"Role '{role.Name}' already exists."
                }));
            }

            _roles.Add(role);
            CreatedCount++;
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> UpdateAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(IdentityResult.Success);

        public Task<IdentityResult> DeleteAsync(ApplicationRole role, CancellationToken cancellationToken)
        {
            _roles.Remove(role);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<string> GetRoleIdAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.Id.ToString());

        public Task<string?> GetRoleNameAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.Name);

        public Task SetRoleNameAsync(ApplicationRole role, string? roleName, CancellationToken cancellationToken)
        {
            role.Name = roleName;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedRoleNameAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.NormalizedName);

        public Task SetNormalizedRoleNameAsync(ApplicationRole role, string? normalizedName, CancellationToken cancellationToken)
        {
            role.NormalizedName = normalizedName;
            return Task.CompletedTask;
        }

        public Task<ApplicationRole?> FindByIdAsync(string roleId, CancellationToken cancellationToken)
            => Task.FromResult(_roles.FirstOrDefault(r => r.Id.ToString() == roleId));

        public Task<ApplicationRole?> FindByNameAsync(string normalizedRoleName, CancellationToken cancellationToken)
            => Task.FromResult(_roles.FirstOrDefault(r => string.Equals(r.NormalizedName, normalizedRoleName, StringComparison.Ordinal)));

        public void Dispose()
        {
        }
    }
}
