using Microsoft.AspNetCore.Identity;

namespace Dormitory.Infrastructure.Identity;

/// <summary>
/// Пользователь системы (ASP.NET Core Identity) в соответствии со схемой asp_net_users редакции 2.7.
/// </summary>
public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;

    public string? Office { get; set; }

    public string? OfficeHours { get; set; }

    public string? StatusNotice { get; set; }

    public string? AvatarUrl { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
