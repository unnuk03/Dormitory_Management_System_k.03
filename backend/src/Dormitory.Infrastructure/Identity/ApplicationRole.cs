using Microsoft.AspNetCore.Identity;

namespace Dormitory.Infrastructure.Identity;

/// <summary>
/// Роль системы (ASP.NET Core Identity): Admin, Commandant или Student.
/// </summary>
public class ApplicationRole : IdentityRole<Guid>
{
    public ApplicationRole()
    {
    }

    public ApplicationRole(string roleName) : base(roleName)
    {
    }
}
