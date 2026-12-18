using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Dormitory.Tests.Unit;

public sealed class DevelopmentAdminBootstrapperTests
{
    [Fact]
    public async Task BootstrapAsync_InDevelopmentWithConfiguredSecrets_ShouldCreateRolesAndAdmin()
    {
        var store = new BootstrapUserStore();
        using var userManager = CreateUserManager(store);
        var roleInit = new SpyRoleInitializer();
        var config = BuildConfig("admin@dormitory.local", "StrongPass123", "Тест Админ");
        var env = new StubHostEnvironment(Environments.Development);

        var bootstrapper = new DevelopmentAdminBootstrapper(
            env,
            config,
            roleInit,
            userManager,
            NullLogger<DevelopmentAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync(requireConfiguredCredentials: true);

        Assert.True(result.Executed);
        Assert.True(result.Created);
        Assert.Equal(1, roleInit.Calls);
        Assert.Single(store.Users);
        Assert.Equal("admin@dormitory.local", store.Users[0].Email);
        Assert.True(await userManager.IsInRoleAsync(store.Users[0], SystemRoles.Admin));
    }

    [Fact]
    public async Task BootstrapAsync_WhenUserAlreadyExists_ShouldNotOverwritePassword()
    {
        var store = new BootstrapUserStore();
        using var userManager = CreateUserManager(store);
        var existing = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "admin@dormitory.local",
            Email = "admin@dormitory.local",
            FullName = "Существующий Админ",
            IsActive = true
        };
        await userManager.CreateAsync(existing, "OriginalPass123");
        await userManager.AddToRoleAsync(existing, SystemRoles.Admin);
        var originalHash = existing.PasswordHash;

        var bootstrapper = new DevelopmentAdminBootstrapper(
            new StubHostEnvironment(Environments.Development),
            BuildConfig("admin@dormitory.local", "NewAttemptPass456", null),
            new SpyRoleInitializer(),
            userManager,
            NullLogger<DevelopmentAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync(requireConfiguredCredentials: true);

        Assert.True(result.Executed);
        Assert.False(result.Created);
        Assert.Equal(originalHash, existing.PasswordHash);
    }

    [Fact]
    public async Task BootstrapAsync_InProduction_ShouldNeverExecute()
    {
        var store = new BootstrapUserStore();
        using var userManager = CreateUserManager(store);
        var roleInit = new SpyRoleInitializer();

        var bootstrapper = new DevelopmentAdminBootstrapper(
            new StubHostEnvironment(Environments.Production),
            BuildConfig("admin@dormitory.local", "StrongPass123", null),
            roleInit,
            userManager,
            NullLogger<DevelopmentAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync(requireConfiguredCredentials: true);

        Assert.False(result.Executed);
        Assert.False(result.Created);
        Assert.Equal(0, roleInit.Calls);
        Assert.Empty(store.Users);
    }

    [Fact]
    public async Task BootstrapAsync_WithPlaceholderPassword_ShouldReject()
    {
        var store = new BootstrapUserStore();
        using var userManager = CreateUserManager(store);

        var bootstrapper = new DevelopmentAdminBootstrapper(
            new StubHostEnvironment(Environments.Development),
            BuildConfig("admin@dormitory.local", "CHANGE_ME_PASSWORD", null),
            new SpyRoleInitializer(),
            userManager,
            NullLogger<DevelopmentAdminBootstrapper>.Instance);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            bootstrapper.BootstrapAsync(requireConfiguredCredentials: true));
        Assert.Empty(store.Users);
    }

    private static IConfiguration BuildConfig(string? email, string? password, string? fullName)
    {
        var dict = new Dictionary<string, string?>();
        if (email is not null) dict["BootstrapAdmin:Email"] = email;
        if (password is not null) dict["BootstrapAdmin:Password"] = password;
        if (fullName is not null) dict["BootstrapAdmin:FullName"] = fullName;
        return new ConfigurationBuilder().AddInMemoryCollection(dict).Build();
    }

    private static UserManager<ApplicationUser> CreateUserManager(BootstrapUserStore store)
    {
        var identityOptions = Options.Create(new IdentityOptions
        {
            User = { RequireUniqueEmail = true },
            Password =
            {
                RequiredLength = 8,
                RequireDigit = true,
                RequireUppercase = true,
                RequireLowercase = true,
                RequireNonAlphanumeric = false
            }
        });

        return new UserManager<ApplicationUser>(
            store,
            identityOptions,
            new PasswordHasher<ApplicationUser>(),
            [new UserValidator<ApplicationUser>()],
            [new PasswordValidator<ApplicationUser>()],
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            services: null!,
            NullLogger<UserManager<ApplicationUser>>.Instance);
    }

    private sealed class SpyRoleInitializer : IRoleInitializer
    {
        public int Calls { get; private set; }

        public Task InitializeAsync(CancellationToken cancellationToken = default)
        {
            Calls++;
            return Task.CompletedTask;
        }
    }

    private sealed class StubHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Dormitory.Api";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class BootstrapUserStore :
        IUserPasswordStore<ApplicationUser>,
        IUserEmailStore<ApplicationUser>,
        IUserRoleStore<ApplicationUser>
    {
        private readonly List<ApplicationUser> _users = [];
        private readonly Dictionary<Guid, List<string>> _roles = [];

        public IReadOnlyList<ApplicationUser> Users => _users;

        public IReadOnlyList<string> GetRoles(Guid userId) =>
            _roles.TryGetValue(userId, out var list) ? list : [];

        public Task<IdentityResult> CreateAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users.Add(user);
            _roles.TryAdd(user.Id, []);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> UpdateAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(IdentityResult.Success);

        public Task<IdentityResult> DeleteAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users.Remove(user);
            _roles.Remove(user.Id);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<ApplicationUser?> FindByIdAsync(string userId, CancellationToken cancellationToken)
            => Task.FromResult(Guid.TryParse(userId, out var id) ? _users.FirstOrDefault(u => u.Id == id) : null);

        public Task<ApplicationUser?> FindByNameAsync(string normalizedUserName, CancellationToken cancellationToken)
            => Task.FromResult(_users.FirstOrDefault(u => string.Equals(u.NormalizedUserName, normalizedUserName, StringComparison.Ordinal)));

        public Task<ApplicationUser?> FindByEmailAsync(string normalizedEmail, CancellationToken cancellationToken)
            => Task.FromResult(_users.FirstOrDefault(u => string.Equals(u.NormalizedEmail, normalizedEmail, StringComparison.Ordinal)));

        public Task<string> GetUserIdAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.Id.ToString());

        public Task<string?> GetUserNameAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.UserName);

