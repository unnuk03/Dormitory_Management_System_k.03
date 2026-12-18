namespace Dormitory.Domain.Rooms;

/// <summary>
/// Справочник типов служебных помещений (таблица room_service_types, редакция 2.7 + дополнение 2.7-F1).
/// </summary>
public class RoomServiceType
{
    public const string KitchenCode = "kitchen";
    public const string LaundryCode = "laundry";
    public const string StudyCode = "study";
    public const string RestroomCode = "restroom";
    public const string CommandantOfficeCode = "commandant_office";
    public const string TechnicalCode = "technical";
    public const string LegacyElevatorCode = "elevator";

    public static readonly IReadOnlyList<string> ManagedFirstFloorCodes =
    [
        StudyCode,
        LaundryCode,
        KitchenCode,
        RestroomCode,
        TechnicalCode,
        CommandantOfficeCode
    ];

    public static readonly IReadOnlyList<string> AllowedCodes =
    [
        KitchenCode,
        LaundryCode,
        StudyCode,
        RestroomCode,
        CommandantOfficeCode,
        TechnicalCode,
        LegacyElevatorCode
    ];

    private readonly List<Room> _rooms = [];

    protected RoomServiceType()
    {
    }

    public RoomServiceType(string code, string name)
    {
        Code = ValidateCode(code);
        Name = RequireText(name, nameof(name));
    }

    public int Id { get; private set; }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public IReadOnlyCollection<Room> Rooms => _rooms.AsReadOnly();

    public bool IsCommandantOffice => string.Equals(Code, CommandantOfficeCode, StringComparison.Ordinal);

    public bool IsLegacyArchitecturalElement => string.Equals(Code, LegacyElevatorCode, StringComparison.Ordinal);

    public bool CanBeAssignedForStudentDuty =>
        !IsCommandantOffice && !IsLegacyArchitecturalElement;

    public static bool CanUseCodeForStudentDuty(string code)
    {
        var normalized = code?.Trim().ToLowerInvariant();
        return !string.IsNullOrWhiteSpace(normalized) &&
               normalized != CommandantOfficeCode &&
               normalized != LegacyElevatorCode;
    }

    public void Update(string code, string name)
    {
        Code = ValidateCode(code);
        Name = RequireText(name, nameof(name));
    }

    private static string ValidateCode(string code)
    {
        var normalized = RequireText(code, nameof(code)).ToLowerInvariant();
        if (!AllowedCodes.Contains(normalized, StringComparer.Ordinal))
        {
            throw new ArgumentException(
                $"Недопустимый код типа служебного помещения: '{code}'.",
                nameof(code));
        }

        return normalized;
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
