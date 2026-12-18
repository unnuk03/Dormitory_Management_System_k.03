using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Dormitory.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Dormitory.Tests.Integration;

public sealed class FallbackAuthorizationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public FallbackAuthorizationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task ProtectedEndpoint_WhenUnauthenticatedWithRealCookiePipeline_ShouldReturn401()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureServices(services =>
            {
                services.AddControllers()
                    .AddApplicationPart(typeof(FallbackProtectedProbeController).Assembly);
            });
        }).CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });

        var response = await client.GetAsync("/api/test/protected-probe");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task ProtectedEndpoint_WhenAuthenticated_ShouldReturn200AndRejectUnauthenticated()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureServices(services =>
            {
                services.AddControllers()
                    .AddApplicationPart(typeof(FallbackProtectedProbeController).Assembly);

                services.AddAuthentication(options =>
                {
                    options.DefaultAuthenticateScheme = TestHeaderAuthHandler.SchemeName;
                    options.DefaultChallengeScheme = IdentityConstants.ApplicationScheme;
                }).AddScheme<AuthenticationSchemeOptions, TestHeaderAuthHandler>(
                    TestHeaderAuthHandler.SchemeName,
                    _ => { });
            });
        }).CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });

        var unauthenticatedResponse = await client.GetAsync("/api/test/protected-probe");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthenticatedResponse.StatusCode);

        using var authenticatedRequest = new HttpRequestMessage(HttpMethod.Get, "/api/test/protected-probe");
        authenticatedRequest.Headers.Add(TestHeaderAuthHandler.HeaderName, "student-test-user");

        var authenticatedResponse = await client.SendAsync(authenticatedRequest);
        Assert.Equal(HttpStatusCode.OK, authenticatedResponse.StatusCode);

        var payload = await authenticatedResponse.Content.ReadFromJsonAsync<ProbeResponse>();
        Assert.NotNull(payload);
        Assert.Equal("student-test-user", payload.User);
    }

    [Fact]
    public async Task PublicEndpoints_ShouldRemainAccessibleWithoutAuthentication()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
        }).CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost")
        });

        var healthResponse = await client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, healthResponse.StatusCode);

        var dbHealthResponse = await client.GetAsync("/api/health/db");
        Assert.NotEqual(HttpStatusCode.Unauthorized, dbHealthResponse.StatusCode);
        Assert.NotEqual(HttpStatusCode.Forbidden, dbHealthResponse.StatusCode);

        var csrfResponse = await client.GetAsync("/api/antiforgery/token");
        Assert.Equal(HttpStatusCode.OK, csrfResponse.StatusCode);
    }

    [Fact]
    public async Task HttpRequests_ShouldNotRunRoleInitializerPerRequest()
    {
        var spy = new SpyRoleInitializer();

        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IRoleInitializer>();
                services.AddSingleton<IRoleInitializer>(spy);
                services.AddControllers()
                    .AddApplicationPart(typeof(FallbackProtectedProbeController).Assembly);
            });
        }).CreateClient();

        await client.GetAsync("/api/health");
        await client.GetAsync("/api/antiforgery/token");
        await client.GetAsync("/api/test/protected-probe");

        Assert.Equal(0, spy.InvocationCount);
    }

    private sealed record ProbeResponse(string? User);

    private sealed class SpyRoleInitializer : IRoleInitializer
    {
        public int InvocationCount { get; private set; }

        public Task InitializeAsync(CancellationToken cancellationToken = default)
        {
            InvocationCount++;
            return Task.CompletedTask;
        }
    }

    private sealed class TestHeaderAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
    {
        public const string SchemeName = "TestHeaderAuth";
        public const string HeaderName = "X-Test-Auth";

        public TestHeaderAuthHandler(
            IOptionsMonitor<AuthenticationSchemeOptions> options,
            ILoggerFactory logger,
            UrlEncoder encoder)
            : base(options, logger, encoder)
        {
        }

        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            if (!Request.Headers.TryGetValue(HeaderName, out var userValues) ||
                string.IsNullOrWhiteSpace(userValues.FirstOrDefault()))
            {
                return Task.FromResult(AuthenticateResult.NoResult());
            }

            var userName = userValues.First()!;
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
                new Claim(ClaimTypes.Name, userName),
                new Claim(ClaimTypes.Role, "Student")
            };

            var identity = new ClaimsIdentity(claims, SchemeName);
            var principal = new ClaimsPrincipal(identity);
            var ticket = new AuthenticationTicket(principal, SchemeName);

            return Task.FromResult(AuthenticateResult.Success(ticket));
        }
    }
}

[ApiController]
[Route("api/test/protected-probe")]
public sealed class FallbackProtectedProbeController : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new { user = User.Identity?.Name });
    }
}
