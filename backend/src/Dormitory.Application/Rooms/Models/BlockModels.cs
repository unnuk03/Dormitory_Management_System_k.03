using System.ComponentModel.DataAnnotations;

namespace Dormitory.Application.Rooms.Models;

public sealed record DormitoryBlockResponse(
    int Id,
    string Code,
    string Name,
    string RoomSuffix,
    short FloorsCount,
    short LivingRoomsPerFloor,
    bool HasElevator,
    bool IsActive,
    DateTimeOffset CreatedAt,
    int LivingRoomsCount,
    int ServiceRoomsCount,
    int ArchivedRoomsCount,
    int TotalCapacity,
    int OccupiedSpaces,
    int FreeSpaces);

public sealed class CreateDormitoryBlockRequest
{
    [Required(ErrorMessage = "Укажите код корпуса.")]
    [StringLength(30, MinimumLength = 1, ErrorMessage = "Код корпуса должен содержать от 1 до 30 символов.")]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите название корпуса.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Название корпуса должно содержать от 1 до 100 символов.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите суффикс комнат корпуса.")]
    [StringLength(10, MinimumLength = 1, ErrorMessage = "Суффикс комнат должен содержать от 1 до 10 символов.")]
    public string RoomSuffix { get; set; } = string.Empty;

    [Range(2, 100, ErrorMessage = "Количество этажей должно быть не меньше 2 (1-й этаж — служебный).")]
    public short FloorsCount { get; set; } = 4;

    [Range(1, 200, ErrorMessage = "Количество жилых комнат на этаже должно быть не меньше 1.")]
    public short LivingRoomsPerFloor { get; set; } = 10;

    public bool HasElevator { get; set; } = true;
}

public sealed class UpdateDormitoryBlockRequest
{
    [Required(ErrorMessage = "Укажите название корпуса.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Название корпуса должно содержать от 1 до 100 символов.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите суффикс комнат корпуса.")]
    [StringLength(10, MinimumLength = 1, ErrorMessage = "Суффикс комнат должен содержать от 1 до 10 символов.")]
    public string RoomSuffix { get; set; } = string.Empty;

    [Range(2, 100, ErrorMessage = "Количество этажей должно быть не меньше 2 (1-й этаж — служебный).")]
    public short FloorsCount { get; set; } = 4;

    [Range(1, 200, ErrorMessage = "Количество жилых комнат на этаже должно быть не меньше 1.")]
    public short LivingRoomsPerFloor { get; set; } = 10;

    public bool HasElevator { get; set; } = true;
}
