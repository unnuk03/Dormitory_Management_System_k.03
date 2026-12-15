namespace Dormitory.Application.Common.Models;

public sealed record ApiHealthResponse(
    string Status,
    string Service,
    string Environment,
    DateTimeOffset TimestampUtc);

public sealed record DatabaseHealthResponse(
    string Status,
    string Database,
    bool Reachable,
    string? ErrorCode,
    string? Message,
    DateTimeOffset CheckedAtUtc);
