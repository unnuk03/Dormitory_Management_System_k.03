using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Identity;

/// <summary>
/// Безопасная идемпотентная инициализация системных ролей из SystemRoles.All через RoleManager.
/// Учётные записи пользователей и роль Master не создаются.
/// </summary>
public sealed class SystemRoleInitializer : IRoleInitializer
{
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ILogger<SystemRoleInitializer> _logger;

    public SystemRoleInitializer(
        RoleManager<ApplicationRole> roleManager,
        ILogger<SystemRoleInitializer> logger)
    {
        _roleManager = roleManager;
        _logger = logger;
    }

    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        foreach (var roleName in SystemRoles.All)
        {
            cancellationToken.ThrowIfCancellationRequested();

            if (await _roleManager.RoleExistsAsync(roleName))
            {
                continue;
            }

            var result = await _roleManager.CreateAsync(new ApplicationRole(roleName));
            if (!result.Succeeded)
            {
                var errors = string.Join("; ", result.Errors.Select(e => $"{e.Code}: {e.Description}"));
                _logger.LogError("Не удалось создать системную роль {RoleName}: {Errors}", roleName, errors);
                throw new InvalidOperationException($"Не удалось создать системную роль '{roleName}': {errors}");
            }

            _logger.LogInformation("Создана системная роль {RoleName}.", roleName);
        }
    }
}
