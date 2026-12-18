using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Dormitory.Application.Auth.Models;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Identity;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Dormitory.Tests.Integration;

public sealed class AuthEndpointsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public AuthEndpointsTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Login_WithoutCsrfToken_ShouldReturn400CsrfValidationFailed()
    {
        var store = CreateSeededStore();
        using var client = CreateClient(store);

        var response = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email = "admin@dormitory.local",
            password = "AdminPass123!"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("CSRF_VALIDATION_FAILED", body);
    }

    [Fact]
    public async Task LoginMeLogout_FullFlow_ShouldIssueHttpOnlyCookieAndClearOnLogout()
    {
        var store = CreateSeededStore();
        using var client = CreateClient(store);

        // 1. Unauthenticated /api/auth/me -> 401
        var unauthMe = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthMe.StatusCode);

        // 2. Fetch anonymous CSRF token
        var csrf1 = await FetchAntiforgeryAsync(client);

        // 3. Login with valid Student credentials
        using var loginReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new
            {
                email = "student@dormitory.local",
                password = "StudentPass123!"
            })
        };
        loginReq.Headers.Add(csrf1.HeaderName, csrf1.RequestToken);

        var loginResp = await client.SendAsync(loginReq);
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var rawLoginBody = await loginResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("passwordHash", rawLoginBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("securityStamp", rawLoginBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("StudentPass123!", rawLoginBody, StringComparison.OrdinalIgnoreCase);

        var loginUser = JsonSerializer.Deserialize<AuthenticatedUserResponse>(
            rawLoginBody,
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        Assert.NotNull(loginUser);
        Assert.NotEqual(Guid.Empty, loginUser.Id);
        Assert.Equal("student@dormitory.local", loginUser.Email);
        Assert.Equal("Student", loginUser.Role);
        Assert.Equal(101, loginUser.StudentId);

        // Verify Dormitory.Auth cookie is HttpOnly
        Assert.True(loginResp.Headers.TryGetValues("Set-Cookie", out var setCookies));
        var authCookie = setCookies.FirstOrDefault(c => c.StartsWith("Dormitory.Auth=", StringComparison.Ordinal));
        Assert.NotNull(authCookie);
        Assert.Contains("httponly", authCookie, StringComparison.OrdinalIgnoreCase);

        // 4. GET /api/auth/me after login -> 200 OK
        var authMe = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, authMe.StatusCode);
        var meUser = await authMe.Content.ReadFromJsonAsync<AuthenticatedUserResponse>();
        Assert.NotNull(meUser);
        Assert.Equal(loginUser.Id, meUser.Id);
        Assert.Equal("Student", meUser.Role);
        Assert.Equal(101, meUser.StudentId);

        // 5. Role-based authorization: Student cannot access RequireAdmin endpoint (403)
        var forbiddenAdminResp = await client.GetAsync("/api/test/auth-probe/admin");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenAdminResp.StatusCode);

        // Student CAN access RequireStudent endpoint (200)
        var allowedStudentResp = await client.GetAsync("/api/test/auth-probe/student");
        Assert.Equal(HttpStatusCode.OK, allowedStudentResp.StatusCode);

        // 5b. Linked student profile endpoint -> 200 OK
        var profileResp = await client.GetAsync("/api/auth/student-profile");
        Assert.Equal(HttpStatusCode.OK, profileResp.StatusCode);
        var profile = await profileResp.Content.ReadFromJsonAsync<StudentProfileResponse>(
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        Assert.NotNull(profile);
        Assert.Equal(101, profile.Id);
        Assert.Equal("204Б", profile.RoomNumber);

        // 6. Logout without CSRF -> 400
        var logoutWithoutCsrf = await client.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.BadRequest, logoutWithoutCsrf.StatusCode);

        // 7. Refresh CSRF token for authenticated session and logout -> 204
        var csrf2 = await FetchAntiforgeryAsync(client);
        using var logoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logoutReq.Headers.Add(csrf2.HeaderName, csrf2.RequestToken);
        var logoutResp = await client.SendAsync(logoutReq);
        Assert.Equal(HttpStatusCode.NoContent, logoutResp.StatusCode);

        // 8. Subsequent GET /api/auth/me & /api/auth/student-profile after logout -> 401
        var afterLogoutMe = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, afterLogoutMe.StatusCode);
        var afterLogoutProfile = await client.GetAsync("/api/auth/student-profile");
        Assert.Equal(HttpStatusCode.Unauthorized, afterLogoutProfile.StatusCode);
    }

    [Fact]
    public async Task Login_WithInvalidPasswordOrUnknownEmail_ShouldReturnUniform401AndLockoutAfterFailures()
    {
        var store = CreateSeededStore();
        using var client = CreateClient(store);
        var csrf = await FetchAntiforgeryAsync(client);

        // Unknown email
        using var unknownReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new { email = "nobody@dormitory.local", password = "WrongPassword123" })
        };
        unknownReq.Headers.Add(csrf.HeaderName, csrf.RequestToken);
        var unknownResp = await client.SendAsync(unknownReq);
        Assert.Equal(HttpStatusCode.Unauthorized, unknownResp.StatusCode);
        var unknownBody = await unknownResp.Content.ReadAsStringAsync();

        // Wrong password (and trigger 5 failed attempts lockout)
        string? wrongBody = null;
        for (var i = 0; i < 5; i++)
        {
            using var wrongReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new { email = "admin@dormitory.local", password = "WrongPassword123" })
            };
            wrongReq.Headers.Add(csrf.HeaderName, csrf.RequestToken);
            var wrongResp = await client.SendAsync(wrongReq);
            Assert.Equal(HttpStatusCode.Unauthorized, wrongResp.StatusCode);
            wrongBody = await wrongResp.Content.ReadAsStringAsync();
        }

        // Uniform errorCode prevents account enumeration
        Assert.Contains("INVALID_CREDENTIALS", unknownBody);
        Assert.Contains("INVALID_CREDENTIALS", wrongBody);

        // Even correct password is rejected while locked out (still uniform 401)
        using var lockedReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new { email = "admin@dormitory.local", password = "AdminPass123!" })
        };
        lockedReq.Headers.Add(csrf.HeaderName, csrf.RequestToken);
        var lockedResp = await client.SendAsync(lockedReq);
        Assert.Equal(HttpStatusCode.Unauthorized, lockedResp.StatusCode);
    }

    [Fact]
    public async Task Login_WhenUserHasZeroOrMultipleRoles_ShouldReturn403WithoutIssuingCookie()
    {
        var store = CreateSeededStore();
        using var client = CreateClient(store);
        var csrf = await FetchAntiforgeryAsync(client);

        using var loginReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new { email = "norole@dormitory.local", password = "NoRolePass123!" })
        };
        loginReq.Headers.Add(csrf.HeaderName, csrf.RequestToken);

        var resp = await client.SendAsync(loginReq);
        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
        var body = await resp.Content.ReadAsStringAsync();
        Assert.Contains("INVALID_ROLE_CONFIGURATION", body);

        if (resp.Headers.TryGetValues("Set-Cookie", out var cookies))
        {
            Assert.DoesNotContain(cookies, c => c.StartsWith("Dormitory.Auth=", StringComparison.Ordinal));
        }

        var meResp = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meResp.StatusCode);
    }

    [Fact]
    public async Task AdminUser_ShouldAccessRequireAdminProbe()
    {
        var store = CreateSeededStore();
        using var client = CreateClient(store);
        var csrf = await FetchAntiforgeryAsync(client);

        using var loginReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new { email = "admin@dormitory.local", password = "AdminPass123!" })
        };
        loginReq.Headers.Add(csrf.HeaderName, csrf.RequestToken);

        var loginResp = await client.SendAsync(loginReq);
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var adminProbe = await client.GetAsync("/api/test/auth-probe/admin");
        Assert.Equal(HttpStatusCode.OK, adminProbe.StatusCode);

        // Unlinked account gets 404 STUDENT_PROFILE_NOT_LINKED on /api/auth/student-profile
        var unlinkedProfileResp = await client.GetAsync("/api/auth/student-profile");
        Assert.Equal(HttpStatusCode.NotFound, unlinkedProfileResp.StatusCode);
        var unlinkedBody = await unlinkedProfileResp.Content.ReadAsStringAsync();
        Assert.Contains("STUDENT_PROFILE_NOT_LINKED", unlinkedBody);
    }

    private HttpClient CreateClient(InMemoryIdentityStore store)
    {
        return _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IUserStore<ApplicationUser>>();
                services.RemoveAll<IRoleStore<ApplicationRole>>();
                services.RemoveAll<IStudentProfileLookup>();

                services.AddSingleton<IUserStore<ApplicationUser>>(store);
                services.AddSingleton<IRoleStore<ApplicationRole>>(store);
                services.AddSingleton<IStudentProfileLookup>(store);

                services.AddControllers()
                    .AddApplicationPart(typeof(RoleProbeTestController).Assembly);
            });
        }).CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = true,
            BaseAddress = new Uri("https://localhost")
        });
    }

    private static async Task<AntiforgeryTokenPayload> FetchAntiforgeryAsync(HttpClient client)
    {
        var resp = await client.GetAsync("/api/antiforgery/token");
        resp.EnsureSuccessStatusCode();
        var payload = await resp.Content.ReadFromJsonAsync<AntiforgeryTokenPayload>();
        Assert.NotNull(payload);
        return payload;
    }

    private static InMemoryIdentityStore CreateSeededStore()
    {
        var store = new InMemoryIdentityStore();
        var hasher = new PasswordHasher<ApplicationUser>();

        store.SeedRole(SystemRoles.Admin);
        store.SeedRole(SystemRoles.Commandant);
        store.SeedRole(SystemRoles.Student);

        var admin = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "admin@dormitory.local",
            NormalizedUserName = "ADMIN@DORMITORY.LOCAL",
            Email = "admin@dormitory.local",
            NormalizedEmail = "ADMIN@DORMITORY.LOCAL",
            EmailConfirmed = true,
            FullName = "Системный Администратор",
            SecurityStamp = Guid.NewGuid().ToString("N"),
            IsActive = true
        };
        admin.PasswordHash = hasher.HashPassword(admin, "AdminPass123!");
        store.SeedUser(admin, [SystemRoles.Admin]);

        var studentUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "student@dormitory.local",
            NormalizedUserName = "STUDENT@DORMITORY.LOCAL",
            Email = "student@dormitory.local",
            NormalizedEmail = "STUDENT@DORMITORY.LOCAL",
            EmailConfirmed = true,
            FullName = "Иванов Иван",
            SecurityStamp = Guid.NewGuid().ToString("N"),
            IsActive = true
        };
        studentUser.PasswordHash = hasher.HashPassword(studentUser, "StudentPass123!");
        store.SeedUser(studentUser, [SystemRoles.Student], linkedStudentId: 101);

        var noRoleUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "norole@dormitory.local",
            NormalizedUserName = "NOROLE@DORMITORY.LOCAL",
            Email = "norole@dormitory.local",
            NormalizedEmail = "NOROLE@DORMITORY.LOCAL",
            EmailConfirmed = true,
            FullName = "Без Роли",
            SecurityStamp = Guid.NewGuid().ToString("N"),
            IsActive = true
        };
        noRoleUser.PasswordHash = hasher.HashPassword(noRoleUser, "NoRolePass123!");
        store.SeedUser(noRoleUser, []);

        return store;
    }

    private sealed record AntiforgeryTokenPayload(string HeaderName, string RequestToken);

    private sealed class InMemoryIdentityStore :
        IUserPasswordStore<ApplicationUser>,
        IUserEmailStore<ApplicationUser>,
        IUserRoleStore<ApplicationUser>,
        IUserLockoutStore<ApplicationUser>,
        IUserSecurityStampStore<ApplicationUser>,
        IRoleStore<ApplicationRole>,
        IStudentProfileLookup
    {
        private readonly List<ApplicationUser> _users = [];
        private readonly List<ApplicationRole> _roles = [];
        private readonly Dictionary<Guid, List<string>> _userRoles = [];
        private readonly Dictionary<Guid, int> _studentLinks = [];

        public void SeedRole(string roleName)
        {
            _roles.Add(new ApplicationRole(roleName)
            {
                NormalizedName = roleName.ToUpperInvariant()
            });
        }

        public void SeedUser(ApplicationUser user, IEnumerable<string> roles, int? linkedStudentId = null)
        {
            _users.Add(user);
            _userRoles[user.Id] = [.. roles];
            if (linkedStudentId.HasValue)
            {
                _studentLinks[user.Id] = linkedStudentId.Value;
            }
        }

        public Task<int?> FindActiveStudentIdByUserIdAsync(Guid userId, CancellationToken cancellationToken = default)
            => Task.FromResult(_studentLinks.TryGetValue(userId, out var id) ? (int?)id : null);

        public Task<StudentProfileResponse?> FindActiveStudentProfileByUserIdAsync(
            Guid userId,
            CancellationToken cancellationToken = default)
        {
            if (!_studentLinks.TryGetValue(userId, out var studentId))
            {
                return Task.FromResult<StudentProfileResponse?>(null);
            }

            return Task.FromResult<StudentProfileResponse?>(new StudentProfileResponse(
                Id: studentId,
                FullName: "Каримов Алишер Рустамович",
                Faculty: "Программная инженерия",
                Course: 3,
                PassportData: "4518 789123",
                Phone: "+992 (918) 43-21-00",
                Status: "Проживает",
                Gender: "мужской",
                AvatarUrl: null,
                RoomId: 14,
                RoomNumber: "204Б",
                Block: "Корпус Б",
                Floor: 2,
                SettlementDate: "2024-09-01"));
        }

        public Task<IdentityResult> CreateAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users.Add(user);
            _userRoles.TryAdd(user.Id, []);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> UpdateAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(IdentityResult.Success);

        public Task<IdentityResult> DeleteAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            _users.Remove(user);
            _userRoles.Remove(user.Id);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<ApplicationUser?> FindByIdAsync(string userId, CancellationToken cancellationToken)
            => Task.FromResult(Guid.TryParse(userId, out var guid)
                ? _users.FirstOrDefault(u => u.Id == guid)
                : null);

        public Task<ApplicationUser?> FindByNameAsync(string normalizedUserName, CancellationToken cancellationToken)
            => Task.FromResult(_users.FirstOrDefault(u => string.Equals(u.NormalizedUserName, normalizedUserName, StringComparison.Ordinal)));

        public Task<ApplicationUser?> FindByEmailAsync(string normalizedEmail, CancellationToken cancellationToken)
            => Task.FromResult(_users.FirstOrDefault(u => string.Equals(u.NormalizedEmail, normalizedEmail, StringComparison.Ordinal)));

        public Task<string?> GetUserNameAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.UserName);

        public Task<string> GetUserIdAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.Id.ToString());

        public Task SetUserNameAsync(ApplicationUser user, string? userName, CancellationToken cancellationToken)
        {
            user.UserName = userName;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedUserNameAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.NormalizedUserName);

        public Task SetNormalizedUserNameAsync(ApplicationUser user, string? normalizedName, CancellationToken cancellationToken)
        {
            user.NormalizedUserName = normalizedName;
            return Task.CompletedTask;
        }

        public Task SetPasswordHashAsync(ApplicationUser user, string? passwordHash, CancellationToken cancellationToken)
        {
            user.PasswordHash = passwordHash;
            return Task.CompletedTask;
        }

        public Task<string?> GetPasswordHashAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.PasswordHash);

        public Task<bool> HasPasswordAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(!string.IsNullOrEmpty(user.PasswordHash));

        public Task SetEmailAsync(ApplicationUser user, string? email, CancellationToken cancellationToken)
        {
            user.Email = email;
            return Task.CompletedTask;
        }

        public Task<string?> GetEmailAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.Email);

        public Task<bool> GetEmailConfirmedAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.EmailConfirmed);

        public Task SetEmailConfirmedAsync(ApplicationUser user, bool confirmed, CancellationToken cancellationToken)
        {
            user.EmailConfirmed = confirmed;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedEmailAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.NormalizedEmail);

        public Task SetNormalizedEmailAsync(ApplicationUser user, string? normalizedEmail, CancellationToken cancellationToken)
        {
            user.NormalizedEmail = normalizedEmail;
            return Task.CompletedTask;
        }

        public Task AddToRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
        {
            var list = _userRoles.GetValueOrDefault(user.Id) ?? [];
            if (!list.Contains(roleName, StringComparer.OrdinalIgnoreCase))
            {
                list.Add(roleName);
            }
            _userRoles[user.Id] = list;
            return Task.CompletedTask;
        }

        public Task RemoveFromRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
        {
            if (_userRoles.TryGetValue(user.Id, out var list))
            {
                list.RemoveAll(r => string.Equals(r, roleName, StringComparison.OrdinalIgnoreCase));
            }
            return Task.CompletedTask;
        }

        public Task<IList<string>> GetRolesAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult<IList<string>>(_userRoles.TryGetValue(user.Id, out var list) ? [.. list] : []);

        public Task<bool> IsInRoleAsync(ApplicationUser user, string roleName, CancellationToken cancellationToken)
            => Task.FromResult(_userRoles.TryGetValue(user.Id, out var list) && list.Contains(roleName, StringComparer.OrdinalIgnoreCase));

        public Task<IList<ApplicationUser>> GetUsersInRoleAsync(string roleName, CancellationToken cancellationToken)
            => Task.FromResult<IList<ApplicationUser>>(_users.Where(u => _userRoles.GetValueOrDefault(u.Id)?.Contains(roleName, StringComparer.OrdinalIgnoreCase) == true).ToList());

        public Task<DateTimeOffset?> GetLockoutEndDateAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.LockoutEnd);

        public Task SetLockoutEndDateAsync(ApplicationUser user, DateTimeOffset? lockoutEnd, CancellationToken cancellationToken)
        {
            user.LockoutEnd = lockoutEnd;
            return Task.CompletedTask;
        }

        public Task<int> IncrementAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            user.AccessFailedCount++;
            return Task.FromResult(user.AccessFailedCount);
        }

        public Task ResetAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            user.AccessFailedCount = 0;
            return Task.CompletedTask;
        }

        public Task<int> GetAccessFailedCountAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.AccessFailedCount);

        public Task<bool> GetLockoutEnabledAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(true);

        public Task SetLockoutEnabledAsync(ApplicationUser user, bool enabled, CancellationToken cancellationToken)
        {
            user.LockoutEnabled = enabled;
            return Task.CompletedTask;
        }

        public Task SetSecurityStampAsync(ApplicationUser user, string stamp, CancellationToken cancellationToken)
        {
            user.SecurityStamp = stamp;
            return Task.CompletedTask;
        }

        public Task<string?> GetSecurityStampAsync(ApplicationUser user, CancellationToken cancellationToken)
            => Task.FromResult(user.SecurityStamp);

        public Task<IdentityResult> CreateAsync(ApplicationRole role, CancellationToken cancellationToken)
        {
            _roles.Add(role);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<IdentityResult> UpdateAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(IdentityResult.Success);

        public Task<IdentityResult> DeleteAsync(ApplicationRole role, CancellationToken cancellationToken)
        {
            _roles.Remove(role);
            return Task.FromResult(IdentityResult.Success);
        }

        public Task<string> GetRoleIdAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.Id.ToString());

        public Task<string?> GetRoleNameAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.Name);

        public Task SetRoleNameAsync(ApplicationRole role, string? roleName, CancellationToken cancellationToken)
        {
            role.Name = roleName;
            return Task.CompletedTask;
        }

        public Task<string?> GetNormalizedRoleNameAsync(ApplicationRole role, CancellationToken cancellationToken)
            => Task.FromResult(role.NormalizedName);

        public Task SetNormalizedRoleNameAsync(ApplicationRole role, string? normalizedName, CancellationToken cancellationToken)
        {
            role.NormalizedName = normalizedName;
            return Task.CompletedTask;
        }

        Task<ApplicationRole?> IRoleStore<ApplicationRole>.FindByIdAsync(string roleId, CancellationToken cancellationToken)
            => Task.FromResult(_roles.FirstOrDefault(r => r.Id.ToString() == roleId));

        Task<ApplicationRole?> IRoleStore<ApplicationRole>.FindByNameAsync(string normalizedRoleName, CancellationToken cancellationToken)
            => Task.FromResult(_roles.FirstOrDefault(r => string.Equals(r.NormalizedName, normalizedRoleName, StringComparison.Ordinal)));

        public void Dispose()
        {
        }
    }
}

[ApiController]
[Route("api/test/auth-probe")]
public sealed class RoleProbeTestController : ControllerBase
{
    [HttpGet("admin")]
    [Authorize(Policy = "RequireAdmin")]
    public IActionResult AdminOnly() => Ok(new { ok = true, role = User.FindFirstValue(ClaimTypes.Role) });

    [HttpGet("student")]
    [Authorize(Policy = "RequireStudent")]
    public IActionResult StudentOnly() => Ok(new { ok = true, role = User.FindFirstValue(ClaimTypes.Role) });
}
