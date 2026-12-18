using Dormitory.Infrastructure.Persistence;
using Npgsql;

namespace Dormitory.Tests.Unit;

public sealed class PostgresConnectionStringResolverTests
{
    [Fact]
    public void Resolve_WhenNullEmptyOrPlaceholder_ShouldReturnNullAndReportUnconfigured()
    {
        Assert.False(PostgresConnectionStringResolver.IsConfigured(null));
        Assert.False(PostgresConnectionStringResolver.IsConfigured("   "));
        Assert.False(PostgresConnectionStringResolver.IsConfigured("Host=localhost;Password=CHANGE_ME_STRONG_PASSWORD"));

        Assert.Null(PostgresConnectionStringResolver.Resolve(null));
        Assert.Null(PostgresConnectionStringResolver.Resolve("   "));
        Assert.Null(PostgresConnectionStringResolver.Resolve("Host=localhost;Password=CHANGE_ME_STRONG_PASSWORD"));
    }

    [Fact]
    public void Resolve_WhenStandardLocalNpgsqlString_ShouldPreserveWithoutForcingSsl()
    {
        const string input = "Host=localhost;Port=5432;Database=dormitory_db;Username=dormitory_app;Password=LocalPass123!";

        var resolved = PostgresConnectionStringResolver.Resolve(input);

        Assert.Equal(input, resolved);
    }

    [Fact]
    public void Resolve_WhenRemoteKeyValueStringWithoutSslMode_ShouldDefaultToSslModeRequire()
    {
        const string input = "Host=dpg-sample.oregon-postgres.render.com;Port=5432;Database=dormitory_db;Username=dorm_user;Password=SecretPass123!";

        var resolved = PostgresConnectionStringResolver.Resolve(input);
        Assert.NotNull(resolved);

        var builder = new NpgsqlConnectionStringBuilder(resolved);
        Assert.Equal("dpg-sample.oregon-postgres.render.com", builder.Host);
        Assert.Equal("dormitory_db", builder.Database);
        Assert.Equal(SslMode.Require, builder.SslMode);
    }

    [Fact]
    public void Resolve_WhenRenderOrNeonPostgresUrl_ShouldConvertToNpgsqlWithSslRequireAndDecodedCredentials()
    {
        const string neonUrl =
            "postgresql://neon_user:P%40ss%2Fword%2B123@ep-cool-sky-123456.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

        var resolved = PostgresConnectionStringResolver.Resolve(neonUrl);
        Assert.NotNull(resolved);

        var builder = new NpgsqlConnectionStringBuilder(resolved);
        Assert.Equal("ep-cool-sky-123456.us-east-2.aws.neon.tech", builder.Host);
        Assert.Equal(5432, builder.Port);
        Assert.Equal("neondb", builder.Database);
        Assert.Equal("neon_user", builder.Username);
        Assert.Equal("P@ss/word+123", builder.Password);
        Assert.Equal(SslMode.Require, builder.SslMode);
    }

    [Fact]
    public void Resolve_WhenRenderPostgresSchemeWithoutSslQueryParam_ShouldDefaultRemoteToRequire()
    {
        const string renderUrl =
            "postgres://render_user:RenderSecret99@dpg-abc123.frankfurt-postgres.render.com:5433/dormitory_prod";

        var resolved = PostgresConnectionStringResolver.Resolve(renderUrl);
        Assert.NotNull(resolved);

        var builder = new NpgsqlConnectionStringBuilder(resolved);
        Assert.Equal("dpg-abc123.frankfurt-postgres.render.com", builder.Host);
        Assert.Equal(5433, builder.Port);
        Assert.Equal("dormitory_prod", builder.Database);
        Assert.Equal("render_user", builder.Username);
        Assert.Equal("RenderSecret99", builder.Password);
        Assert.Equal(SslMode.Require, builder.SslMode);
    }

    [Fact]
    public void Resolve_WhenInvalidUrlWithSecret_ShouldThrowWithoutLeakingCredentials()
    {
        const string secretPassword = "SuperSecretPasswordDoNotLeak999";
        var malformedUrl = $"postgres://secret_user:{secretPassword}@db.example.com/";

        var ex = Assert.Throws<InvalidOperationException>(() =>
            PostgresConnectionStringResolver.Resolve(malformedUrl));

        Assert.DoesNotContain(secretPassword, ex.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("secret_user", ex.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("db.example.com", ex.Message, StringComparison.Ordinal);
    }
}
