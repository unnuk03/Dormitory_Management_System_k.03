namespace Dormitory.Domain.Rooms;

/// <summary>
/// Справочник типов служебных помещений (таблица room_service_types, редакция 2.7).
/// </summary>
public class RoomServiceType
{
    private readonly List<Room> _rooms = [];

    protected RoomServiceType()
    {
    }

    public RoomServiceType(string code, string name)
    {
        Code = RequireText(code, nameof(code));
        Name = RequireText(name, nameof(name));
    }

    public int Id { get; private set; }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public IReadOnlyCollection<Room> Rooms => _rooms.AsReadOnly();

    public void Update(string code, string name)
    {
        Code = RequireText(code, nameof(code));
        Name = RequireText(name, nameof(name));
    }

    private static string RequireText(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Значение не может быть пустым.", paramName);
        }

        return value.Trim();
    }
}
