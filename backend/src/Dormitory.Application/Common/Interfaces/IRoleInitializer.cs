namespace Dormitory.Application.Common.Interfaces;

/// <summary>
/// Идемпотентный инициализатор системных ролей ASP.NET Core Identity.
/// </summary>
public interface IRoleInitializer
{
    Task InitializeAsync(CancellationToken cancellationToken = default);
}
