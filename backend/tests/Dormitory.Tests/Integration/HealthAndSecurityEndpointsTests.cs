using System.Net;
using System.Net.Http.Json;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Common.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Dormitory.Tests.Integration;

public sealed class HealthAndSecurityEndpointsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public HealthAndSecurityEndpointsTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task GetApiHealth_ShouldReturnOkWithoutDatabase()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
        }).CreateClient();

        var response = await client.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payload = await response.Content.ReadFromJsonAsync<ApiHealthResponse>();
        Assert.NotNull(payload);
        Assert.Equal("Healthy", payload.Status);
        Assert.Equal("Dormitory.Api", payload.Service);
    }

    [Fact]
    public async Task GetDatabaseHealth_WhenUnconfigured_ShouldReturn503WithoutSecrets()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = ""
                });
            });
        }).CreateClient();

        var response = await client.GetAsync("/api/health/db");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var payload = await response.Content.ReadFromJsonAsync<DatabaseHealthResponse>();
        Assert.NotNull(payload);
        Assert.False(payload.Reachable);
        Assert.Equal("Unhealthy", payload.Status);
        Assert.Equal("DATABASE_NOT_CONFIGURED", payload.ErrorCode);
    }

    [Fact]
    public async Task GetDatabaseHealth_WhenUnreachableHost_ShouldReturn503WithoutLeakingConnectionString()
    {
        const string fakeSecret = "VerySecretTestPass987";

        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] =
                        $"Host=127.0.0.1;Port=59999;Database=dormitory_test;Username=app_user;Password={fakeSecret}"
                });
            });
        }).CreateClient();

        var response = await client.GetAsync("/api/health/db");
        var rawBody = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.DoesNotContain(fakeSecret, rawBody);
        Assert.DoesNotContain("59999", rawBody);

        var payload = await response.Content.ReadFromJsonAsync<DatabaseHealthResponse>();
        Assert.NotNull(payload);
        Assert.False(payload.Reachable);
        Assert.Equal("DATABASE_UNAVAILABLE", payload.ErrorCode);
    }

    [Fact]
    public async Task GetDatabaseHealth_WhenReachable_ShouldReturn200Healthy()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDatabaseHealthChecker>();
                services.AddScoped<IDatabaseHealthChecker, HealthyDatabaseCheckerStub>();
            });
        }).CreateClient();

        var response = await client.GetAsync("/api/health/db");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payload = await response.Content.ReadFromJsonAsync<DatabaseHealthResponse>();
        Assert.NotNull(payload);
        Assert.True(payload.Reachable);
        Assert.Equal("Healthy", payload.Status);
    }

    [Fact]
    public async Task GetAntiforgeryToken_ShouldReturnTokenAndHttpOnlyXsrfCookie()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
        }).CreateClient();

        var response = await client.GetAsync("/api/antiforgery/token");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("X-XSRF-TOKEN", body);

        Assert.True(response.Headers.TryGetValues("Set-Cookie", out var setCookies));
        var xsrfCookie = setCookies.FirstOrDefault(c => c.StartsWith("Dormitory.XSRF="));
        Assert.NotNull(xsrfCookie);
        Assert.Contains("httponly", xsrfCookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task OpenApiAndCors_ShouldBeConfiguredInDevelopment()
    {
        using var client = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
        }).CreateClient();

        var openApiResponse = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, openApiResponse.StatusCode);
        var openApiBody = await openApiResponse.Content.ReadAsStringAsync();
        Assert.Contains("/api/health", openApiBody);

        using var corsRequest = new HttpRequestMessage(HttpMethod.Options, "/api/health");
        corsRequest.Headers.Add("Origin", "http://localhost:3000");
        corsRequest.Headers.Add("Access-Control-Request-Method", "GET");

        var corsResponse = await client.SendAsync(corsRequest);
        Assert.True(corsResponse.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowedOrigin));
        Assert.Equal("http://localhost:3000", allowedOrigin.Single());
        Assert.True(corsResponse.Headers.TryGetValues("Access-Control-Allow-Credentials", out var allowCreds));
        Assert.Equal("true", allowCreds.Single());
    }

    private sealed class HealthyDatabaseCheckerStub : IDatabaseHealthChecker
    {
        public Task<DatabaseHealthResponse> CheckAsync(CancellationToken cancellationToken = default)
        {
            return Task.FromResult(new DatabaseHealthResponse(
                Status: "Healthy",
                Database: "PostgreSQL",
                Reachable: true,
                ErrorCode: null,
                Message: "PostgreSQL connection succeeded.",
                CheckedAtUtc: DateTimeOffset.UtcNow));
        }
    }
}
