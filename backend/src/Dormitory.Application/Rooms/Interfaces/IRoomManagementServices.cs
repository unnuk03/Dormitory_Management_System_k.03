using Dormitory.Application.Rooms.Models;

namespace Dormitory.Application.Rooms.Interfaces;

public interface IDormitoryBlockService
{
    Task<IReadOnlyList<DormitoryBlockResponse>> GetAllAsync(
        bool? isActive = null,
        CancellationToken cancellationToken = default);

    Task<DormitoryBlockResponse> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<DormitoryBlockResponse> CreateAsync(
        CreateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default);

    Task<DormitoryBlockResponse> UpdateAsync(
        int id,
        UpdateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default);

    Task<DormitoryBlockResponse> ArchiveAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<DormitoryBlockResponse> RestoreAsync(
        int id,
        CancellationToken cancellationToken = default);
}

public interface IRoomService
{
    Task<IReadOnlyList<RoomResponse>> GetAllAsync(
        RoomFilterQuery filter,
        CancellationToken cancellationToken = default);

    Task<RoomResponse> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<RoomResponse> CreateAsync(
        CreateRoomRequest request,
        CancellationToken cancellationToken = default);

    Task<RoomResponse> UpdateAsync(
        int id,
        UpdateRoomRequest request,
        CancellationToken cancellationToken = default);

    Task<RoomResponse> ArchiveAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<RoomResponse> RestoreAsync(
        int id,
        CancellationToken cancellationToken = default);
}

public interface IRoomServiceTypeService
{
    Task<IReadOnlyList<RoomServiceTypeResponse>> GetAllAsync(
        CancellationToken cancellationToken = default);
}
