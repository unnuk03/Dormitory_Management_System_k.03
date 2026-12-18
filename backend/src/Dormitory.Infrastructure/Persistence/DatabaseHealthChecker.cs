using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Common.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Persistence;

public sealed class DatabaseHealthChecker : IDatabaseHealthChecker
{
    private readonly DormitoryDbContext _dbContext;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DatabaseHealthChecker> _logger;

    public DatabaseHealthChecker(
        DormitoryDbContext dbContext,
        IConfiguration configuration,
        ILogger<DatabaseHealthChecker> logger)
    {
        _dbContext = dbContext;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<DatabaseHealthResponse> CheckAsync(CancellationToken cancellationToken = default)
    {
        var checkedAt = DateTimeOffset.UtcNow;
        var connectionString = _configuration.GetConnectionString("DefaultConnection");

        if (string.IsNullOrWhiteSpace(connectionString) ||
            connectionString.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase))
        {
            return new DatabaseHealthResponse(
                Status: "Unhealthy",
                Database: "PostgreSQL",
                Reachable: false,
                ErrorCode: "DATABASE_NOT_CONFIGURED",
                Message: "PostgreSQL connection string is not configured.",
                CheckedAtUtc: checkedAt);
        }

        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(3));

            var canConnect = await _dbContext.Database.CanConnectAsync(timeoutCts.Token);

            return canConnect
                ? new DatabaseHealthResponse(
                    Status: "Healthy",
                    Database: "PostgreSQL",
                    Reachable: true,
                    ErrorCode: null,
                    Message: "PostgreSQL connection succeeded.",
                    CheckedAtUtc: checkedAt)
                : new DatabaseHealthResponse(
                    Status: "Unhealthy",
                    Database: "PostgreSQL",
                    Reachable: false,
                    ErrorCode: "DATABASE_UNAVAILABLE",
                    Message: "PostgreSQL database is currently unavailable.",
                    CheckedAtUtc: checkedAt);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            _logger.LogWarning("PostgreSQL health check failed: {ExceptionType}", ex.GetType().Name);

            return new DatabaseHealthResponse(
                Status: "Unhealthy",
                Database: "PostgreSQL",
                Reachable: false,
                ErrorCode: "DATABASE_UNAVAILABLE",
                Message: "PostgreSQL database is currently unavailable.",
                CheckedAtUtc: checkedAt);
        }
    }
}
