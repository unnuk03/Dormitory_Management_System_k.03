using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Dormitory.Tests.Integration;

public sealed class ProductionDeploymentPipelineTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly WebApplicationFactory<Program> _factory;

    public ProductionDeploymentPipelineTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task ProductionHealthAndOptionsPreflight_ShouldNeverRedirectToHttps()
    {
        using var app = CreateProductionApp(
            nameof(ProductionHealthAndOptionsPreflight_ShouldNeverRedirectToHttps),
            extraConfig: new Dictionary<string, string?>
            {
                ["HttpsRedirection:Enabled"] = "true",
                ["Cors:AllowedOrigins:0"] = "https://dormitory-web.vercel.app/"
            });

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            BaseAddress = new Uri("http://localhost")
        });

        var healthResp = await client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, healthResp.StatusCode);

        var dbHealthResp = await client.GetAsync("/api/health/db");
        Assert.Equal(HttpStatusCode.ServiceUnavailable, dbHealthResp.StatusCode);

        using var preflightReq = new HttpRequestMessage(HttpMethod.Options, "/api/auth/login");
        preflightReq.Headers.Add("Origin", "https://dormitory-web.vercel.app");
        preflightReq.Headers.Add("Access-Control-Request-Method", "POST");
        preflightReq.Headers.Add("Access-Control-Request-Headers", "content-type,x-xsrf-token");

        var preflightResp = await client.SendAsync(preflightReq);
        Assert.NotEqual(HttpStatusCode.RedirectKeepVerb, preflightResp.StatusCode);
        Assert.NotEqual(HttpStatusCode.MovedPermanently, preflightResp.StatusCode);
        Assert.True(preflightResp.IsSuccessStatusCode);

        Assert.True(preflightResp.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowedOrigin));
        Assert.Equal("https://dormitory-web.vercel.app", allowedOrigin.Single());
        Assert.True(preflightResp.Headers.TryGetValues("Access-Control-Allow-Credentials", out var allowCreds));
        Assert.Equal("true", allowCreds.Single());
    }

    [Fact]
    public async Task ProductionCors_ShouldRejectDisallowedOriginsAndIgnoreWildcard()
    {
        using var app = CreateProductionApp(
            nameof(ProductionCors_ShouldRejectDisallowedOriginsAndIgnoreWildcard),
            extraConfig: new Dictionary<string, string?>
            {
                ["Cors:AllowedOrigins:0"] = "*",
                ["Cors:AllowedOrigins:1"] = "https://dormitory-web.vercel.app/"
            });

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });

        using var disallowedPreflight = new HttpRequestMessage(HttpMethod.Options, "/api/health");
        disallowedPreflight.Headers.Add("Origin", "https://evil.example.com");
        disallowedPreflight.Headers.Add("Access-Control-Request-Method", "GET");

        var disallowedResp = await client.SendAsync(disallowedPreflight);
        Assert.False(disallowedResp.Headers.Contains("Access-Control-Allow-Origin"));

        using var allowedPreflight = new HttpRequestMessage(HttpMethod.Options, "/api/health");
        allowedPreflight.Headers.Add("Origin", "https://dormitory-web.vercel.app");
        allowedPreflight.Headers.Add("Access-Control-Request-Method", "GET");

        var allowedResp = await client.SendAsync(allowedPreflight);
        Assert.True(allowedResp.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowedOrigin));
        Assert.Equal("https://dormitory-web.vercel.app", allowedOrigin.Single());
    }

    [Fact]
    public async Task ProductionCookies_BehindTrustedHttpsProxy_ShouldEmitHttpOnlySecureSameSiteLax()
    {
        using var app = CreateProductionApp(
            nameof(ProductionCookies_BehindTrustedHttpsProxy_ShouldEmitHttpOnlySecureSameSiteLax),
            seedAdmin: true);

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false,
            BaseAddress = new Uri("http://localhost")
        });

        using var csrfReq = new HttpRequestMessage(HttpMethod.Get, "/api/antiforgery/token");
        csrfReq.Headers.Add("X-Test-Remote-Ip", "10.0.1.15");
        csrfReq.Headers.Add("X-Forwarded-Proto", "https");

        var csrfResp = await client.SendAsync(csrfReq);
        Assert.Equal(HttpStatusCode.OK, csrfResp.StatusCode);

        Assert.True(csrfResp.Headers.TryGetValues("Set-Cookie", out var csrfCookies));
        var xsrfCookie = csrfCookies.FirstOrDefault(c => c.StartsWith("Dormitory.XSRF=", StringComparison.Ordinal));
        Assert.NotNull(xsrfCookie);
        Assert.Contains("httponly", xsrfCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", xsrfCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", xsrfCookie, StringComparison.OrdinalIgnoreCase);

        var xsrfCookiePair = xsrfCookie.Split(';', 2)[0].Trim();

        var csrfPayload = await csrfResp.Content.ReadFromJsonAsync<AntiforgeryDto>(JsonOptions);
        Assert.NotNull(csrfPayload);

        using var loginReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new
            {
                email = "admin@dormitory.local",
                password = "AdminPass123"
            })
        };
        loginReq.Headers.Add("X-Test-Remote-Ip", "10.0.1.15");
        loginReq.Headers.Add("X-Forwarded-Proto", "https");
        loginReq.Headers.Add("Cookie", xsrfCookiePair);
        loginReq.Headers.Add(csrfPayload.HeaderName, csrfPayload.RequestToken);

        var loginResp = await client.SendAsync(loginReq);
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        Assert.True(loginResp.Headers.TryGetValues("Set-Cookie", out var authCookies));
        var authCookie = authCookies.FirstOrDefault(c => c.StartsWith("Dormitory.Auth=", StringComparison.Ordinal));
        Assert.NotNull(authCookie);
        Assert.Contains("httponly", authCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", authCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", authCookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ForwardedHeaders_ShouldTrustInternalProxyAndIgnoreSpoofedPublicClientHeaders()
    {
        using var app = CreateProductionApp(nameof(ForwardedHeaders_ShouldTrustInternalProxyAndIgnoreSpoofedPublicClientHeaders));
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            BaseAddress = new Uri("http://localhost")
        });

        // Trusted internal Render proxy IP (10.x)
        using var trustedReq = new HttpRequestMessage(HttpMethod.Get, "/api/test/forwarded-probe");
        trustedReq.Headers.Add("X-Test-Remote-Ip", "10.20.30.40");
        trustedReq.Headers.Add("X-Forwarded-Proto", "https");
        trustedReq.Headers.Add("X-Forwarded-For", "203.0.113.55");

        var trustedResp = await client.SendAsync(trustedReq);
        Assert.Equal(HttpStatusCode.OK, trustedResp.StatusCode);
        var trustedInfo = await trustedResp.Content.ReadFromJsonAsync<ForwardedProbeDto>(JsonOptions);
        Assert.NotNull(trustedInfo);
        Assert.Equal("https", trustedInfo.Scheme);
        Assert.Equal("203.0.113.55", trustedInfo.RemoteIp);

        // Untrusted public IP attempting header spoofing
        using var untrustedReq = new HttpRequestMessage(HttpMethod.Get, "/api/test/forwarded-probe");
        untrustedReq.Headers.Add("X-Test-Remote-Ip", "198.51.100.10");
        untrustedReq.Headers.Add("X-Forwarded-Proto", "https");
        untrustedReq.Headers.Add("X-Forwarded-For", "203.0.113.99");

        var untrustedResp = await client.SendAsync(untrustedReq);
        Assert.Equal(HttpStatusCode.OK, untrustedResp.StatusCode);
        var untrustedInfo = await untrustedResp.Content.ReadFromJsonAsync<ForwardedProbeDto>(JsonOptions);
        Assert.NotNull(untrustedInfo);
        Assert.Equal("http", untrustedInfo.Scheme);
        Assert.Equal("198.51.100.10", untrustedInfo.RemoteIp);
    }

    private WebApplicationFactory<Program> CreateProductionApp(
        string testName,
        bool seedAdmin = false,
        Dictionary<string, string?>? extraConfig = null)
    {
        var dbName = $"prod_pipeline_{testName}_{Guid.NewGuid():N}";

        var app = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                var settings = new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = ""
                };
                if (extraConfig is not null)
                {
                    foreach (var kv in extraConfig)
                    {
                        settings[kv.Key] = kv.Value;
                    }
                }
                config.AddInMemoryCollection(settings);
            });

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<DormitoryDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<DormitoryDbContext>>();
                services.AddDbContext<DormitoryDbContext>(options =>
                    options.UseInMemoryDatabase(dbName));

                services.AddTransient<IStartupFilter, TestRemoteIpStartupFilter>();
                services.AddControllers()
                    .AddApplicationPart(typeof(ForwardedProbeController).Assembly);
            });
        });

        if (seedAdmin)
        {
            using var scope = app.Services.CreateScope();
            var roleInit = scope.ServiceProvider.GetRequiredService<IRoleInitializer>();
            roleInit.InitializeAsync().GetAwaiter().GetResult();

            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var admin = new ApplicationUser
            {
                UserName = "admin@dormitory.local",
                Email = "admin@dormitory.local",
                EmailConfirmed = true,
                FullName = "Администратор",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            };
            userManager.CreateAsync(admin, "AdminPass123").GetAwaiter().GetResult();
            userManager.AddToRoleAsync(admin, SystemRoles.Admin).GetAwaiter().GetResult();
        }

        return app;
    }

    private sealed class TestRemoteIpStartupFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
        {
            return app =>
            {
                app.Use(async (context, nextMiddleware) =>
                {
                    if (context.Request.Headers.TryGetValue("X-Test-Remote-Ip", out var rawIp) &&
                        IPAddress.TryParse(rawIp.FirstOrDefault(), out var parsedIp))
                    {
                        context.Connection.RemoteIpAddress = parsedIp;
                    }

                    await nextMiddleware();
                });

                next(app);
            };
        }
    }

    private sealed record AntiforgeryDto(string HeaderName, string RequestToken);

    private sealed record ForwardedProbeDto(string Scheme, string? RemoteIp);
}

[ApiController]
[Route("api/test/forwarded-probe")]
[AllowAnonymous]
public sealed class ForwardedProbeController : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new
        {
            scheme = HttpContext.Request.Scheme,
            remoteIp = HttpContext.Connection.RemoteIpAddress?.ToString()
        });
    }
}
