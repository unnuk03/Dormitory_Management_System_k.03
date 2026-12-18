namespace Dormitory.Domain.Rooms;

/// <summary>
/// Оборудование комнаты или служебного помещения (таблица room_equipment, редакция 2.7).
/// Уникальность (RoomId, ItemName) задаётся на уровне схемы БД.
/// </summary>
public class RoomEquipment
{
    protected RoomEquipment()
    {
    }

    public RoomEquipment(int roomId, string itemName, short quantity)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(roomId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity);

        RoomId = roomId;
        ItemName = RequireText(itemName, nameof(itemName));
        Quantity = quantity;
    }

    public RoomEquipment(Room room, string itemName, short quantity)
    {
        ArgumentNullException.ThrowIfNull(room);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity);

        Room = room;
        RoomId = room.Id;
        ItemName = RequireText(itemName, nameof(itemName));
        Quantity = quantity;
    }

    public int Id { get; private set; }

    public int RoomId { get; private set; }

    public string ItemName { get; private set; } = string.Empty;

    public short Quantity { get; private set; }

    public Room? Room { get; private set; }

    public void UpdateQuantity(short quantity)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity);
        Quantity = quantity;
    }

    public void Rename(string itemName)
    {
        ItemName = RequireText(itemName, nameof(itemName));
    }

    private static string RequireText(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Наименование оборудования не может быть пустым.", paramName);
        }

        return value.Trim();
    }
}
