using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Identity;

/// <summary>
/// Безопасная инициализация первоначального администратора исключительно в Development
/// на основании User Secrets или переменных окружения (BootstrapAdmin:Email / BootstrapAdmin:Password).
/// </summary>
public sealed class DevelopmentAdminBootstrapper : IDevelopmentAdminBootstrapper
{
    private const string DefaultAdminFullName = "Администратор общежития";

    private readonly IHostEnvironment _environment;
    private readonly IConfiguration _configuration;
    private readonly IRoleInitializer _roleInitializer;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ILogger<DevelopmentAdminBootstrapper> _logger;

    public DevelopmentAdminBootstrapper(
        IHostEnvironment environment,
        IConfiguration configuration,
        IRoleInitializer roleInitializer,
        UserManager<ApplicationUser> userManager,
        ILogger<DevelopmentAdminBootstrapper> logger)
    {
        _environment = environment;
        _configuration = configuration;
        _roleInitializer = roleInitializer;
        _userManager = userManager;
        _logger = logger;
    }

    public async Task<BootstrapAdminResult> BootstrapAsync(
        bool requireConfiguredCredentials = false,
        CancellationToken cancellationToken = default)
    {
        if (!_environment.IsDevelopment())
        {
            const string message = "Инициализация тестового администратора запрещена вне среды Development.";
            _logger.LogWarning(message);
            return new BootstrapAdminResult(Executed: false, Created: false, Message: message);
        }

        var email = _configuration["BootstrapAdmin:Email"]?.Trim();
        var password = _configuration["BootstrapAdmin:Password"];
        var fullName = _configuration["BootstrapAdmin:FullName"]?.Trim();

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            const string message =
                "Параметры BootstrapAdmin:Email и BootstrapAdmin:Password не заданы в User Secrets или переменных окружения.";
            if (requireConfiguredCredentials)
            {
                throw new InvalidOperationException(message);
            }

            return new BootstrapAdminResult(Executed: false, Created: false, Message: message);
        }

        if (password.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase))
        {
            const string message =
                "Недопустимо использовать шаблонное значение пароля для BootstrapAdmin:Password.";
            if (requireConfiguredCredentials)
            {
                throw new InvalidOperationException(message);
            }

            _logger.LogWarning(message);
            return new BootstrapAdminResult(Executed: false, Created: false, Message: message);
        }

        await _roleInitializer.InitializeAsync(cancellationToken);

        var existingUser = await _userManager.FindByEmailAsync(email);
        if (existingUser is not null)
        {
            const string message =
                "Учётная запись администратора с указанным email уже существует; пароль и профиль не перезаписаны.";
            _logger.LogInformation("BootstrapAdmin: пользователь {UserId} уже существует, пароль сохранён без изменений.", existingUser.Id);
            return new BootstrapAdminResult(Executed: true, Created: false, Message: message);
        }

        var newAdmin = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = string.IsNullOrWhiteSpace(fullName) ? DefaultAdminFullName : fullName,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var createResult = await _userManager.CreateAsync(newAdmin, password);
        if (!createResult.Succeeded)
        {
            var errors = string.Join("; ", createResult.Errors.Select(e => $"{e.Code}: {e.Description}"));
            throw new InvalidOperationException($"Не удалось создать первоначального администратора: {errors}");
        }

        var roleResult = await _userManager.AddToRoleAsync(newAdmin, SystemRoles.Admin);
        if (!roleResult.Succeeded)
        {
            await _userManager.DeleteAsync(newAdmin);
            var errors = string.Join("; ", roleResult.Errors.Select(e => $"{e.Code}: {e.Description}"));
            throw new InvalidOperationException($"Не удалось назначить роль Admin администратору: {errors}");
        }

        _logger.LogInformation("BootstrapAdmin: создана учётная запись администратора {UserId} с ролью {Role}.", newAdmin.Id, SystemRoles.Admin);
        return new BootstrapAdminResult(
            Executed: true,
            Created: true,
            Message: "Первоначальная учётная запись администратора успешно создана.");
    }
}
