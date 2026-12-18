using Dormitory.Application.Auth.Models;

namespace Dormitory.Application.Common.Interfaces;

public interface IStudentProfileLookup
{
    Task<int?> FindActiveStudentIdByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<StudentProfileResponse?> FindActiveStudentProfileByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

public interface IDevelopmentAdminBootstrapper
{
    Task<BootstrapAdminResult> BootstrapAsync(
        bool requireConfiguredCredentials = false,
        CancellationToken cancellationToken = default);
}

public interface IInitialAdminBootstrapper
{
    Task<BootstrapAdminResult> BootstrapAsync(CancellationToken cancellationToken = default);
}

public sealed record BootstrapAdminResult(
    bool Executed,
    bool Created,
    string Message);
