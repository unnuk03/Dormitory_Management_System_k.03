using System.Diagnostics;
using System.Net;
using Dormitory.Api.Filters;
using Dormitory.Api.Middleware;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Dormitory.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddInfrastructure(builder.Configuration);

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = builder.Configuration.GetValue<int?>("ForwardedHeaders:ForwardLimit") ?? 2;

    options.KnownProxies.Clear();
    options.KnownIPNetworks.Clear();

    if (!builder.Configuration.GetValue<bool>("ForwardedHeaders:TrustAllProxies"))
    {
        // Доверяем только локальным/внутренним сетям reverse proxy (loopback, RFC1918, CGNAT Render, IPv6 ULA),
        // чтобы внешние клиенты не могли подделать X-Forwarded-For / X-Forwarded-Proto.
        string[] defaultTrustedCidrs =
        [
            "127.0.0.0/8",
            "10.0.0.0/8",
            "172.16.0.0/12",
            "192.168.0.0/16",
            "100.64.0.0/10",
            "::1/128",
            "fc00::/7"
        ];

        foreach (var cidr in defaultTrustedCidrs)
        {
            options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(cidr));
        }

        var extraNetworks = builder.Configuration
            .GetSection("ForwardedHeaders:KnownNetworks")
            .Get<string[]>();

        if (extraNetworks is not null)
        {
            foreach (var cidr in extraNetworks.Where(c => !string.IsNullOrWhiteSpace(c)))
            {
                if (System.Net.IPNetwork.TryParse(cidr.Trim(), out var network))
                {
                    options.KnownIPNetworks.Add(network);
                }
            }
        }
    }
});

builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "Dormitory.Auth";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
    options.SlidingExpiration = true;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);

    options.Events.OnRedirectToLogin = async context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsJsonAsync(
            new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Unauthorized",
                Detail = "Требуется аутентификация.",
                Instance = context.Request.Path
            },
            options: null,
            contentType: "application/problem+json");
    };

    options.Events.OnRedirectToAccessDenied = async context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(
            new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "Forbidden",
                Detail = "Недостаточно прав для доступа к ресурсу.",
                Instance = context.Request.Path
            },
            options: null,
            contentType: "application/problem+json");
    };
});

builder.Services.Configure<SecurityStampValidatorOptions>(options =>
{
    options.ValidationInterval = TimeSpan.FromSeconds(15);
});

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.Name = "Dormitory.XSRF";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
});

builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build())
    .AddPolicy("RequireAdmin", policy => policy.RequireRole(SystemRoles.Admin))
    .AddPolicy("RequireStaff", policy => policy.RequireRole(SystemRoles.Staff))
    .AddPolicy("RequireStudent", policy => policy.RequireRole(SystemRoles.Student));

builder.Services.AddCors();
builder.Services.AddOptions<CorsOptions>()
    .Configure<IConfiguration>((options, configuration) =>
    {
        var allowedOrigins = ResolveAllowedCorsOrigins(configuration);

        options.AddPolicy("FrontendPolicy", policy =>
        {
            policy
                .WithOrigins(allowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
    });

builder.Services.AddScoped<AutoValidateAntiforgeryFilter>();
builder.Services.AddControllers(options =>
{
    options.Filters.AddService<AutoValidateAntiforgeryFilter>();
});

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Extensions["traceId"] =
            Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
    };
});

builder.Services.AddOpenApi();

var app = builder.Build();

