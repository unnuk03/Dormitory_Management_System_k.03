using Dormitory.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Persistence;

/// <summary>
/// Безопасное применение EF Core миграций исключительно через Database.MigrateAsync().
/// Автоматическое удаление или пересоздание БД (EnsureDeleted / EnsureCreated) запрещено.
/// </summary>
public sealed class DatabaseMigrationRunner : IDatabaseMigrationRunner
{
    private readonly DormitoryDbContext _dbContext;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DatabaseMigrationRunner> _logger;

    public DatabaseMigrationRunner(
        DormitoryDbContext dbContext,
        IConfiguration configuration,
        ILogger<DatabaseMigrationRunner> logger)
    {
        _dbContext = dbContext;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task MigrateAsync(CancellationToken cancellationToken = default)
    {
        var rawConnectionString = _configuration.GetConnectionString("DefaultConnection");
        if (!PostgresConnectionStringResolver.IsConfigured(rawConnectionString))
        {
            throw new InvalidOperationException(
                "Не удалось применить миграции EF Core: строка подключения PostgreSQL не настроена.");
        }

        try
        {
            _logger.LogInformation("Применение ожидающих миграций EF Core к PostgreSQL...");
            await _dbContext.Database.MigrateAsync(cancellationToken);
            _logger.LogInformation("Миграции EF Core успешно применены.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(
                "Ошибка при применении миграций EF Core ({ExceptionType}). Проверьте доступность PostgreSQL и параметры подключения.",
                ex.GetType().Name);

            throw new InvalidOperationException(
                $"Не удалось применить миграции базы данных PostgreSQL ({ex.GetType().Name}).");
        }
    }
}
