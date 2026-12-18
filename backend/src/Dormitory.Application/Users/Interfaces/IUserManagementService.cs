using Dormitory.Application.Users.Models;

namespace Dormitory.Application.Users.Interfaces;

public interface IUserManagementService
{
    Task<IReadOnlyList<UserResponse>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AvailableStudentOptionResponse>> GetAvailableStudentsAsync(
        CancellationToken cancellationToken = default);

    Task<CreateUserResponse> CreateAsync(
        CreateUserRequest request,
        Guid? actorUserId,
        CancellationToken cancellationToken = default);

    Task<UserResponse> UpdateRoleAsync(
        Guid targetUserId,
        UpdateUserRoleRequest request,
        Guid actorUserId,
        CancellationToken cancellationToken = default);
}
