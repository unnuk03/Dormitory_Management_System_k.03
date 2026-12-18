using System.ComponentModel.DataAnnotations;
using System.Diagnostics;
using Dormitory.Application.Auth.Models;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IStudentProfileLookup _studentProfileLookup;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IStudentProfileLookup studentProfileLookup,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _studentProfileLookup = studentProfileLookup;
        _logger = logger;
    }

    /// <summary>
    /// Вход в систему через ASP.NET Core Identity (HttpOnly Cookie + CSRF).
    /// </summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthenticatedUserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<AuthenticatedUserResponse>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var normalizedEmail = request.Email.Trim();
        var user = await _userManager.FindByEmailAsync(normalizedEmail);

        if (user is null || !user.IsActive)
        {
            return CreateProblemResult(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Неверный email или пароль.",
                "INVALID_CREDENTIALS");
        }

        var checkResult = await _signInManager.CheckPasswordSignInAsync(
            user,
            request.Password,
            lockoutOnFailure: true);

        if (!checkResult.Succeeded)
        {
            _logger.LogWarning(
                "Неудачная попытка входа для пользователя {UserId}. LockedOut={IsLockedOut}.",
                user.Id,
                checkResult.IsLockedOut);

            return CreateProblemResult(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Неверный email или пароль.",
                "INVALID_CREDENTIALS");
        }

        var resolvedRole = await ResolveSingleValidRoleAsync(user);
        if (resolvedRole is null)
        {
            return CreateProblemResult(
                StatusCodes.Status403Forbidden,
                "Forbidden",
                "Учётная запись не имеет корректной системной роли.",
                "INVALID_ROLE_CONFIGURATION");
        }

        await _signInManager.SignInAsync(user, isPersistent: false);

        var studentId = await _studentProfileLookup.FindActiveStudentIdByUserIdAsync(user.Id, cancellationToken);

        return Ok(new AuthenticatedUserResponse(
            Id: user.Id,
            Email: user.Email ?? normalizedEmail,
            FullName: user.FullName,
            Role: resolvedRole,
            StudentId: studentId));
    }

    /// <summary>
    /// Завершение текущей сессии и удаление cookie авторизации.
    /// </summary>
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Logout()
    {
        await _signInManager.SignOutAsync();
        return NoContent();
    }

    /// <summary>
    /// Получение профиля текущего авторизованного пользователя.
    /// </summary>
    [HttpGet("me")]
    [ProducesResponseType(typeof(AuthenticatedUserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<AuthenticatedUserResponse>> Me(CancellationToken cancellationToken)
    {
        var user = await _userManager.GetUserAsync(User);
        if (user is null || !user.IsActive)
        {
            await _signInManager.SignOutAsync();
            return CreateProblemResult(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Требуется аутентификация.",
                "UNAUTHORIZED");
        }

        var resolvedRole = await ResolveSingleValidRoleAsync(user);
        if (resolvedRole is null)
        {
            await _signInManager.SignOutAsync();
            return CreateProblemResult(
                StatusCodes.Status403Forbidden,
                "Forbidden",
                "Учётная запись не имеет корректной системной роли.",
                "INVALID_ROLE_CONFIGURATION");
        }

        var studentId = await _studentProfileLookup.FindActiveStudentIdByUserIdAsync(user.Id, cancellationToken);

        return Ok(new AuthenticatedUserResponse(
            Id: user.Id,
            Email: user.Email ?? string.Empty,
            FullName: user.FullName,
            Role: resolvedRole,
            StudentId: studentId));
    }

    /// <summary>
    /// Получение привязанного профиля студента для текущего авторизованного пользователя.
    /// </summary>
    [HttpGet("student-profile")]
    [ProducesResponseType(typeof(StudentProfileResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<StudentProfileResponse>> StudentProfile(CancellationToken cancellationToken)
    {
        var user = await _userManager.GetUserAsync(User);
        if (user is null || !user.IsActive)
        {
            return CreateProblemResult(
                StatusCodes.Status401Unauthorized,
                "Unauthorized",
                "Требуется аутентификация.",
                "UNAUTHORIZED");
        }

        var profile = await _studentProfileLookup.FindActiveStudentProfileByUserIdAsync(user.Id, cancellationToken);
        if (profile is null)
        {
            return CreateProblemResult(
                StatusCodes.Status404NotFound,
                "Not Found",
                "Профиль студента не привязан к текущей учётной записи.",
                "STUDENT_PROFILE_NOT_LINKED");
        }

        return Ok(profile);
    }

    private async Task<string?> ResolveSingleValidRoleAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        if (roles.Count != 1)
        {
            _logger.LogWarning(
                "Нарушение инварианта единственной роли у пользователя {UserId}: найдено {RoleCount} ролей.",
                user.Id,
                roles.Count);
            return null;
        }

        var role = roles[0];
        if (!SystemRoles.All.Contains(role, StringComparer.Ordinal))
        {
            _logger.LogWarning(
                "Обнаружена недопустимая роль '{Role}' у пользователя {UserId}.",
                role,
                user.Id);
            return null;
        }

        return role;
    }

    private ObjectResult CreateProblemResult(
        int statusCode,
        string title,
        string detail,
        string errorCode)
    {
        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = HttpContext.Request.Path
        };
        problem.Extensions["traceId"] = Activity.Current?.Id ?? HttpContext.TraceIdentifier;
        problem.Extensions["errorCode"] = errorCode;

        return new ObjectResult(problem)
        {
            StatusCode = statusCode,
            ContentTypes = { "application/problem+json" }
        };
    }

    public sealed class LoginRequest
    {
        [Required(ErrorMessage = "Укажите email.")]
        [EmailAddress(ErrorMessage = "Укажите корректный адрес электронной почты.")]
        [StringLength(256, ErrorMessage = "Email не должен превышать 256 символов.")]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "Укажите пароль.")]
        [StringLength(256, ErrorMessage = "Пароль слишком длинный.")]
        public string Password { get; set; } = string.Empty;
    }
}
