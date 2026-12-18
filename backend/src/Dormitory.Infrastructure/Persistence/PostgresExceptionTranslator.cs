using Dormitory.Application.Common.Exceptions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Dormitory.Infrastructure.Persistence;

internal static class PostgresExceptionTranslator
{
    public static async Task<int> SaveChangesWithTranslationAsync(
        this DbContext dbContext,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pgEx)
        {
            throw Translate(pgEx);
        }
    }

    private static Exception Translate(PostgresException pgEx)
    {
        return pgEx.SqlState switch
        {
            PostgresErrorCodes.UniqueViolation => new ConflictException(
                "Объект с такими уникальными параметрами уже существует.",
                "UNIQUE_CONSTRAINT_VIOLATION"),
            PostgresErrorCodes.ForeignKeyViolation => new ConflictException(
                "Операция невозможна: существуют связанные записи.",
                "FOREIGN_KEY_VIOLATION"),
            PostgresErrorCodes.CheckViolation => new BusinessValidationException(
                "Переданные данные нарушают ограничения целостности базы данных.",
                "CHECK_CONSTRAINT_VIOLATION"),
            PostgresErrorCodes.RaiseException => new ConflictException(
                string.IsNullOrWhiteSpace(pgEx.MessageText)
                    ? "Нарушено правило целостности данных."
                    : pgEx.MessageText,
                "DATABASE_RULE_VIOLATION"),
            _ => pgEx
        };
    }
}
