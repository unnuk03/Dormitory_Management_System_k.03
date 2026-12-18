namespace Dormitory.Domain.Rooms;

/// <summary>
/// Корпус общежития с настраиваемой этажностью (дополнение 2.7-F1 к спецификации PostgreSQL 2.7).
/// 1-й этаж всегда является служебным; жилые этажи начинаются со 2-го (2..FloorsCount).
/// </summary>
public class DormitoryBlock
{
    private readonly List<Room> _rooms = [];

    protected DormitoryBlock()
    {
    }

    public DormitoryBlock(
        string code,
        string name,
        string roomSuffix,
        short floorsCount = 4,
        short livingRoomsPerFloor = 10,
        bool hasElevator = true,
        bool isActive = true,
        DateTimeOffset? createdAt = null)
    {
        if (floorsCount < 2)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floorsCount),
                floorsCount,
                "Корпус должен содержать минимум 2 этажа: 1-й служебный и не менее одного жилого (2+).");
        }

        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(livingRoomsPerFloor);

        Code = RequireText(code, nameof(code));
        Name = RequireText(name, nameof(name));
        RoomSuffix = RequireText(roomSuffix, nameof(roomSuffix));
        FloorsCount = floorsCount;
        LivingRoomsPerFloor = livingRoomsPerFloor;
        HasElevator = hasElevator;
        IsActive = isActive;
        CreatedAt = createdAt ?? DateTimeOffset.UtcNow;
    }

    public int Id { get; private set; }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string RoomSuffix { get; private set; } = string.Empty;

    public short FloorsCount { get; private set; }

    public short LivingRoomsPerFloor { get; private set; }

    public bool HasElevator { get; private set; }

    public bool IsActive { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyCollection<Room> Rooms => _rooms.AsReadOnly();

    public IReadOnlyList<short> GetLivingFloors()
    {
        var floors = new List<short>(Math.Max(0, FloorsCount - 1));
        for (short f = 2; f <= FloorsCount; f++)
        {
            floors.Add(f);
        }

        return floors;
    }

    public void UpdateStructure(
        short floorsCount,
        short livingRoomsPerFloor,
        bool hasElevator,
        short maxOccupiedFloor = 0)
    {
        if (floorsCount < 2)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floorsCount),
                floorsCount,
                "Нельзя задать меньше 2 этажей: 1-й этаж всегда служебный, жилые начинаются со 2-го.");
        }

        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(livingRoomsPerFloor);

        if (maxOccupiedFloor > floorsCount)
        {
            throw new InvalidOperationException(
                $"Нельзя уменьшить этажность корпуса до {floorsCount}: на {maxOccupiedFloor}-м этаже есть проживающие студенты.");
        }

        FloorsCount = floorsCount;
        LivingRoomsPerFloor = livingRoomsPerFloor;
        HasElevator = hasElevator;
    }

    public void Rename(string name, string roomSuffix)
    {
        Name = RequireText(name, nameof(name));
        RoomSuffix = RequireText(roomSuffix, nameof(roomSuffix));

        foreach (var room in _rooms)
        {
            room.SyncBlockName(Name);
        }
    }

    public void SetActive(bool isActive) => IsActive = isActive;

    private static string RequireText(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Значение не может быть пустым.", paramName);
        }

        return value.Trim();
    }
}
