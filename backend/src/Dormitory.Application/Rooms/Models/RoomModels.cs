using System.ComponentModel.DataAnnotations;

namespace Dormitory.Application.Rooms.Models;

public sealed record RoomServiceTypeResponse(
    int Id,
    string Code,
    string Name,
    bool CanBeAssignedForStudentDuty,
    bool IsLegacyArchitecturalElement);

public sealed record RoomEquipmentResponse(
    int Id,
    string ItemName,
    short Quantity);

public sealed record RoomResponse(
    int Id,
    int BlockId,
    string Block,
    string RoomNumber,
    short Floor,
    bool IsServiceRoom,
    short Capacity,
    int OccupiedSpaces,
    int FreeSpaces,
    string? GenderPreference,
    string? RoomType,
    bool HasBalcony,
    string? Notes,
    int? ServiceTypeId,
    string? ServiceTypeCode,
    string? ServiceTypeName,
    string? OperatingHours,
    string? StatusNotes,
    bool IsArchived,
    IReadOnlyList<RoomEquipmentResponse> Equipment);

public sealed record RoomFilterQuery(
    int? BlockId = null,
    short? Floor = null,
    bool? IsServiceRoom = null,
    string? RoomType = null,
    string? ServiceTypeCode = null,
    int? ServiceTypeId = null,
    bool? IsArchived = null);

public sealed class RoomEquipmentItemRequest
{
    [Required(ErrorMessage = "Укажите наименование оснащения.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Наименование оснащения не должно превышать 150 символов.")]
    public string ItemName { get; set; } = string.Empty;

    [Range(1, 10000, ErrorMessage = "Количество оснащения должно быть больше 0.")]
    public short Quantity { get; set; } = 1;
}

public sealed class CreateRoomRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Укажите корректный идентификатор корпуса.")]
    public int BlockId { get; set; }

    [Required(ErrorMessage = "Укажите номер или название помещения.")]
    [StringLength(30, MinimumLength = 1, ErrorMessage = "Номер помещения должен содержать от 1 до 30 символов.")]
    public string RoomNumber { get; set; } = string.Empty;

    [Range(1, 100, ErrorMessage = "Этаж должен быть не меньше 1.")]
    public short Floor { get; set; }

    public bool IsServiceRoom { get; set; }

    [Range(0, 1000, ErrorMessage = "Вместимость не может быть отрицательной.")]
    public short Capacity { get; set; }

    [StringLength(30, ErrorMessage = "Предпочтение по полу не должно превышать 30 символов.")]
    public string? GenderPreference { get; set; }

    [StringLength(50, ErrorMessage = "Тип комнаты не должен превышать 50 символов.")]
    public string? RoomType { get; set; }

    public bool HasBalcony { get; set; }

    [StringLength(2000, ErrorMessage = "Примечание слишком длинное.")]
    public string? Notes { get; set; }

    public int? ServiceTypeId { get; set; }

    [StringLength(150, ErrorMessage = "Режим работы не должен превышать 150 символов.")]
    public string? OperatingHours { get; set; }

    [StringLength(1000, ErrorMessage = "Статус помещения слишком длинный.")]
    public string? StatusNotes { get; set; }

    public List<RoomEquipmentItemRequest> Equipment { get; set; } = [];
}

public sealed class UpdateRoomRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Укажите корректный идентификатор корпуса.")]
    public int BlockId { get; set; }

    [Required(ErrorMessage = "Укажите номер или название помещения.")]
    [StringLength(30, MinimumLength = 1, ErrorMessage = "Номер помещения должен содержать от 1 до 30 символов.")]
    public string RoomNumber { get; set; } = string.Empty;

    [Range(1, 100, ErrorMessage = "Этаж должен быть не меньше 1.")]
    public short Floor { get; set; }

    public bool IsServiceRoom { get; set; }

    [Range(0, 1000, ErrorMessage = "Вместимость не может быть отрицательной.")]
    public short Capacity { get; set; }

    [StringLength(30, ErrorMessage = "Предпочтение по полу не должно превышать 30 символов.")]
    public string? GenderPreference { get; set; }

    [StringLength(50, ErrorMessage = "Тип комнаты не должен превышать 50 символов.")]
    public string? RoomType { get; set; }

    public bool HasBalcony { get; set; }

    [StringLength(2000, ErrorMessage = "Примечание слишком длинное.")]
    public string? Notes { get; set; }

    public int? ServiceTypeId { get; set; }

    [StringLength(150, ErrorMessage = "Режим работы не должен превышать 150 символов.")]
    public string? OperatingHours { get; set; }

    [StringLength(1000, ErrorMessage = "Статус помещения слишком длинный.")]
    public string? StatusNotes { get; set; }

    public List<RoomEquipmentItemRequest>? Equipment { get; set; }
}
