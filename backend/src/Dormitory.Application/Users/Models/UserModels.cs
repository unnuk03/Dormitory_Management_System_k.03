using System.ComponentModel.DataAnnotations;

namespace Dormitory.Application.Users.Models;

public sealed record UserResponse(
    Guid Id,
    string UserName,
    string Email,
    string FullName,
    string Role,
    string? Phone,
    string? Office,
    string? OfficeHours,
    string? StatusNotice,
    int? StudentId,
    string? StudentFullName,
    bool IsActive,
    DateTimeOffset CreatedAt);

public sealed record AvailableStudentOptionResponse(
    int Id,
    string FullName,
    short Course,
    string Status);

public sealed class CreateUserRequest
{
    [Required(ErrorMessage = "Укажите ФИО пользователя.")]
    [StringLength(200, MinimumLength = 2, ErrorMessage = "ФИО должно содержать от 2 до 200 символов.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите логин пользователя.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Логин должен содержать от 2 до 100 символов.")]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите email пользователя.")]
    [EmailAddress(ErrorMessage = "Укажите корректный адрес электронной почты.")]
    [StringLength(256, ErrorMessage = "Email не должен превышать 256 символов.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите пароль пользователя.")]
    [StringLength(256, MinimumLength = 8, ErrorMessage = "Пароль должен содержать от 8 до 256 символов.")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите роль пользователя.")]
    [StringLength(32, ErrorMessage = "Некорректная длина роли.")]
    public string Role { get; set; } = string.Empty;

    [StringLength(50, ErrorMessage = "Телефон не должен превышать 50 символов.")]
    public string? Phone { get; set; }

    [StringLength(200, ErrorMessage = "Поле кабинета не должно превышать 200 символов.")]
    public string? Office { get; set; }

    [StringLength(150, ErrorMessage = "График приёма не должен превышать 150 символов.")]
    public string? OfficeHours { get; set; }

    [StringLength(150, ErrorMessage = "Статусное примечание не должно превышать 150 символов.")]
    public string? StatusNotice { get; set; }

    public int? StudentId { get; set; }
}

public sealed record CreateUserResponse(
    UserResponse User,
    string? Warning);

public sealed class UpdateUserRoleRequest
{
    [Required(ErrorMessage = "Укажите новую роль пользователя.")]
    [StringLength(32, ErrorMessage = "Некорректная длина роли.")]
    public string Role { get; set; } = string.Empty;
}