        public Task SetUserNameAsync(ApplicationUser user, string? userName, CancellationToken cancellationToken)
        {
            user.UserName = userName;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedUserNameAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.NormalizedUserName);

        public Task SetNormalizedUserNameAsync(ApplicationUser user, string? normalizedName, CancellationToken cancellationToken)
        {
            user.NormalizedUserName = normalizedName;
            return Task.CompletedTask;
        }

        public Task SetPasswordHashAsync(ApplicationUser user, string? passwordHash, CancellationToken cancellationToken)
        {
            user.PasswordHash = passwordHash;
            return Task.CompletedTask;
        }

        public Task<string?> GetPasswordHashAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.PasswordHash);

        public Task<bool> HasPasswordAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(!string.IsNullOrEmpty(user.PasswordHash));

        public Task SetEmailAsync(ApplicationUser user, string? email, CancellationToken cancellationToken)
        {
            user.Email = email;
            return Task.CompletedTask;
        }

        public Task<string?> GetEmailAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.Email);

        public Task<bool> GetEmailConfirmedAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.EmailConfirmed);

        public Task SetEmailConfirmedAsync(ApplicationUser user, bool confirmed, CancellationToken cancellationToken)
        {
            user.EmailConfirmed = confirmed;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedEmailAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.NormalizedEmail);

        public Task SetNormalizedEmailAsync(ApplicationUser user, string? normalizedEmail, CancellationToken cancellationToken)
        {
            user.NormalizedEmail = normalizedEmail;
            return Task.CompletedTask;
        }

        public Task AddToRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
        {
            var list = _roles.GetValueOrDefault(user.Id) ?? [];
            list.Add(roleName);
            _roles[user.Id] = list;
            return Task.CompletedTask;
        }

        public Task RemoveFromRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<IList<string>> GetRolesAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult<IList<string>>(_roles.TryGetValue(user.Id, out var list) ? [.. list] : []);

        public Task<bool> IsInRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
            => Task.FromResult(_roles.TryGetValue(user.Id, out var list) && list.Contains(roleName));

        public Task<IList<ApplicationUser>> GetUsersInRoleAsync(string roleName, CancellationToken cancellationToken)
            => Task.FromResult<IList<ApplicationUser>>([]);

        public void Dispose()
        {
        }
    }
}
