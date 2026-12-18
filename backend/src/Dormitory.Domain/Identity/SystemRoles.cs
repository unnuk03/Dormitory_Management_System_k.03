namespace Dormitory.Domain.Identity;

/// <summary>
/// Утверждённые системные роли согласно спецификации PostgreSQL v2.7.
/// Отдельная роль для мастеров намеренно отсутствует.
/// </summary>
public static class SystemRoles
{
    public const string Admin = "Admin";
    public const string Commandant = "Commandant";
    public const string Student = "Student";

    public static readonly string[] All =
    [
        Admin,
        Commandant,
        Student
    ];

    public static readonly string[] Staff =
    [
        Admin,
        Commandant
    ];
}
