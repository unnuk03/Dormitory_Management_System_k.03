using Dormitory.Application.Common.Models;

namespace Dormitory.Application.Common.Interfaces;

public interface IDatabaseHealthChecker
{
    Task<DatabaseHealthResponse> CheckAsync(CancellationToken cancellationToken = default);
}

public interface IDatabaseMigrationRunner
{
    Task MigrateAsync(CancellationToken cancellationToken = default);
}
