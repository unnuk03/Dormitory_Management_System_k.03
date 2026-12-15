using Dormitory.Domain.Students;

namespace Dormitory.Domain.Invitations;

/// <summary>
/// Одноразовое приглашение для активации учётной записи студента (таблица student_account_invitations, редакция 2.7).
/// Хранит только хэш токена и метаданные жизненного цикла без открытых токенов и ссылок.
/// </summary>
public class StudentAccountInvitation
{
    protected StudentAccountInvitation()
    {
    }

    public StudentAccountInvitation(
        int studentId,
        string tokenHash,
        short maxAttempts,
        DateTimeOffset expiresAt,
        Guid createdByUserId,
        DateTimeOffset createdAt,
        Guid? id = null)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(studentId);
        Initialize(
            studentId: studentId,
            student: null,
            tokenHash: tokenHash,
            maxAttempts: maxAttempts,
            expiresAt: expiresAt,
            createdByUserId: createdByUserId,
            createdAt: createdAt,
            id: id);
    }

    public StudentAccountInvitation(
        Student student,
        string tokenHash,
        short maxAttempts,
        DateTimeOffset expiresAt,
        Guid createdByUserId,
        DateTimeOffset createdAt,
        Guid? id = null)
    {
        ArgumentNullException.ThrowIfNull(student);
        Initialize(
            studentId: student.Id,
            student: student,
            tokenHash: tokenHash,
            maxAttempts: maxAttempts,
            expiresAt: expiresAt,
            createdByUserId: createdByUserId,
            createdAt: createdAt,
            id: id);
    }

    public Guid Id { get; private set; }

    public int StudentId { get; private set; }

    public string TokenHash { get; private set; } = string.Empty;

    public short FailedAttempts { get; private set; }

    public short MaxAttempts { get; private set; }

    public DateTimeOffset? LastFailedAttemptAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? UsedAt { get; private set; }

    public DateTimeOffset? RevokedAt { get; private set; }

    public string? RevokedReason { get; private set; }

    public Guid CreatedByUserId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public Student? Student { get; private set; }

    public void RegisterFailedAttempt(DateTimeOffset attemptAt)
    {
        if (UsedAt.HasValue)
        {
            throw new InvalidOperationException("Приглашение уже использовано.");
        }

        if (RevokedAt.HasValue)
        {
            throw new InvalidOperationException("Приглашение отозвано.");
        }

        if (FailedAttempts >= MaxAttempts)
        {
            throw new InvalidOperationException("Превышено максимальное число попыток активации.");
        }

        FailedAttempts++;
        LastFailedAttemptAt = attemptAt;
    }

    public void MarkAsUsed(DateTimeOffset usedAt)
    {
        if (UsedAt.HasValue)
        {
            throw new InvalidOperationException("Приглашение уже использовано.");
        }

        if (RevokedAt.HasValue)
        {
            throw new InvalidOperationException("Приглашение отозвано.");
        }

        if (FailedAttempts >= MaxAttempts)
        {
            throw new InvalidOperationException("Исчерпано число попыток активации.");
        }

        if (usedAt > ExpiresAt)
        {
            throw new InvalidOperationException("Срок действия приглашения истёк.");
        }

        UsedAt = usedAt;
    }

    public void Revoke(DateTimeOffset revokedAt, string? reason = null)
    {
        if (UsedAt.HasValue)
        {
            throw new InvalidOperationException("Нельзя отозвать уже использованное приглашение.");
        }

        if (RevokedAt.HasValue)
        {
            throw new InvalidOperationException("Приглашение уже отозвано.");
        }

        RevokedAt = revokedAt;
        RevokedReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
    }

    private void Initialize(
        int studentId,
        Student? student,
        string tokenHash,
        short maxAttempts,
        DateTimeOffset expiresAt,
        Guid createdByUserId,
        DateTimeOffset createdAt,
        Guid? id)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(maxAttempts);

        if (string.IsNullOrWhiteSpace(tokenHash))
        {
            throw new ArgumentException("Хэш токена приглашения не может быть пустым.", nameof(tokenHash));
        }

        if (expiresAt <= createdAt)
        {
            throw new ArgumentOutOfRangeException(
                nameof(expiresAt),
                "Время истечения приглашения должно быть позже времени создания.");
        }

        if (createdByUserId == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор создателя не может быть пустым.", nameof(createdByUserId));
        }

        if (id.HasValue && id.Value == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор приглашения не может быть пустым.", nameof(id));
        }

        Id = id ?? Guid.NewGuid();
        StudentId = studentId;
        Student = student;
        TokenHash = tokenHash.Trim();
        FailedAttempts = 0;
        MaxAttempts = maxAttempts;
        LastFailedAttemptAt = null;
        ExpiresAt = expiresAt;
        UsedAt = null;
        RevokedAt = null;
        RevokedReason = null;
        CreatedByUserId = createdByUserId;
        CreatedAt = createdAt;
    }
}
