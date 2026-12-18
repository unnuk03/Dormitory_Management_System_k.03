using Dormitory.Domain.Accommodation;

namespace Dormitory.Domain.Rooms;

/// <summary>
/// Жилая или служебная комната общежития (таблица rooms, редакция 2.7 + дополнение 2.7-F1).
/// 1-й этаж — строго служебный (жилые комнаты начинаются со 2-го этажа).
/// Количество свободных мест определяется через AccommodationHistory, а не хранится в сущности.
/// </summary>
public class Room
{
    public const short MinimumLivingFloor = 2;
    public const short ServiceFirstFloor = 1;

    private readonly List<RoomEquipment> _equipment = [];
    private readonly List<AccommodationHistory> _accommodationHistory = [];

    protected Room()
    {
    }

    private Room(
        string roomNumber,
        int blockId,
        DormitoryBlock? blockEntity,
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

        if (!isServiceRoom && floor < MinimumLivingFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                "Жилые комнаты разрешены только начиная со 2-го этажа (1-й этаж — строго служебный).");
        }

        if (blockEntity is not null && floor > blockEntity.FloorsCount)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                $"Этаж {floor} превышает этажность корпуса {blockEntity.Name} ({blockEntity.FloorsCount}).");
        }

        if (isServiceRoom && serviceType?.IsCommandantOffice == true && floor != ServiceFirstFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                "Кабинет коменданта должен располагаться на 1-м этаже рядом с главным входом.");
        }

        RoomNumber = RequireText(roomNumber, nameof(roomNumber));
        BlockId = blockId;
        BlockEntity = blockEntity;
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

    public int BlockId { get; private set; }

    public DormitoryBlock? BlockEntity { get; private set; }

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
        DormitoryBlock block,
        short floor,
        short capacity,
        string? genderPreference = null,
        string? roomType = null,
        bool hasBalcony = false,
        string? notes = null,
        bool isArchived = false)
    {
        ArgumentNullException.ThrowIfNull(block);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);

        return new Room(
            roomNumber: roomNumber,
            blockId: block.Id,
            blockEntity: block,
            block: block.Name,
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

    public static Room CreateLivingRoom(
        string roomNumber,
        string block,
        short floor,
        short capacity,
        string? genderPreference = null,
        string? roomType = null,
        bool hasBalcony = false,
        string? notes = null,
        bool isArchived = false,
        int blockId = 0)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);

        return new Room(
            roomNumber: roomNumber,
            blockId: blockId,
            blockEntity: null,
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
        DormitoryBlock block,
        short floor,
        RoomServiceType serviceType,
        string? operatingHours = null,
        string? statusNotes = null,
        string? notes = null,
        bool isArchived = false)
    {
        ArgumentNullException.ThrowIfNull(block);
        ArgumentNullException.ThrowIfNull(serviceType);

        return new Room(
            roomNumber: roomNumber,
            blockId: block.Id,
            blockEntity: block,
            block: block.Name,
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

    public static Room CreateServiceRoom(
        string roomNumber,
        string block,
        short floor,
        int serviceTypeId,
        string? operatingHours = null,
        string? statusNotes = null,
        string? notes = null,
        bool isArchived = false,
        int blockId = 0)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(serviceTypeId);

        return new Room(
            roomNumber: roomNumber,
            blockId: blockId,
            blockEntity: null,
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
        bool isArchived = false,
        int blockId = 0)
    {
        ArgumentNullException.ThrowIfNull(serviceType);

        return new Room(
            roomNumber: roomNumber,
            blockId: blockId,
            blockEntity: null,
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

    public void UpdateServiceDetails(
        RoomServiceType serviceType,
        string? operatingHours,
        string? statusNotes,
        string? notes)
    {
        ArgumentNullException.ThrowIfNull(serviceType);

        if (serviceType.IsCommandantOffice && Floor != ServiceFirstFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(serviceType),
                Floor,
                "Кабинет коменданта должен располагаться на 1-м этаже рядом с главным входом.");
        }

        ServiceType = serviceType;
        UpdateServiceDetails(serviceType.Id, operatingHours, statusNotes, notes);
    }

    public void UpdateLocation(DormitoryBlock block, string roomNumber, short floor)
    {
        ArgumentNullException.ThrowIfNull(block);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(floor);

        if (!IsServiceRoom && floor < MinimumLivingFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                "Жилые комнаты разрешены только начиная со 2-го этажа (1-й этаж — строго служебный).");
        }

        if (!IsArchived && floor > block.FloorsCount)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                $"Этаж {floor} превышает этажность корпуса {block.Name} ({block.FloorsCount}).");
        }

        if (IsServiceRoom && ServiceType?.IsCommandantOffice == true && floor != ServiceFirstFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(floor),
                floor,
                "Кабинет коменданта должен располагаться на 1-м этаже рядом с главным входом.");
        }

        RoomNumber = RequireText(roomNumber, nameof(roomNumber));
        BlockEntity = block;
        BlockId = block.Id;
        Block = block.Name;
        Floor = floor;
    }

    public void ConvertToServiceRoom(
        RoomServiceType serviceType,
        string? operatingHours,
        string? statusNotes,
        string? notes)
    {
        ArgumentNullException.ThrowIfNull(serviceType);

        if (serviceType.IsCommandantOffice && Floor != ServiceFirstFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(serviceType),
                Floor,
                "Кабинет коменданта должен располагаться на 1-м этаже рядом с главным входом.");
        }

        IsServiceRoom = true;
        Capacity = 0;
        GenderPreference = null;
        RoomType = null;
        HasBalcony = false;
        ServiceType = serviceType;
        ServiceTypeId = serviceType.Id;
        OperatingHours = NormalizeOptionalText(operatingHours);
        StatusNotes = NormalizeOptionalText(statusNotes);
        Notes = NormalizeOptionalText(notes);
    }

    public void ConvertToLivingRoom(
        short capacity,
        string? genderPreference,
        string? roomType,
        bool hasBalcony,
        string? notes)
    {
        if (Floor < MinimumLivingFloor)
        {
            throw new ArgumentOutOfRangeException(
                nameof(Floor),
                Floor,
                "Жилые комнаты разрешены только начиная со 2-го этажа (1-й этаж — строго служебный).");
        }

        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(capacity);

        IsServiceRoom = false;
        ServiceType = null;
        ServiceTypeId = null;
        OperatingHours = null;
        StatusNotes = null;
        Capacity = capacity;
        GenderPreference = NormalizeOptionalText(genderPreference);
        RoomType = NormalizeOptionalText(roomType);
        HasBalcony = hasBalcony;
        Notes = NormalizeOptionalText(notes);
    }

    public void SyncEquipment(IEnumerable<(string ItemName, short Quantity)> items)
    {
        ArgumentNullException.ThrowIfNull(items);

        var normalized = new Dictionary<string, (string ItemName, short Quantity)>(StringComparer.OrdinalIgnoreCase);
        foreach (var (rawName, quantity) in items)
        {
            var itemName = RequireText(rawName, nameof(items));
            if (itemName.Length > 150)
            {
                throw new ArgumentException("Название элемента оснащения не должно превышать 150 символов.", nameof(items));
            }

            ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity);

            if (!normalized.TryAdd(itemName, (itemName, quantity)))
            {
                throw new ArgumentException($"Дублирующаяся позиция оснащения: «{itemName}».", nameof(items));
            }
        }

        for (var i = _equipment.Count - 1; i >= 0; i--)
        {
            var existing = _equipment[i];
            if (!normalized.ContainsKey(existing.ItemName))
            {
                _equipment.RemoveAt(i);
            }
        }

        foreach (var (itemName, quantity) in normalized.Values)
        {
            var existing = _equipment.FirstOrDefault(e =>
                string.Equals(e.ItemName, itemName, StringComparison.OrdinalIgnoreCase));
            if (existing is not null)
            {
                existing.Rename(itemName);
                existing.UpdateQuantity(quantity);
            }
            else
            {
                _equipment.Add(new RoomEquipment(this, itemName, quantity));
            }
        }
    }

    public void AttachBlock(DormitoryBlock block)
    {
        ArgumentNullException.ThrowIfNull(block);
        if (!IsArchived && Floor > block.FloorsCount)
        {
            throw new InvalidOperationException(
                $"Этаж комнаты ({Floor}) превышает этажность корпуса {block.Name} ({block.FloorsCount}).");
        }

        BlockEntity = block;
        BlockId = block.Id;
        Block = block.Name;
    }

    internal void SyncBlockName(string blockName)
    {
        Block = RequireText(blockName, nameof(blockName));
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