if (args.Contains("--migrate", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var migrationRunner = scope.ServiceProvider.GetRequiredService<IDatabaseMigrationRunner>();
    await migrationRunner.MigrateAsync();
    return;
}

if (args.Contains("--init-roles", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var roleInitializer = scope.ServiceProvider.GetRequiredService<IRoleInitializer>();
    await roleInitializer.InitializeAsync();
    return;
}

if (args.Contains("--bootstrap-admin", StringComparer.OrdinalIgnoreCase))
{
    if (!app.Environment.IsDevelopment())
    {
        app.Logger.LogError("Команда --bootstrap-admin доступна только в среде Development.");
        Environment.ExitCode = 1;
        return;
    }

    using var scope = app.Services.CreateScope();
    var adminBootstrapper = scope.ServiceProvider.GetRequiredService<IDevelopmentAdminBootstrapper>();
    var result = await adminBootstrapper.BootstrapAsync(requireConfiguredCredentials: true);
    app.Logger.LogInformation("{BootstrapMessage}", result.Message);
    return;
}

if (args.Contains("--bootstrap-initial-admin", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var initialAdminBootstrapper = scope.ServiceProvider.GetRequiredService<IInitialAdminBootstrapper>();
    var result = await initialAdminBootstrapper.BootstrapAsync();
    app.Logger.LogInformation("{BootstrapMessage}", result.Message);
    return;
}

if (args.Contains("--seed-dormitory", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var dormitorySeeder = scope.ServiceProvider.GetRequiredService<IDormitoryDataSeeder>();
    var seedResult = await dormitorySeeder.SeedAsync();
    var demoStudentSeeder = scope.ServiceProvider.GetRequiredService<IDemoStudentSeeder>();
    var demoResult = await demoStudentSeeder.SeedAsync();
    app.Logger.LogInformation(
        "Заполнение общежития завершено: корпусов +{Blocks}, типов +{Types}, служебных +{Service}, жилых +{Living}, оснащения +{Equipment}; демо-студент ID={StudentId} (создан={StudentCreated}, заселён={AccommodationCreated}, привязан={UserLinked}).",
        seedResult.BlocksCreated,
        seedResult.ServiceTypesCreated,
        seedResult.ServiceRoomsCreated,
        seedResult.LivingRoomsCreated,
        seedResult.EquipmentItemsCreated,
        demoResult.StudentId,
        demoResult.StudentCreated,
        demoResult.AccommodationCreated,
        demoResult.UserLinked);
    return;
}

if (args.Contains("--seed-demo-student", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var demoStudentSeeder = scope.ServiceProvider.GetRequiredService<IDemoStudentSeeder>();
    var demoResult = await demoStudentSeeder.SeedAsync();
    app.Logger.LogInformation(
        "Инициализация демо-профиля студента завершена: StudentId={StudentId}, создано={StudentCreated}, заселено={AccommodationCreated}, привязано={UserLinked}.",
        demoResult.StudentId,
        demoResult.StudentCreated,
        demoResult.AccommodationCreated,
        demoResult.UserLinked);
    return;
}

if (app.Configuration.GetValue<bool>("Database:ApplyMigrationsOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var migrationRunner = scope.ServiceProvider.GetRequiredService<IDatabaseMigrationRunner>();
    await migrationRunner.MigrateAsync();
}

if (app.Configuration.GetValue<bool>("Identity:InitializeRolesOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var roleInitializer = scope.ServiceProvider.GetRequiredService<IRoleInitializer>();
    await roleInitializer.InitializeAsync();
}

if (app.Configuration.GetValue<bool>("SeedData:InitializeDormitoryOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var dormitorySeeder = scope.ServiceProvider.GetRequiredService<IDormitoryDataSeeder>();
    await dormitorySeeder.SeedAsync();
    var demoStudentSeeder = scope.ServiceProvider.GetRequiredService<IDemoStudentSeeder>();
    await demoStudentSeeder.SeedAsync();
}
else if (app.Configuration.GetValue<bool>("SeedData:SeedDemoStudentOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var demoStudentSeeder = scope.ServiceProvider.GetRequiredService<IDemoStudentSeeder>();
    await demoStudentSeeder.SeedAsync();
}

if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var adminBootstrapper = scope.ServiceProvider.GetRequiredService<IDevelopmentAdminBootstrapper>();
    await adminBootstrapper.BootstrapAsync(requireConfiguredCredentials: false);
}

if (app.Configuration.GetValue<bool>("BootstrapAdmin:Enabled"))
{
    using var scope = app.Services.CreateScope();
    var initialAdminBootstrapper = scope.ServiceProvider.GetRequiredService<IInitialAdminBootstrapper>();
    await initialAdminBootstrapper.BootstrapAsync();
}

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Dormitory API v1");
        options.RoutePrefix = "swagger";
    });
}

app.UseCors("FrontendPolicy");

if (!app.Environment.IsDevelopment() && app.Configuration.GetValue<bool>("HttpsRedirection:Enabled"))
{
    app.UseWhen(
        context =>
            !HttpMethods.IsOptions(context.Request.Method) &&
            !context.Request.Path.StartsWithSegments("/api/health", StringComparison.OrdinalIgnoreCase),
        branch => branch.UseHttpsRedirection());
}

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

static string[] ResolveAllowedCorsOrigins(IConfiguration configuration)
{
    var rawSingleValue = configuration["Cors:AllowedOrigins"];
    var arrayOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

    IEnumerable<string> candidates = !string.IsNullOrWhiteSpace(rawSingleValue)
        ? rawSingleValue.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        : arrayOrigins;

    var normalized = candidates
        .Select(origin => origin.Trim().TrimEnd('/'))
        .Where(origin =>
            !string.IsNullOrWhiteSpace(origin) &&
            origin != "*" &&
            Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
            (string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) ||
             string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)))
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();

    return normalized.Length > 0 ? normalized : ["http://localhost:3000"];
}

public partial class Program;
