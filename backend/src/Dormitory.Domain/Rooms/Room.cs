using Dormitory.Domain.Accommodation;

namespace Dormitory.Domain.Rooms;

/// <summary>
/// Жилая или служебная комната общежития (таблица rooms, редакция 2.7).
/// Количество свободных мест определяется через AccommodationHistory, а не хранится в сущности.
/// </summary>
public class Room
{
    private readonly List<RoomEquipment> _equipment = [];
    private readonly List<AccommodationHistory> _accommodationHistory = [];

    protected Room()
    {
    }

    private Room(
        string roomNumber,
        string block,
        short floor,
        bool isServiceRoom,
        short capacity,
        string? genderPreference,
        string? roomType,
        bool hasBalcony,
        string? notes,
        int? serviceTypeId,
        RoomServiceType? serviceType,
        string? operatingHours,
        string? statusNotes,
        bool isArchived)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(floor);

        RoomNumber = RequireText(roomNumber, nameof(roomNumber));
        Block = RequireText(block, nameof(block));
        Floor = floor;
        IsServiceRoom = isServiceRoom;
        Capacity = capacity;
        GenderPreference = NormalizeOptionalText(genderPreference);
        RoomType = NormalizeOptionalText(roomType);
        HasBalcony = hasBalcony;
        Notes = NormalizeOptionalText(notes);
        ServiceTypeId = serviceTypeId;
        ServiceType = serviceType;
        OperatingHours = NormalizeOptionalText(operatingHours);
        StatusNotes = NormalizeOptionalText(statusNotes);
        IsArchived = isArchived;
    }

    public int Id { get; private set; }

    public string RoomNumber { get; private set; } = string.Empty;

    public string Block { get; private set; } = string.Empty;

    public short Floor { get; private set; }

    public bool IsServiceRoom { get; private set; }

    public short Capacity { get; private set; }

    public string? GenderPreference { get; private set; }

    public string? RoomType { get; private set; }

    public bool HasBalcony { get; private set; }

    public string? Notes { get; private set; }

    public int? ServiceTypeId { get; private set; }

    public string? OperatingHours { get; private set; }

    public string? StatusNotes { get; private set; }

    public bool IsArchived { get; private set; }

    public RoomServiceType? ServiceType { get; private set; }

    public IReadOnlyCollection<RoomEquipment> Equipment => _equipment.AsReadOnly();

    public IReadOnlyCollection<AccommodationHistory> AccommodationHistory => _accommodationHistory.AsReadOnly();

    public static Room CreateLivingRoom(
        string roomNumber,
        string block,
        short floor,
        short capacity,
        string? genderPreference = null,
        string? roomType = null,
        bool hasBalcony = false,
        string? notes = null,
        bool isArchived = false)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);

        return new Room(
            roomNumber: roomNumber,
            block: block,
            floor: floor,
            isServiceRoom: false,
            capacity: capacity,
            genderPreference: genderPreference,
            roomType: roomType,
            hasBalcony: hasBalcony,
            notes: notes,
            serviceTypeId: null,
            serviceType: null,
            operatingHours: null,
            statusNotes: null,
            isArchived: isArchived);
    }

    public static Room CreateServiceRoom(
        string roomNumber,
        string block,
        short floor,
        int serviceTypeId,
        string? operatingHours = null,
        string? statusNotes = null,
        string? notes = null,
        bool isArchived = false)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(serviceTypeId);

        return new Room(
            roomNumber: roomNumber,
            block: block,
            floor: floor,
            isServiceRoom: true,
            capacity: 0,
            genderPreference: null,
            roomType: null,
            hasBalcony: false,
            notes: notes,
            serviceTypeId: serviceTypeId,
            serviceType: null,
            operatingHours: operatingHours,
            statusNotes: statusNotes,
            isArchived: isArchived);
    }

    public static Room CreateServiceRoom(
        string roomNumber,
        string block,
        short floor,
        RoomServiceType serviceType,
        string? operatingHours = null,
        string? statusNotes = null,
        string? notes = null,
        bool isArchived = false)
    {
        ArgumentNullException.ThrowIfNull(serviceType);

        return new Room(
            roomNumber: roomNumber,
            block: block,
            floor: floor,
            isServiceRoom: true,
            capacity: 0,
            genderPreference: null,
            roomType: null,
            hasBalcony: false,
            notes: notes,
            serviceTypeId: serviceType.Id,
            serviceType: serviceType,
            operatingHours: operatingHours,
            statusNotes: statusNotes,
            isArchived: isArchived);
    }

    public void UpdateLivingDetails(
        short capacity,
        string? genderPreference,
        string? roomType,
        bool hasBalcony,
        string? notes)
    {
        if (IsServiceRoom)
        {
            throw new InvalidOperationException("Нельзя изменять жилые характеристики у служебного помещения.");
        }

        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);

        Capacity = capacity;
        GenderPreference = NormalizeOptionalText(genderPreference);
        RoomType = NormalizeOptionalText(roomType);
        HasBalcony = hasBalcony;
        Notes = NormalizeOptionalText(notes);
    }

    public void UpdateServiceDetails(
        int serviceTypeId,
        string? operatingHours,
        string? statusNotes,
        string? notes)
    {
        if (!IsServiceRoom)
        {
            throw new InvalidOperationException("Нельзя изменять параметры служебного типа у жилой комнаты.");
        }

        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(serviceTypeId);

        ServiceTypeId = serviceTypeId;
        OperatingHours = NormalizeOptionalText(operatingHours);
        StatusNotes = NormalizeOptionalText(statusNotes);
        Notes = NormalizeOptionalText(notes);
    }

    public void Archive() => IsArchived = true;

    public void Restore() => IsArchived = false;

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
