using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Identity;

/// <summary>
/// Безопасная однократная инициализация первоначального администратора в любом окружении
/// строго при явном включении BootstrapAdmin:Enabled=true и только если администратор ещё не создан.
/// Пароли не логируются, существующие пользователи не перезаписываются.
/// </summary>
public sealed class InitialAdminBootstrapper : IInitialAdminBootstrapper
{
    private const string DefaultAdminFullName = "Системный администратор";

    private readonly IConfiguration _configuration;
    private readonly IRoleInitializer _roleInitializer;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ILogger<InitialAdminBootstrapper> _logger;

    public InitialAdminBootstrapper(
        IConfiguration configuration,
        IRoleInitializer roleInitializer,
        UserManager<ApplicationUser> userManager,
        ILogger<InitialAdminBootstrapper> logger)
    {
        _configuration = configuration;
        _roleInitializer = roleInitializer;
        _userManager = userManager;
        _logger = logger;
    }

    public async Task<BootstrapAdminResult> BootstrapAsync(CancellationToken cancellationToken = default)
    {
        if (!_configuration.GetValue<bool>("BootstrapAdmin:Enabled"))
        {
            return new BootstrapAdminResult(
                Executed: false,
                Created: false,
                Message: "Первоначальная инициализация администратора отключена (BootstrapAdmin:Enabled=false).");
        }

        await _roleInitializer.InitializeAsync(cancellationToken);

        var existingAdmins = await _userManager.GetUsersInRoleAsync(SystemRoles.Admin);
        if (existingAdmins.Count > 0)
        {
            const string message =
                "Учётная запись администратора уже существует; инициализация пропущена. Отключите BootstrapAdmin:Enabled=false и удалите BootstrapAdmin__Password.";
            _logger.LogInformation(
                "InitialAdminBootstrapper: найдено {AdminCount} администратор(ов), создание пропущено. Рекомендуется отключить BootstrapAdmin:Enabled=false.",
                existingAdmins.Count);
            return new BootstrapAdminResult(Executed: true, Created: false, Message: message);
        }

        var email = _configuration["BootstrapAdmin:Email"]?.Trim();
        var password = _configuration["BootstrapAdmin:Password"];
        var fullName = _configuration["BootstrapAdmin:FullName"]?.Trim();
        var userName = _configuration["BootstrapAdmin:UserName"]?.Trim();

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "Параметры BootstrapAdmin:Email и BootstrapAdmin:Password обязательны при BootstrapAdmin:Enabled=true.");
        }

        if (password.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Недопустимо использовать шаблонное значение пароля для BootstrapAdmin:Password.");
        }

        var effectiveUserName = string.IsNullOrWhiteSpace(userName) ? email : userName;

        var existingByEmail = await _userManager.FindByEmailAsync(email);
        var existingByUserName = await _userManager.FindByNameAsync(effectiveUserName);
        if (existingByEmail is not null || existingByUserName is not null)
        {
            const string message =
                "Пользователь с указанным email или логином уже существует; учётная запись и пароль не перезаписаны.";
            _logger.LogWarning(
                "InitialAdminBootstrapper: учётная запись с таким email/логином уже существует, перезапись запрещена.");
            return new BootstrapAdminResult(Executed: true, Created: false, Message: message);
        }

        var newAdmin = new ApplicationUser
        {
            UserName = effectiveUserName,
            Email = email,
            EmailConfirmed = true,
            FullName = string.IsNullOrWhiteSpace(fullName) ? DefaultAdminFullName : fullName,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var createResult = await _userManager.CreateAsync(newAdmin, password);
        if (!createResult.Succeeded)
        {
            var errorCodes = string.Join(", ", createResult.Errors.Select(e => e.Code));
            _logger.LogError(
                "InitialAdminBootstrapper: ошибка создания администратора (коды: {ErrorCodes}).",
                errorCodes);
            throw new InvalidOperationException(
                $"Не удалось создать первоначального администратора ({errorCodes}). Проверьте требования к сложности пароля и уникальности данных.");
        }

        var roleResult = await _userManager.AddToRoleAsync(newAdmin, SystemRoles.Admin);
        if (!roleResult.Succeeded)
        {
            await _userManager.DeleteAsync(newAdmin);
            var errorCodes = string.Join(", ", roleResult.Errors.Select(e => e.Code));
            _logger.LogError(
                "InitialAdminBootstrapper: ошибка назначения роли Admin (коды: {ErrorCodes}).",
                errorCodes);
            throw new InvalidOperationException(
                $"Не удалось назначить роль Admin первоначальному администратору ({errorCodes}).");
        }

        _logger.LogInformation(
            "InitialAdminBootstrapper: первоначальный администратор {UserId} с ролью {Role} успешно создан. Отключите BootstrapAdmin:Enabled=false и удалите BootstrapAdmin__Password из переменных окружения.",
            newAdmin.Id,
            SystemRoles.Admin);

        return new BootstrapAdminResult(
            Executed: true,
            Created: true,
            Message: "Первоначальный администратор успешно создан. Отключите BootstrapAdmin:Enabled=false.");
    }
}
