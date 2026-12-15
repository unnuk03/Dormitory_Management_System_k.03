using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;

namespace Dormitory.Domain.Accommodation;

/// <summary>
/// История проживания студента в комнате (таблица accommodation_history, редакция 2.7).
/// Единственный источник истины о текущем заселении и занятости комнат.
/// </summary>
public class AccommodationHistory
{
    protected AccommodationHistory()
    {
    }

    public AccommodationHistory(
        int studentId,
        int roomId,
        DateOnly settledAt,
        DateTimeOffset createdAt,
        Guid? settledByUserId = null)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(studentId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(roomId);

        if (settledByUserId.HasValue && settledByUserId.Value == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор пользователя не может быть пустым.", nameof(settledByUserId));
        }

        StudentId = studentId;
        RoomId = roomId;
        RoomIsService = false;
        SettledAt = settledAt;
        SettledByUserId = settledByUserId;
        CreatedAt = createdAt;
    }

    public AccommodationHistory(
        Student student,
        Room room,
        DateOnly settledAt,
        DateTimeOffset createdAt,
        Guid? settledByUserId = null)
    {
        ArgumentNullException.ThrowIfNull(student);
        ArgumentNullException.ThrowIfNull(room);

        if (room.IsServiceRoom)
        {
            throw new InvalidOperationException("Нельзя оформить проживание в служебном помещении.");
        }

        if (settledByUserId.HasValue && settledByUserId.Value == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор пользователя не может быть пустым.", nameof(settledByUserId));
        }

        Student = student;
        StudentId = student.Id;
        Room = room;
        RoomId = room.Id;
        RoomIsService = false;
        SettledAt = settledAt;
        SettledByUserId = settledByUserId;
        CreatedAt = createdAt;
    }

    public int Id { get; private set; }

    public int StudentId { get; private set; }

    public int RoomId { get; private set; }

    /// <summary>
    /// Для связи с жилой комнатой через составной ключ (Id, IsServiceRoom) всегда равно false.
    /// </summary>
    public bool RoomIsService { get; private set; } = false;

    public DateOnly SettledAt { get; private set; }

    public DateOnly? EvictedAt { get; private set; }

    public string? EvictionReason { get; private set; }

    public Guid? SettledByUserId { get; private set; }

    public Guid? EvictedByUserId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public Student? Student { get; private set; }

    public Room? Room { get; private set; }

    public void Evict(DateOnly evictedAt, string? evictionReason = null, Guid? evictedByUserId = null)
    {
        if (EvictedAt.HasValue)
        {
            throw new InvalidOperationException("Проживание по данной записи уже завершено.");
        }

        if (evictedAt < SettledAt)
        {
            throw new ArgumentOutOfRangeException(
                nameof(evictedAt),
                "Дата выселения не может быть раньше даты заселения.");
        }

        if (evictedByUserId.HasValue && evictedByUserId.Value == Guid.Empty)
        {
            throw new ArgumentException("Идентификатор пользователя не может быть пустым.", nameof(evictedByUserId));
        }

        EvictedAt = evictedAt;
        EvictionReason = string.IsNullOrWhiteSpace(evictionReason) ? null : evictionReason.Trim();
        EvictedByUserId = evictedByUserId;
    }
}
