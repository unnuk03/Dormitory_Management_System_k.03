using Dormitory.Application.Common.Exceptions;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Users.Interfaces;
using Dormitory.Application.Users.Models;
using Dormitory.Domain.Identity;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Identity;

public sealed class UserManagementService : IUserManagementService
{
    private readonly DormitoryDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IRoleInitializer _roleInitializer;
    private readonly ILogger<UserManagementService> _logger;

    public UserManagementService(
        DormitoryDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        IRoleInitializer roleInitializer,
        ILogger<UserManagementService> logger)
    {
        _dbContext = dbContext;
        _userManager = userManager;
        _roleInitializer = roleInitializer;
        _logger = logger;
    }

    public async Task<IReadOnlyList<UserResponse>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var users = await _dbContext.Users
            .AsNoTracking()
            .OrderBy(u => u.CreatedAt)
            .ThenBy(u => u.FullName)
            .ToListAsync(cancellationToken);

        var roleRows = await (
            from ur in _dbContext.UserRoles.AsNoTracking()
            join r in _dbContext.Roles.AsNoTracking() on ur.RoleId equals r.Id
            select new { ur.UserId, RoleName = r.Name ?? string.Empty })
            .ToListAsync(cancellationToken);

        var rolesByUserId = roleRows
            .GroupBy(x => x.UserId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.RoleName).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)) ?? string.Empty);

        var studentLinks = await _dbContext.Students
            .AsNoTracking()
            .Where(s => s.UserId != null && !s.IsArchived)
            .Select(s => new StudentLinkInfo(s.UserId!.Value, s.Id, s.FullName))
            .ToListAsync(cancellationToken);

        var studentsByUserId = studentLinks
            .GroupBy(s => s.UserId)
            .ToDictionary(g => g.Key, g => g.First());

        return users
            .Select(user =>
            {
                var role = rolesByUserId.GetValueOrDefault(user.Id, string.Empty);
                studentsByUserId.TryGetValue(user.Id, out var studentLink);
                return ToResponse(user, role, studentLink);
            })
            .ToList();
    }

    public async Task<IReadOnlyList<AvailableStudentOptionResponse>> GetAvailableStudentsAsync(
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.Students
            .AsNoTracking()
            .Where(s => !s.IsArchived && s.UserId == null)
            .OrderBy(s => s.FullName)
            .Select(s => new AvailableStudentOptionResponse(
                s.Id,
                s.FullName,
                s.Course,
                s.Status))
            .ToListAsync(cancellationToken);
    }

    public async Task<CreateUserResponse> CreateAsync(
        CreateUserRequest request,
        Guid? actorUserId,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var fullName = request.FullName.Trim();
        var userName = request.UserName.Trim();
        var email = request.Email.Trim();
        var canonicalRole = ResolveCanonicalRole(request.Role);

        if (string.IsNullOrWhiteSpace(fullName) || fullName.Length < 2 || fullName.Length > 200)
        {
            throw new BusinessValidationException("ФИО должно содержать от 2 до 200 символов.", "INVALID_FULL_NAME");
        }

        if (string.IsNullOrWhiteSpace(userName) || userName.Length < 2 || userName.Length > 100)
        {
            throw new BusinessValidationException("Логин должен содержать от 2 до 100 символов.", "INVALID_USERNAME");
        }

        if (string.IsNullOrWhiteSpace(email) || email.Length > 256 || !email.Contains('@', StringComparison.Ordinal))
        {
            throw new BusinessValidationException("Укажите корректный email пользователя (не более 256 символов).", "INVALID_EMAIL");
        }

        if (string.IsNullOrEmpty(request.Password))
        {
            throw new BusinessValidationException("Укажите пароль пользователя.", "INVALID_PASSWORD");
        }

        if (canonicalRole is null)
        {
            throw new BusinessValidationException(
                "Недопустимая роль. Разрешены только: Admin, Commandant, Student.",
                "INVALID_ROLE");
        }

        if (request.StudentId.HasValue)
        {
            if (request.StudentId.Value <= 0)
            {
                throw new BusinessValidationException(
                    "Идентификатор профиля студента должен быть положительным числом.",
                    "INVALID_STUDENT_ID");
            }

            if (!string.Equals(canonicalRole, SystemRoles.Student, StringComparison.Ordinal))
            {
                throw new BusinessValidationException(
                    "Привязка к записи студента допустима только для роли Student.",
                    "STUDENT_LINK_ROLE_MISMATCH");
            }
        }

        if (await _userManager.FindByEmailAsync(email) is not null)
        {
            throw new ConflictException(
                $"Пользователь с email «{email}» уже зарегистрирован.",
                "EMAIL_CONFLICT");
        }

        if (await _userManager.FindByNameAsync(userName) is not null)
        {
            throw new ConflictException(
                $"Пользователь с логином «{userName}» уже существует.",
                "USERNAME_CONFLICT");
        }

        Student? studentToLink = null;
        if (request.StudentId.HasValue)
        {
            studentToLink = await _dbContext.Students
                .FirstOrDefaultAsync(s => s.Id == request.StudentId.Value && !s.IsArchived, cancellationToken);

            if (studentToLink is null)
            {
                throw new EntityNotFoundException(
                    $"Активная запись студента с ID={request.StudentId.Value} не найдена в PostgreSQL.",
                    "STUDENT_NOT_FOUND");
            }

            if (studentToLink.UserId.HasValue)
            {
                throw new ConflictException(
                    $"Профиль студента «{studentToLink.FullName}» уже привязан к другой учётной записи.",
                    "STUDENT_ALREADY_LINKED");
            }
        }

        await _roleInitializer.InitializeAsync(cancellationToken);

        var newUser = new ApplicationUser
        {
            UserName = userName,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            PhoneNumber = NormalizeOptional(request.Phone),
            Office = NormalizeOptional(request.Office),
            OfficeHours = NormalizeOptional(request.OfficeHours),
            StatusNotice = NormalizeOptional(request.StatusNotice),
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var userCreated = false;
        try
        {
            var createResult = await _userManager.CreateAsync(newUser, request.Password);
            if (!createResult.Succeeded)
            {
                throw MapIdentityErrors(createResult.Errors, "USER_CREATE_FAILED");
            }

            userCreated = true;

            var roleResult = await _userManager.AddToRoleAsync(newUser, canonicalRole);
            if (!roleResult.Succeeded)
            {
                throw MapIdentityErrors(roleResult.Errors, "ROLE_ASSIGNMENT_FAILED");
            }

            if (studentToLink is not null)
            {
                studentToLink.LinkUserAccount(newUser.Id, DateTimeOffset.UtcNow);
                await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);
            }

            if (transaction is not null)
            {
                await transaction.CommitAsync(cancellationToken);
            }
        }
        catch
        {
            if (transaction is not null)
            {
                await transaction.RollbackAsync(CancellationToken.None);
            }
            else if (userCreated)
            {
                await SafeDeleteUserAsync(newUser);
            }

            throw;
        }

        string? warning = null;
        if (string.Equals(canonicalRole, SystemRoles.Student, StringComparison.Ordinal) && studentToLink is null)
        {
            var hasUnlinkedStudents = await _dbContext.Students
                .AsNoTracking()
                .AnyAsync(s => !s.IsArchived && s.UserId == null, cancellationToken);

            warning = hasUnlinkedStudents
                ? "Учётная запись студента создана без привязки к профилю (studentId = null). Вы можете выполнить привязку после переноса модуля студентов."
                : "Учётная запись студента создана без привязки к профилю (studentId = null), так как в базе PostgreSQL пока нет подходящих записей студентов. Фиктивная привязка не создавалась.";
        }

        _logger.LogInformation(
            "Администратор {ActorUserId} создал учётную запись {CreatedUserId} с ролью {Role} (StudentId={StudentId}).",
            actorUserId,
            newUser.Id,
            canonicalRole,
            studentToLink?.Id);

        var studentLinkInfo = studentToLink is null
            ? null
            : new StudentLinkInfo(newUser.Id, studentToLink.Id, studentToLink.FullName);

        return new CreateUserResponse(
            User: ToResponse(newUser, canonicalRole, studentLinkInfo),
            Warning: warning);
    }

    public async Task<UserResponse> UpdateRoleAsync(
        Guid targetUserId,
        UpdateUserRoleRequest request,
        Guid actorUserId,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var canonicalRole = ResolveCanonicalRole(request.Role);
        if (canonicalRole is null)
        {
            throw new BusinessValidationException(
                "Недопустимая роль. Разрешены только: Admin, Commandant, Student.",
                "INVALID_ROLE");
        }

        var targetUser = await _userManager.FindByIdAsync(targetUserId.ToString());
        if (targetUser is null)
        {
            throw new EntityNotFoundException(
                $"Пользователь с ID={targetUserId} не найден.",
                "USER_NOT_FOUND");
        }

        if (targetUser.Id == actorUserId && !string.Equals(canonicalRole, SystemRoles.Admin, StringComparison.Ordinal))
        {
            throw new BusinessValidationException(
                "Нельзя снять роль Администратора у собственной учётной записи.",
                "CANNOT_DEMOTE_SELF");
        }

        var currentRoles = (await _userManager.GetRolesAsync(targetUser)).ToList();
        if (currentRoles.Count == 1 && string.Equals(currentRoles[0], canonicalRole, StringComparison.Ordinal))
        {
            return await BuildSingleUserResponseAsync(targetUser, canonicalRole, cancellationToken);
        }

        await _roleInitializer.InitializeAsync(cancellationToken);

        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var rolesRemoved = false;
        try
        {
            if (currentRoles.Count > 0)
            {
                var removeResult = await _userManager.RemoveFromRolesAsync(targetUser, currentRoles);
                if (!removeResult.Succeeded)
                {
                    throw MapIdentityErrors(removeResult.Errors, "ROLE_UPDATE_FAILED");
                }

                rolesRemoved = true;
            }

            var addResult = await _userManager.AddToRoleAsync(targetUser, canonicalRole);
            if (!addResult.Succeeded)
            {
                throw MapIdentityErrors(addResult.Errors, "ROLE_UPDATE_FAILED");
            }

            var stampResult = await _userManager.UpdateSecurityStampAsync(targetUser);
            if (!stampResult.Succeeded)
            {
                throw MapIdentityErrors(stampResult.Errors, "ROLE_UPDATE_FAILED");
            }

            if (transaction is not null)
            {
                await transaction.CommitAsync(cancellationToken);
            }
        }
        catch
        {
            if (transaction is not null)
            {
                await transaction.RollbackAsync(CancellationToken.None);
            }
            else if (rolesRemoved && currentRoles.Count > 0)
            {
                await _userManager.AddToRolesAsync(targetUser, currentRoles);
            }

            throw;
        }

        _logger.LogInformation(
            "Администратор {ActorUserId} изменил роль пользователя {TargetUserId} на {NewRole}.",
            actorUserId,
            targetUser.Id,
            canonicalRole);

        return await BuildSingleUserResponseAsync(targetUser, canonicalRole, cancellationToken);
    }

    private async Task<UserResponse> BuildSingleUserResponseAsync(
        ApplicationUser user,
        string role,
        CancellationToken cancellationToken)
    {
        var studentLink = await _dbContext.Students
            .AsNoTracking()
            .Where(s => s.UserId == user.Id && !s.IsArchived)
            .Select(s => new StudentLinkInfo(user.Id, s.Id, s.FullName))
            .FirstOrDefaultAsync(cancellationToken);

        return ToResponse(user, role, studentLink);
    }

    private async Task SafeDeleteUserAsync(ApplicationUser user)
    {
        try
        {
            await _userManager.DeleteAsync(user);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "Не удалось выполнить компенсирующее удаление пользователя {UserId} после сбоя создания.",
                user.Id);
        }
    }

    private static string? ResolveCanonicalRole(string? rawRole)
    {
        if (string.IsNullOrWhiteSpace(rawRole))
        {
            return null;
        }

        var trimmed = rawRole.Trim();
        return SystemRoles.All.FirstOrDefault(r => string.Equals(r, trimmed, StringComparison.OrdinalIgnoreCase));
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static Exception MapIdentityErrors(
        IEnumerable<IdentityError> errors,
        string defaultErrorCode)
    {
        var errorList = errors.ToList();

        if (errorList.Any(e => string.Equals(e.Code, "DuplicateEmail", StringComparison.OrdinalIgnoreCase)))
        {
            return new ConflictException("Пользователь с таким email уже существует.", "EMAIL_CONFLICT");
        }

        if (errorList.Any(e => string.Equals(e.Code, "DuplicateUserName", StringComparison.OrdinalIgnoreCase)))
        {
            return new ConflictException("Пользователь с таким логином уже существует.", "USERNAME_CONFLICT");
        }

        var messages = errorList
            .Select(TranslateIdentityError)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        var combinedMessage = messages.Count > 0
            ? string.Join(" ", messages)
            : "Переданные данные не соответствуют требованиям учётной записи.";

        return new BusinessValidationException(combinedMessage, defaultErrorCode);
    }

    private static string TranslateIdentityError(IdentityError error)
    {
        return error.Code switch
        {
            "PasswordTooShort" => "Пароль должен содержать не менее 8 символов.",
            "PasswordRequiresDigit" => "Пароль должен содержать хотя бы одну цифру (0–9).",
            "PasswordRequiresUpper" => "Пароль должен содержать хотя бы одну заглавную латинскую букву (A–Z).",
            "PasswordRequiresLower" => "Пароль должен содержать хотя бы одну строчную латинскую букву (a–z).",
            "PasswordRequiresNonAlphanumeric" => "Пароль должен содержать хотя бы один специальный символ.",
            "InvalidUserName" => "Логин может содержать только латинские буквы, цифры и символы -._@+.",
            "InvalidEmail" => "Укажите корректный адрес электронной почты.",
            _ => string.IsNullOrWhiteSpace(error.Description)
                ? "Ошибка проверки параметров учётной записи."
                : error.Description
        };
    }

    private static UserResponse ToResponse(
        ApplicationUser user,
        string role,
        StudentLinkInfo? studentLink)
    {
        return new UserResponse(
            Id: user.Id,
            UserName: user.UserName ?? string.Empty,
            Email: user.Email ?? string.Empty,
            FullName: user.FullName,
            Role: role,
            Phone: user.PhoneNumber,
            Office: user.Office,
            OfficeHours: user.OfficeHours,
            StatusNotice: user.StatusNotice,
            StudentId: studentLink?.StudentId,
            StudentFullName: studentLink?.StudentFullName,
            IsActive: user.IsActive,
            CreatedAt: user.CreatedAt);
    }

    private sealed record StudentLinkInfo(Guid UserId, int StudentId, string StudentFullName);
}
