using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Dormitory.Tests.Unit;

public sealed class DemoStudentSeederTests
{
    private static DormitoryDbContext CreateInMemoryContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;

        return new DormitoryDbContext(options);
    }

    private static UserManager<ApplicationUser> CreateUserManager(DormitoryDbContext context)
    {
        var store = new UserStore<ApplicationUser, ApplicationRole, DormitoryDbContext, Guid>(context);
        var roleStore = new RoleStore<ApplicationRole, DormitoryDbContext, Guid>(context);
        var roleManager = new RoleManager<ApplicationRole>(
            roleStore,
            [],
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            NullLogger<RoleManager<ApplicationRole>>.Instance);

        if (!roleManager.RoleExistsAsync(SystemRoles.Student).GetAwaiter().GetResult())
        {
            roleManager.CreateAsync(new ApplicationRole(SystemRoles.Student)).GetAwaiter().GetResult();
        }

        return new UserManager<ApplicationUser>(
            store,
            Options.Create(new IdentityOptions()),
            new PasswordHasher<ApplicationUser>(),
            [],
            [],
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            null!,
            NullLogger<UserManager<ApplicationUser>>.Instance);
    }

    [Fact]
    public async Task SeedAsync_ShouldCreateAlisherFacultyAndAccommodationIdempotentlyWithoutSofia()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_ShouldCreateAlisherFacultyAndAccommodationIdempotentlyWithoutSofia));
        var roomSeeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);
        await roomSeeder.SeedAsync();

        using var userManager = CreateUserManager(context);
        var demoSeeder = new DemoStudentSeeder(context, userManager, NullLogger<DemoStudentSeeder>.Instance);

        var first = await demoSeeder.SeedAsync();
        var second = await demoSeeder.SeedAsync();

        Assert.NotNull(first.StudentId);
        Assert.True(first.FacultyCreated);
        Assert.True(first.StudentCreated);
        Assert.True(first.AccommodationCreated);
        Assert.False(first.UserLinked);

        Assert.Equal(first.StudentId, second.StudentId);
        Assert.False(second.FacultyCreated);
        Assert.False(second.StudentCreated);
        Assert.False(second.AccommodationCreated);
        Assert.False(second.UserLinked);

        Assert.Single(await context.Faculties.ToListAsync());
        Assert.Single(await context.Students.ToListAsync());
        Assert.Single(await context.AccommodationHistory.ToListAsync());

        var alisherStay = await context.AccommodationHistory
            .Include(ah => ah.Room)
            .SingleAsync(ah => ah.StudentId == first.StudentId && ah.EvictedAt == null);

        Assert.Equal("204Б", alisherStay.Room?.RoomNumber);
        Assert.Null((await context.Students.SingleAsync()).UserId);
    }

    [Fact]
    public async Task SeedAsync_WhenExistingAlisherUserPresent_ShouldLinkOnlyAlisherAndLeaveSofiaUnlinked()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_WhenExistingAlisherUserPresent_ShouldLinkOnlyAlisherAndLeaveSofiaUnlinked));
        var roomSeeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);
        await roomSeeder.SeedAsync();

        using var userManager = CreateUserManager(context);

        var alisherUser = new ApplicationUser
        {
            UserName = "alisher",
            Email = "alisher@student.univ.ru",
            EmailConfirmed = true,
            FullName = "Алишер Каримов",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Assert.True((await userManager.CreateAsync(alisherUser, "StudentPass123")).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(alisherUser, SystemRoles.Student)).Succeeded);
        var originalPasswordHash = alisherUser.PasswordHash;

        var sofiaUser = new ApplicationUser
        {
            UserName = "sofia",
            Email = "sofia.dmitrieva@student.univ.ru",
            EmailConfirmed = true,
            FullName = "София Дмитриева",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Assert.True((await userManager.CreateAsync(sofiaUser, "StudentPass123")).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(sofiaUser, SystemRoles.Student)).Succeeded);

        var demoSeeder = new DemoStudentSeeder(context, userManager, NullLogger<DemoStudentSeeder>.Instance);
        var result = await demoSeeder.SeedAsync();

        Assert.True(result.UserLinked);
        Assert.Equal(2, await context.Users.CountAsync());
        Assert.Equal(originalPasswordHash, (await userManager.FindByIdAsync(alisherUser.Id.ToString()))?.PasswordHash);

        var lookup = new StudentProfileLookup(context);
        var alisherProfile = await lookup.FindActiveStudentProfileByUserIdAsync(alisherUser.Id);
        var sofiaProfile = await lookup.FindActiveStudentProfileByUserIdAsync(sofiaUser.Id);

        Assert.NotNull(alisherProfile);
        Assert.Equal("Каримов Алишер Рустамович", alisherProfile.FullName);
        Assert.Equal("204Б", alisherProfile.RoomNumber);
        Assert.Equal("2024-09-01", alisherProfile.SettlementDate);

        Assert.Null(sofiaProfile);
    }

    [Fact]
    public async Task SeedAsync_WhenAlisherUsesLegacyEmailOrUsernameFallback_ShouldLinkSafelyWithoutDuplicates()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_WhenAlisherUsesLegacyEmailOrUsernameFallback_ShouldLinkSafelyWithoutDuplicates));
        var roomSeeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);
        await roomSeeder.SeedAsync();

        using var userManager = CreateUserManager(context);

        var alisherByUsername = new ApplicationUser
        {
            UserName = DemoStudentSeeder.DemoStudentUserName,
            Email = "custom-alisher@univ.ru",
            EmailConfirmed = true,
            FullName = "Алишер Каримов",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Assert.True((await userManager.CreateAsync(alisherByUsername, "StudentPass123")).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(alisherByUsername, SystemRoles.Student)).Succeeded);

        var demoSeeder = new DemoStudentSeeder(context, userManager, NullLogger<DemoStudentSeeder>.Instance);
        var result = await demoSeeder.SeedAsync();

        Assert.True(result.UserLinked);
        Assert.Single(await context.Users.ToListAsync());

        var lookup = new StudentProfileLookup(context);
        var profile = await lookup.FindActiveStudentProfileByUserIdAsync(alisherByUsername.Id);
        Assert.NotNull(profile);
        Assert.Equal("Каримов Алишер Рустамович", profile.FullName);
    }
}
