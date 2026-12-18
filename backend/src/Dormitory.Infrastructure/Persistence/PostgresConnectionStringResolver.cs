using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;
using Npgsql;

namespace Dormitory.Infrastructure.Persistence;

/// <summary>
/// Безопасное распознавание и нормализация строки подключения PostgreSQL:
/// поддерживает стандартный формат Npgsql (Host=...) и URL-формат (postgres:// / postgresql://),
/// применяемый Render и Neon, без логирования учётных данных.
/// </summary>
public static partial class PostgresConnectionStringResolver
{
    [GeneratedRegex(@"(^|;)\s*ssl\s*mode\s*=", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex SslModeKeyRegex();

    public static bool IsConfigured(string? rawConnectionString)
    {
        return !string.IsNullOrWhiteSpace(rawConnectionString) &&
               !rawConnectionString.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase);
    }

    public static string? Resolve(string? rawConnectionString)
    {
        if (!IsConfigured(rawConnectionString))
        {
            return null;
        }

        var trimmed = rawConnectionString!.Trim();

        if (trimmed.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
            trimmed.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return ResolveFromUri(trimmed);
        }

        NpgsqlConnectionStringBuilder builder;
        try
        {
            builder = new NpgsqlConnectionStringBuilder(trimmed);
        }
        catch (Exception ex) when (ex is ArgumentException or FormatException)
        {
            throw new InvalidOperationException("Некорректный формат строки подключения PostgreSQL.");
        }

        if (!SslModeKeyRegex().IsMatch(trimmed) &&
            !string.IsNullOrWhiteSpace(builder.Host) &&
            !IsLocalHost(builder.Host))
        {
            builder.SslMode = SslMode.Require;
            return builder.ConnectionString;
        }

        return trimmed;
    }

    private static string ResolveFromUri(string uriString)
    {
        if (!Uri.TryCreate(uriString, UriKind.Absolute, out var uri) ||
            string.IsNullOrWhiteSpace(uri.Host))
        {
            throw new InvalidOperationException("Некорректный URL подключения PostgreSQL.");
        }

        var database = Uri.UnescapeDataString(uri.AbsolutePath.Trim('/'));
        if (string.IsNullOrWhiteSpace(database))
        {
            throw new InvalidOperationException("В URL подключения PostgreSQL не указано имя базы данных.");
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = database
        };

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            var userInfoParts = uri.UserInfo.Split(':', 2);
            if (!string.IsNullOrEmpty(userInfoParts[0]))
            {
                builder.Username = Uri.UnescapeDataString(userInfoParts[0]);
            }

            if (userInfoParts.Length > 1 && !string.IsNullOrEmpty(userInfoParts[1]))
            {
                builder.Password = Uri.UnescapeDataString(userInfoParts[1]);
            }
        }

        SslMode? parsedSslMode = null;
        if (!string.IsNullOrWhiteSpace(uri.Query))
        {
            var query = QueryHelpers.ParseQuery(uri.Query);

            if (query.TryGetValue("sslmode", out var sslModeValues) &&
                !string.IsNullOrWhiteSpace(sslModeValues.FirstOrDefault()))
            {
                parsedSslMode = ParseSslMode(sslModeValues.First()!.Trim());
            }

            if (query.TryGetValue("connect_timeout", out var timeoutValues) &&
                int.TryParse(timeoutValues.FirstOrDefault(), out var connectTimeout) &&
                connectTimeout > 0)
            {
                builder.Timeout = connectTimeout;
            }
            else if (query.TryGetValue("timeout", out var genericTimeoutValues) &&
                     int.TryParse(genericTimeoutValues.FirstOrDefault(), out var timeout) &&
                     timeout > 0)
            {
                builder.Timeout = timeout;
            }

            if (query.TryGetValue("command_timeout", out var commandTimeoutValues) &&
                int.TryParse(commandTimeoutValues.FirstOrDefault(), out var commandTimeout) &&
                commandTimeout >= 0)
            {
                builder.CommandTimeout = commandTimeout;
            }

            if (query.TryGetValue("pooling", out var poolingValues) &&
                bool.TryParse(poolingValues.FirstOrDefault(), out var pooling))
            {
                builder.Pooling = pooling;
            }

            if (query.TryGetValue("min_pool_size", out var minPoolValues) &&
                int.TryParse(minPoolValues.FirstOrDefault(), out var minPool) &&
                minPool >= 0)
            {
                builder.MinPoolSize = minPool;
            }

            if (query.TryGetValue("max_pool_size", out var maxPoolValues) &&
                int.TryParse(maxPoolValues.FirstOrDefault(), out var maxPool) &&
                maxPool > 0)
            {
                builder.MaxPoolSize = maxPool;
            }
        }

        builder.SslMode = parsedSslMode ?? (IsLocalHost(uri.Host) ? SslMode.Prefer : SslMode.Require);
        return builder.ConnectionString;
    }

    private static SslMode ParseSslMode(string rawSslMode)
    {
        return rawSslMode.ToLowerInvariant() switch
        {
            "disable" => SslMode.Disable,
            "allow" => SslMode.Allow,
            "prefer" => SslMode.Prefer,
            "require" => SslMode.Require,
            "verify-ca" or "verify_ca" => SslMode.VerifyCA,
            "verify-full" or "verify_full" => SslMode.VerifyFull,
            _ => throw new InvalidOperationException("Указан неподдерживаемый параметр sslmode в URL подключения PostgreSQL.")
        };
    }

    private static bool IsLocalHost(string host)
    {
        return string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(host, "127.0.0.1", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(host, "::1", StringComparison.OrdinalIgnoreCase);
    }
}
