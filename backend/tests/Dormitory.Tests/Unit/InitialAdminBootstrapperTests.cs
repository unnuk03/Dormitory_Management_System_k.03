using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Dormitory.Tests.Unit;

public sealed class InitialAdminBootstrapperTests
{
    [Fact]
    public async Task BootstrapAsync_WhenDisabled_ShouldNotCreateAdminOrRoles()
    {
        await using var context = CreateInMemoryContext(nameof(BootstrapAsync_WhenDisabled_ShouldNotCreateAdminOrRoles));
        using var userManager = CreateUserManager(context, out var roleInitializer);
        var config = BuildConfig(enabled: false, email: "admin@univ.ru", password: "StrongPassword123", fullName: "Админ");

        var bootstrapper = new InitialAdminBootstrapper(
            config,
            roleInitializer,
            userManager,
            NullLogger<InitialAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync();

        Assert.False(result.Executed);
        Assert.False(result.Created);
        Assert.Empty(await context.Users.ToListAsync());
        Assert.Empty(await context.Roles.ToListAsync());
    }

    [Fact]
    public async Task BootstrapAsync_WhenEnabledAndNoAdminExists_ShouldCreateAdminWithoutLoggingPassword()
    {
        const string secretPassword = "VeryStrongProdPassword2026!";
        await using var context = CreateInMemoryContext(nameof(BootstrapAsync_WhenEnabledAndNoAdminExists_ShouldCreateAdminWithoutLoggingPassword));
        using var userManager = CreateUserManager(context, out var roleInitializer);
        var logger = new CapturingLogger<InitialAdminBootstrapper>();

        var config = BuildConfig(
            enabled: true,
            email: "prod.admin@univ.ru",
            password: secretPassword,
            fullName: "Главный администратор",
            userName: "sysadmin");

        var bootstrapper = new InitialAdminBootstrapper(
            config,
            roleInitializer,
            userManager,
            logger);

        var result = await bootstrapper.BootstrapAsync();

        Assert.True(result.Executed);
        Assert.True(result.Created);

        var created = await userManager.FindByEmailAsync("prod.admin@univ.ru");
        Assert.NotNull(created);
        Assert.Equal("sysadmin", created.UserName);
        Assert.Equal("Главный администратор", created.FullName);
        Assert.True(await userManager.IsInRoleAsync(created, SystemRoles.Admin));
        Assert.True(await userManager.CheckPasswordAsync(created, secretPassword));

        foreach (var entry in logger.Messages)
        {
            Assert.DoesNotContain(secretPassword, entry, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task BootstrapAsync_WhenAnotherAdminAlreadyExists_ShouldSkipEvenWithDifferentEmail()
    {
        await using var context = CreateInMemoryContext(nameof(BootstrapAsync_WhenAnotherAdminAlreadyExists_ShouldSkipEvenWithDifferentEmail));
        using var userManager = CreateUserManager(context, out var roleInitializer);
        await roleInitializer.InitializeAsync();

        var existingAdmin = new ApplicationUser
        {
            UserName = "existing_admin",
            Email = "existing.admin@univ.ru",
            EmailConfirmed = true,
            FullName = "Существующий админ",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Assert.True((await userManager.CreateAsync(existingAdmin, "ExistingPass123!")).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(existingAdmin, SystemRoles.Admin)).Succeeded);
        var originalHash = existingAdmin.PasswordHash;

        var config = BuildConfig(
            enabled: true,
            email: "second.admin@univ.ru",
            password: "SecondAdminPass123!");

        var bootstrapper = new InitialAdminBootstrapper(
            config,
            roleInitializer,
            userManager,
            NullLogger<InitialAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync();

        Assert.True(result.Executed);
        Assert.False(result.Created);
        Assert.Single(await context.Users.ToListAsync());
        Assert.Null(await userManager.FindByEmailAsync("second.admin@univ.ru"));
        Assert.Equal(originalHash, (await userManager.FindByIdAsync(existingAdmin.Id.ToString()))?.PasswordHash);
    }

    [Fact]
    public async Task BootstrapAsync_WhenSameEmailExistsAsNonAdmin_ShouldNotOverwriteUserOrPassword()
    {
        await using var context = CreateInMemoryContext(nameof(BootstrapAsync_WhenSameEmailExistsAsNonAdmin_ShouldNotOverwriteUserOrPassword));
        using var userManager = CreateUserManager(context, out var roleInitializer);
        await roleInitializer.InitializeAsync();

        var existingStudent = new ApplicationUser
        {
            UserName = "user1",
            Email = "person@univ.ru",
            EmailConfirmed = true,
            FullName = "Существующий пользователь",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Assert.True((await userManager.CreateAsync(existingStudent, "StudentPass123!")).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(existingStudent, SystemRoles.Student)).Succeeded);
        var originalHash = existingStudent.PasswordHash;

        var config = BuildConfig(
            enabled: true,
            email: "person@univ.ru",
            password: "AttemptOverwrite123!");

        var bootstrapper = new InitialAdminBootstrapper(
            config,
            roleInitializer,
            userManager,
            NullLogger<InitialAdminBootstrapper>.Instance);

        var result = await bootstrapper.BootstrapAsync();

        Assert.True(result.Executed);
        Assert.False(result.Created);
        Assert.Equal(originalHash, (await userManager.FindByEmailAsync("person@univ.ru"))?.PasswordHash);
        Assert.False(await userManager.IsInRoleAsync(existingStudent, SystemRoles.Admin));
    }

    [Fact]
    public async Task BootstrapAsync_WhenPlaceholderPasswordProvided_ShouldReject()
    {
        await using var context = CreateInMemoryContext(nameof(BootstrapAsync_WhenPlaceholderPasswordProvided_ShouldReject));
        using var userManager = CreateUserManager(context, out var roleInitializer);

        var config = BuildConfig(
            enabled: true,
            email: "admin@univ.ru",
            password: "CHANGE_ME_STRONG_PASSWORD");

        var bootstrapper = new InitialAdminBootstrapper(
            config,
            roleInitializer,
            userManager,
            NullLogger<InitialAdminBootstrapper>.Instance);

        await Assert.ThrowsAsync<InvalidOperationException>(() => bootstrapper.BootstrapAsync());
        Assert.Empty(await context.Users.ToListAsync());
    }

    private static DormitoryDbContext CreateInMemoryContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseInMemoryDatabase($"initial_admin_test_{databaseName}_{Guid.NewGuid():N}")
            .Options;

        return new DormitoryDbContext(options);
    }

    private static UserManager<ApplicationUser> CreateUserManager(
        DormitoryDbContext context,
        out SystemRoleInitializer roleInitializer)
    {
        var userStore = new UserStore<ApplicationUser, ApplicationRole, DormitoryDbContext, Guid>(context);
        var roleStore = new RoleStore<ApplicationRole, DormitoryDbContext, Guid>(context);
        var roleManager = new RoleManager<ApplicationRole>(
            roleStore,
            [],
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            NullLogger<RoleManager<ApplicationRole>>.Instance);

        roleInitializer = new SystemRoleInitializer(roleManager, NullLogger<SystemRoleInitializer>.Instance);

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
            userStore,
            identityOptions,
            new PasswordHasher<ApplicationUser>(),
            [new UserValidator<ApplicationUser>()],
            [new PasswordValidator<ApplicationUser>()],
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            services: null!,
            NullLogger<UserManager<ApplicationUser>>.Instance);
    }

    private static IConfiguration BuildConfig(
        bool enabled,
        string? email,
        string? password,
        string? fullName = null,
        string? userName = null)
    {
        var dict = new Dictionary<string, string?>
        {
            ["BootstrapAdmin:Enabled"] = enabled ? "true" : "false"
        };
        if (email is not null) dict["BootstrapAdmin:Email"] = email;
        if (password is not null) dict["BootstrapAdmin:Password"] = password;
        if (fullName is not null) dict["BootstrapAdmin:FullName"] = fullName;
        if (userName is not null) dict["BootstrapAdmin:UserName"] = userName;

        return new ConfigurationBuilder().AddInMemoryCollection(dict).Build();
    }

    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public List<string> Messages { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            Messages.Add(formatter(state, exception));
        }
    }
}
