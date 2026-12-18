namespace Dormitory.Application.Auth.Models;

public sealed record AuthenticatedUserResponse(
    Guid Id,
    string Email,
    string FullName,
    string Role,
    int? StudentId);

public sealed record StudentProfileResponse(
    int Id,
    string FullName,
    string Faculty,
    short Course,
    string PassportData,
    string Phone,
    string Status,
    string Gender,
    string? AvatarUrl,
    int? RoomId,
    string? RoomNumber,
    string? Block,
    short? Floor,
    string? SettlementDate);

