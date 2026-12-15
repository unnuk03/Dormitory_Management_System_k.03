using Dormitory.Domain.Identity;

namespace Dormitory.Tests.Unit;

public sealed class SystemRolesTests
{
    [Fact]
    public void SystemRoles_ShouldContainOnlyThreeApprovedRoles()
    {
        Assert.Equal(3, SystemRoles.All.Length);
        Assert.Contains(SystemRoles.Admin, SystemRoles.All);
        Assert.Contains(SystemRoles.Commandant, SystemRoles.All);
        Assert.Contains(SystemRoles.Student, SystemRoles.All);
        Assert.DoesNotContain("Master", SystemRoles.All, StringComparer.OrdinalIgnoreCase);
    }

    [Fact]
    public void StaffRoles_ShouldIncludeAdminAndCommandantOnly()
    {
        Assert.Equal(2, SystemRoles.Staff.Length);
        Assert.Contains(SystemRoles.Admin, SystemRoles.Staff);
        Assert.Contains(SystemRoles.Commandant, SystemRoles.Staff);
        Assert.DoesNotContain(SystemRoles.Student, SystemRoles.Staff);
    }
}
