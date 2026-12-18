using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Users.Interfaces;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Dormitory.Infrastructure.Persistence.Rooms;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Dormitory.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddDbContext<DormitoryDbContext>(options =>
        {
            var rawConnectionString = configuration.GetConnectionString("DefaultConnection");
            var resolvedConnectionString = PostgresConnectionStringResolver.Resolve(rawConnectionString);

            options.UseNpgsql(
                resolvedConnectionString,
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "public"));
        });

        services
            .AddIdentity<ApplicationUser, ApplicationRole>(options =>
            {
                options.User.RequireUniqueEmail = true;

                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireNonAlphanumeric = false;

                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddEntityFrameworkStores<DormitoryDbContext>()
            .AddDefaultTokenProviders();

        services.AddScoped<IDatabaseHealthChecker, DatabaseHealthChecker>();
        services.AddScoped<IDatabaseMigrationRunner, DatabaseMigrationRunner>();
        services.AddScoped<IRoleInitializer, SystemRoleInitializer>();
        services.AddScoped<IStudentProfileLookup, StudentProfileLookup>();
        services.AddScoped<IDevelopmentAdminBootstrapper, DevelopmentAdminBootstrapper>();
        services.AddScoped<IInitialAdminBootstrapper, InitialAdminBootstrapper>();
        services.AddScoped<IUserManagementService, UserManagementService>();
        services.AddScoped<IDormitoryDataSeeder, DormitoryDataSeeder>();
        services.AddScoped<IDemoStudentSeeder, DemoStudentSeeder>();
        services.AddScoped<IDormitoryBlockService, DormitoryBlockService>();
        services.AddScoped<IRoomService, RoomService>();
        services.AddScoped<IRoomServiceTypeService, RoomServiceTypeService>();

        return services;
    }
}
