using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Invitations;

namespace Dormitory.Domain.Students;

/// <summary>
/// Профиль студента (таблица students, редакция 2.7).
/// Текущее проживание определяется исключительно через AccommodationHistory.
/// </summary>
public class Student
{
    private readonly List<AccommodationHistory> _accommodationHistory = [];
    private readonly List<StudentAccountInvitation> _accountInvitations = [];

    protected Student()
    {
    }

    public Student(
        string fullName,
        int facultyId,
        short course,
        string passportData,
        string passportHash,
        string phone,
        string status,
        string gender,
        DateTimeOffset createdAt,
        Guid? userId = null,
        string? avatarUrl = null,
        bool isArchived = false,
        DateTimeOffset? updatedAt = null)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(facultyId);

        Initialize(
            fullName: fullName,
            facultyId: facultyId,
            course: course,
            passportData: passportData,
            passportHash: passportHash,
            phone: phone,
            status: status,
            gender: gender,
            createdAt: createdAt,
            userId: userId,
            avatarUrl: avatarUrl,
            isArchived: isArchived,
            updatedAt: updatedAt);
    }

    public Student(
        string fullName,
        Faculty faculty,
        short course,
        string passportData,
        string passportHash,
        string phone,
        string status,
        string gender,
        DateTimeOffset createdAt,
        Guid? userId = null,
        string? avatarUrl = null,
        bool isArchived = false,
        DateTimeOffset? updatedAt = null)
    {
        ArgumentNullException.ThrowIfNull(faculty);

        Faculty = faculty;
        Initialize(
            fullName: fullName,
            facultyId: faculty.Id,
            course: course,
            passportData: passportData,
            passportHash: passportHash,
            phone: phone,
            status: status,
            gender: gender,
            createdAt: createdAt,
            userId: userId,
            avatarUrl: avatarUrl,
            isArchived: isArchived,
            updatedAt: updatedAt);
    }

    public int Id { get; private set; }

    public Guid? UserId { get; private set; }

    public string FullName { get; private set; } = string.Empty;

    public int FacultyId { get; private set; }

    public short Course { get; private set; }

    /// <summary>
    /// Зашифрованное значение паспортных данных (в открытом виде не логируется).
    /// </summary>
    public string PassportData { get; private set; } = string.Empty;

    public string PassportHash { get; private set; } = string.Empty;

    public string Phone { get; private set; } = string.Empty;

    public string Status { get; private set; } = string.Empty;

    public string Gender { get; private set; } = string.Empty;

    public string? AvatarUrl { get; private set; }

    public bool IsArchived { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public Faculty? Faculty { get; private set; }

    public IReadOnlyCollection<AccommodationHistory> AccommodationHistory => _accommodationHistory.AsReadOnly();

    public IReadOnlyCollection<StudentAccountInvitation> AccountInvitations => _accountInvitations.AsReadOnly();

    public void LinkUserAccount(Guid userId, DateTimeOffset updatedAt)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор пользователя не может быть пустым.", nameof(userId));
        }

        if (UserId.HasValue)
        {
            throw new InvalidOperationException("К профилю студента уже привязана учётная запись.");
        }

        UserId = userId;
        UpdatedAt = updatedAt;
    }

    public void UpdateProfile(
        string fullName,
        int facultyId,
        short course,
        string phone,
        string status,
        string gender,
        string? avatarUrl,
        DateTimeOffset updatedAt)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(facultyId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(course);

        FullName = RequireText(fullName, nameof(fullName));
        FacultyId = facultyId;
        Course = course;
        Phone = RequireText(phone, nameof(phone));
        Status = RequireText(status, nameof(status));
        Gender = RequireText(gender, nameof(gender));
        AvatarUrl = NormalizeOptionalText(avatarUrl);
        UpdatedAt = updatedAt;
    }

    public void UpdateEncryptedPassport(string passportData, string passportHash, DateTimeOffset updatedAt)
    {
        PassportData = RequireText(passportData, nameof(passportData));
        PassportHash = RequireText(passportHash, nameof(passportHash));
        UpdatedAt = updatedAt;
    }

    public void Archive(DateTimeOffset updatedAt)
    {
        IsArchived = true;
        UpdatedAt = updatedAt;
    }

    public void Restore(DateTimeOffset updatedAt)
    {
        IsArchived = false;
        UpdatedAt = updatedAt;
    }

    private void Initialize(
        string fullName,
        int facultyId,
        short course,
        string passportData,
        string passportHash,
        string phone,
        string status,
        string gender,
        DateTimeOffset createdAt,
        Guid? userId,
        string? avatarUrl,
        bool isArchived,
        DateTimeOffset? updatedAt)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(course);

        if (userId.HasValue && userId.Value == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор пользователя не может быть пустым.", nameof(userId));
        }

        var resolvedUpdatedAt = updatedAt ?? createdAt;
        if (resolvedUpdatedAt < createdAt)
        {
            throw new ArgumentOutOfRangeException(
                nameof(updatedAt),
                "Дата обновления не может быть раньше даты создания.");
        }

        FullName = RequireText(fullName, nameof(fullName));
        FacultyId = facultyId;
        Course = course;
        PassportData = RequireText(passportData, nameof(passportData));
        PassportHash = RequireText(passportHash, nameof(passportHash));
        Phone = RequireText(phone, nameof(phone));
        Status = RequireText(status, nameof(status));
        Gender = RequireText(gender, nameof(gender));
        UserId = userId;
        AvatarUrl = NormalizeOptionalText(avatarUrl);
        IsArchived = isArchived;
        CreatedAt = createdAt;
        UpdatedAt = resolvedUpdatedAt;
    }

    private static string RequireText(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Значение не может быть пустым.", paramName);
        }

        return value.Trim();
    }

    private static string? NormalizeOptionalText(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
