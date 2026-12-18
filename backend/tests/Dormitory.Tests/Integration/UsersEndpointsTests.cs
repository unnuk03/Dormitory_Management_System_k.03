using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dormitory.Application.Auth.Models;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Users.Models;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Identity;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Dormitory.Tests.Integration;

public sealed class UsersEndpointsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly WebApplicationFactory<Program> _factory;

    public UsersEndpointsTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Admin_CreateCommandantAndStudentWithoutProfile_ShouldCreateUsersAndAllowLogin()
    {
        using var app = CreateTestApp(nameof(Admin_CreateCommandantAndStudentWithoutProfile_ShouldCreateUsersAndAllowLogin));
        using var adminClient = CreateHttpsClient(app);

        await LoginAsAsync(adminClient, "admin@dormitory.local", "AdminPass123");

        // 1. Создание коменданта
        var csrf1 = await FetchAntiforgeryAsync(adminClient);
        using var createCmdReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Анна Васильевна Соколова",
            UserName = "komendant",
            Email = "komendant@dorm.univ.ru",
            Password = "CommandantPass123",
            Role = SystemRoles.Commandant,
            Phone = "+992 (92) 777-12-34",
            Office = "Кабинет коменданта (1 этаж)",
            OfficeHours = "Пн–Сб: 09:00 – 18:00"
        }, csrf1);

        var createCmdResp = await adminClient.SendAsync(createCmdReq);
        Assert.Equal(HttpStatusCode.Created, createCmdResp.StatusCode);

        var rawCmdBody = await createCmdResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("passwordHash", rawCmdBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("CommandantPass123", rawCmdBody, StringComparison.OrdinalIgnoreCase);

        var createdCmd = JsonSerializer.Deserialize<CreateUserResponse>(rawCmdBody, JsonOptions);
        Assert.NotNull(createdCmd);
        Assert.Equal("komendant", createdCmd.User.UserName);
        Assert.Equal("komendant@dorm.univ.ru", createdCmd.User.Email);
        Assert.Equal(SystemRoles.Commandant, createdCmd.User.Role);
        Assert.Null(createdCmd.Warning);

        // 2. Создание студента при отсутствии записей Student в PostgreSQL -> создаётся без фиктивной привязки + предупреждение
        var csrf2 = await FetchAntiforgeryAsync(adminClient);
        using var createStudentReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Алишер Каримов",
            UserName = "alisher",
            Email = "alisher.karimov@student.univ.ru",
            Password = "StudentPass123",
            Role = SystemRoles.Student,
            Phone = "+992 (918) 43-21-00"
        }, csrf2);

        var createStudentResp = await adminClient.SendAsync(createStudentReq);
        Assert.Equal(HttpStatusCode.Created, createStudentResp.StatusCode);
        var createdStudent = await createStudentResp.Content.ReadFromJsonAsync<CreateUserResponse>(JsonOptions);
        Assert.NotNull(createdStudent);
        Assert.Equal(SystemRoles.Student, createdStudent.User.Role);
        Assert.Null(createdStudent.User.StudentId);
        Assert.False(string.IsNullOrWhiteSpace(createdStudent.Warning));

        // 3. Проверка списка пользователей администратором
        var listResp = await adminClient.GetAsync("/api/users");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var users = await listResp.Content.ReadFromJsonAsync<List<UserResponse>>(JsonOptions);
        Assert.NotNull(users);
        Assert.Contains(users, u => u.Email == "komendant@dorm.univ.ru" && u.Role == SystemRoles.Commandant);
        Assert.Contains(users, u => u.Email == "alisher.karimov@student.univ.ru" && u.Role == SystemRoles.Student);

        // 4. Вход под созданным комендантом и проверка отказа доступа к /api/users
        using var cmdClient = CreateHttpsClient(app);
        var cmdLogin = await LoginAndReturnMeAsync(cmdClient, "komendant@dorm.univ.ru", "CommandantPass123");
        Assert.Equal(SystemRoles.Commandant, cmdLogin.Role);
        Assert.Equal("Анна Васильевна Соколова", cmdLogin.FullName);

        var cmdUsersForbidden = await cmdClient.GetAsync("/api/users");
        Assert.Equal(HttpStatusCode.Forbidden, cmdUsersForbidden.StatusCode);

        // 5. Вход под созданным студентом и проверка отказа доступа к /api/users
        using var studentClient = CreateHttpsClient(app);
        var studentLogin = await LoginAndReturnMeAsync(studentClient, "alisher.karimov@student.univ.ru", "StudentPass123");
        Assert.Equal(SystemRoles.Student, studentLogin.Role);
        Assert.Null(studentLogin.StudentId);

        var studentUsersForbidden = await studentClient.GetAsync("/api/users");
        Assert.Equal(HttpStatusCode.Forbidden, studentUsersForbidden.StatusCode);
    }

    [Fact]
    public async Task Admin_CreateStudentWithExistingPostgresProfile_ShouldLinkStudentAndExposeInLogin()
    {
        using var app = CreateTestApp(
            nameof(Admin_CreateStudentWithExistingPostgresProfile_ShouldLinkStudentAndExposeInLogin),
            seedSampleStudent: true,
            out var seededStudentId);

        using var adminClient = CreateHttpsClient(app);
        await LoginAsAsync(adminClient, "admin@dormitory.local", "AdminPass123");

        // 1. Список свободных студентов содержит тестовую запись
        var availBeforeResp = await adminClient.GetAsync("/api/users/available-students");
        Assert.Equal(HttpStatusCode.OK, availBeforeResp.StatusCode);
        var availBefore = await availBeforeResp.Content.ReadFromJsonAsync<List<AvailableStudentOptionResponse>>(JsonOptions);
        Assert.NotNull(availBefore);
        Assert.Contains(availBefore, s => s.Id == seededStudentId);

        // 2. Создаём учётную запись студента с привязкой к Student
        var csrf = await FetchAntiforgeryAsync(adminClient);
        using var createReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Дмитриева София Романовна",
            UserName = "sofia",
            Email = "sofia.dmitrieva@student.univ.ru",
            Password = "StudentPass123",
            Role = SystemRoles.Student,
            StudentId = seededStudentId
        }, csrf);

        var createResp = await adminClient.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<CreateUserResponse>(JsonOptions);
        Assert.NotNull(created);
        Assert.Equal(seededStudentId, created.User.StudentId);
        Assert.Null(created.Warning);

        // 3. После привязки студент больше не числится в свободных
        var availAfterResp = await adminClient.GetAsync("/api/users/available-students");
        Assert.Equal(HttpStatusCode.OK, availAfterResp.StatusCode);
        var availAfter = await availAfterResp.Content.ReadFromJsonAsync<List<AvailableStudentOptionResponse>>(JsonOptions);
        Assert.NotNull(availAfter);
        Assert.DoesNotContain(availAfter, s => s.Id == seededStudentId);

        // 4. Вход студентом возвращает привязанный StudentId
        using var studentClient = CreateHttpsClient(app);
        var studentMe = await LoginAndReturnMeAsync(studentClient, "sofia.dmitrieva@student.univ.ru", "StudentPass123");
        Assert.Equal(SystemRoles.Student, studentMe.Role);
        Assert.Equal(seededStudentId, studentMe.StudentId);
    }

    [Fact]
    public async Task Admin_UpdateRoleAndSelfDemotionGuard_ShouldWorkAndProtectCurrentAdmin()
    {
        using var app = CreateTestApp(nameof(Admin_UpdateRoleAndSelfDemotionGuard_ShouldWorkAndProtectCurrentAdmin));
        using var adminClient = CreateHttpsClient(app);

        var adminMe = await LoginAndReturnMeAsync(adminClient, "admin@dormitory.local", "AdminPass123");

        // Создаём пользователя с ролью Student
        var csrf1 = await FetchAntiforgeryAsync(adminClient);
        using var createReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Петров Сергей Иванович",
            UserName = "petrov",
            Email = "petrov@dorm.univ.ru",
            Password = "UserPass123",
            Role = SystemRoles.Student
        }, csrf1);
        var createResp = await adminClient.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<CreateUserResponse>(JsonOptions);
        Assert.NotNull(created);

        // Меняем роль на Commandant
        var csrf2 = await FetchAntiforgeryAsync(adminClient);
        using var patchReq = CreateJsonRequest(
            HttpMethod.Patch,
            $"/api/users/{created.User.Id}/role",
            new UpdateUserRoleRequest { Role = SystemRoles.Commandant },
            csrf2);
        var patchResp = await adminClient.SendAsync(patchReq);
        Assert.Equal(HttpStatusCode.OK, patchResp.StatusCode);
        var updated = await patchResp.Content.ReadFromJsonAsync<UserResponse>(JsonOptions);
        Assert.NotNull(updated);
        Assert.Equal(SystemRoles.Commandant, updated.Role);

        // Проверяем, что пользователь входит уже с новой ролью Commandant
        using var promotedClient = CreateHttpsClient(app);
        var promotedMe = await LoginAndReturnMeAsync(promotedClient, "petrov@dorm.univ.ru", "UserPass123");
        Assert.Equal(SystemRoles.Commandant, promotedMe.Role);

        // Администратор НЕ может снять роль Admin с самого себя
        var csrf3 = await FetchAntiforgeryAsync(adminClient);
        using var selfDemoteReq = CreateJsonRequest(
            HttpMethod.Patch,
            $"/api/users/{adminMe.Id}/role",
            new UpdateUserRoleRequest { Role = SystemRoles.Commandant },
            csrf3);
        var selfDemoteResp = await adminClient.SendAsync(selfDemoteReq);
        Assert.Equal(HttpStatusCode.BadRequest, selfDemoteResp.StatusCode);
        var body = await selfDemoteResp.Content.ReadAsStringAsync();
        Assert.Contains("CANNOT_DEMOTE_SELF", body);
    }

    [Fact]
    public async Task CreateUser_ValidationDuplicatesAndAccessControl_ShouldReturnExpectedProblemDetails()
    {
        using var app = CreateTestApp(nameof(CreateUser_ValidationDuplicatesAndAccessControl_ShouldReturnExpectedProblemDetails));

        // 1. Неавторизованный запрос -> 401
        using var anonClient = CreateHttpsClient(app);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonClient.GetAsync("/api/users")).StatusCode);

        // 2. Администратор проверяет валидацию, дубликаты и CSRF
        using var adminClient = CreateHttpsClient(app);
        await LoginAsAsync(adminClient, "admin@dormitory.local", "AdminPass123");

        // Без CSRF -> 400 CSRF_VALIDATION_FAILED
        var noCsrfResp = await adminClient.PostAsJsonAsync("/api/users", new CreateUserRequest
        {
            FullName = "Тестов Тест",
            UserName = "nocsrf",
            Email = "nocsrf@dorm.univ.ru",
            Password = "UserPass123",
            Role = SystemRoles.Commandant
        });
        Assert.Equal(HttpStatusCode.BadRequest, noCsrfResp.StatusCode);
        Assert.Contains("CSRF_VALIDATION_FAILED", await noCsrfResp.Content.ReadAsStringAsync());

        // Дубликат Email -> 409 EMAIL_CONFLICT
        var csrf = await FetchAntiforgeryAsync(adminClient);
        using var dupEmailReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Другой Пользователь",
            UserName = "another_login",
            Email = "admin@dormitory.local",
            Password = "UserPass123",
            Role = SystemRoles.Commandant
        }, csrf);
        var dupEmailResp = await adminClient.SendAsync(dupEmailReq);
        Assert.Equal(HttpStatusCode.Conflict, dupEmailResp.StatusCode);
        Assert.Contains("EMAIL_CONFLICT", await dupEmailResp.Content.ReadAsStringAsync());

        // Дубликат логина -> 409 USERNAME_CONFLICT
        using var dupLoginReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Ещё Пользователь",
            UserName = "admin@dormitory.local",
            Email = "unique@dorm.univ.ru",
            Password = "UserPass123",
            Role = SystemRoles.Commandant
        }, csrf);
        var dupLoginResp = await adminClient.SendAsync(dupLoginReq);
        Assert.Equal(HttpStatusCode.Conflict, dupLoginResp.StatusCode);
        Assert.Contains("USERNAME_CONFLICT", await dupLoginResp.Content.ReadAsStringAsync());

        // Слабый пароль -> 400
        using var weakPassReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Слабый Пароль",
            UserName = "weakpass",
            Email = "weakpass@dorm.univ.ru",
            Password = "weakpassword",
            Role = SystemRoles.Commandant
        }, csrf);
        var weakPassResp = await adminClient.SendAsync(weakPassReq);
        Assert.Equal(HttpStatusCode.BadRequest, weakPassResp.StatusCode);

        // Недопустимая роль -> 400 INVALID_ROLE
        using var badRoleReq = CreateJsonRequest(HttpMethod.Post, "/api/users", new CreateUserRequest
        {
            FullName = "Мастер",
            UserName = "master_user",
            Email = "master@dorm.univ.ru",
            Password = "UserPass123",
            Role = "Master"
        }, csrf);
        var badRoleResp = await adminClient.SendAsync(badRoleReq);
        Assert.Equal(HttpStatusCode.BadRequest, badRoleResp.StatusCode);
        Assert.Contains("INVALID_ROLE", await badRoleResp.Content.ReadAsStringAsync());
    }

    private WebApplicationFactory<Program> CreateTestApp(string testName)
        => CreateTestApp(testName, seedSampleStudent: false, out _);

    private WebApplicationFactory<Program> CreateTestApp(
        string testName,
        bool seedSampleStudent,
        out int seededStudentId)
    {
        var isolatedDbName = $"dorm_users_test_{testName}_{Guid.NewGuid():N}";
        seededStudentId = 0;

        var app = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<DormitoryDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<DormitoryDbContext>>();
                services.AddDbContext<DormitoryDbContext>(options =>
                    options.UseInMemoryDatabase(isolatedDbName));
            });
        });

        using var scope = app.Services.CreateScope();
        var sp = scope.ServiceProvider;
        var roleInitializer = sp.GetRequiredService<IRoleInitializer>();
        roleInitializer.InitializeAsync().GetAwaiter().GetResult();

        var userManager = sp.GetRequiredService<UserManager<ApplicationUser>>();
        SeedAdminUserAsync(userManager, "admin@dormitory.local", "AdminPass123", "Тест Администратор")
            .GetAwaiter()
            .GetResult();

        if (seedSampleStudent)
        {
            var db = sp.GetRequiredService<DormitoryDbContext>();
            var faculty = new Faculty("IST", "Информационные системы и технологии");
            db.Faculties.Add(faculty);
            db.SaveChanges();

            var student = new Student(
                fullName: "Дмитриева София Романовна",
                faculty: faculty,
                course: 2,
                passportData: "ENC_SAMPLE_DATA",
                passportHash: "SAMPLE_HASH_SOFIA_106",
                phone: "+992 (92) 555-99-88",
                status: "Проживает",
                gender: "женский",
                createdAt: DateTimeOffset.UtcNow);
            db.Students.Add(student);
            db.SaveChanges();
            seededStudentId = student.Id;
        }

        return app;
    }

    private static async Task SeedAdminUserAsync(
        UserManager<ApplicationUser> userManager,
        string email,
        string password,
        string fullName)
    {
        if (await userManager.FindByEmailAsync(email) is not null)
        {
            return;
        }

        var admin = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var created = await userManager.CreateAsync(admin, password);
        if (!created.Succeeded)
        {
            throw new InvalidOperationException(string.Join("; ", created.Errors.Select(e => e.Description)));
        }

        var roleAssigned = await userManager.AddToRoleAsync(admin, SystemRoles.Admin);
        if (!roleAssigned.Succeeded)
        {
            throw new InvalidOperationException(string.Join("; ", roleAssigned.Errors.Select(e => e.Description)));
        }
    }

    private static HttpClient CreateHttpsClient(WebApplicationFactory<Program> app)
        => app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = true,
            BaseAddress = new Uri("https://localhost")
        });

    private static async Task LoginAsAsync(HttpClient client, string email, string password)
    {
        var csrf = await FetchAntiforgeryAsync(client);
        using var req = CreateJsonRequest(HttpMethod.Post, "/api/auth/login", new
        {
            email,
            password
        }, csrf);

        var resp = await client.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    private static async Task<AuthenticatedUserResponse> LoginAndReturnMeAsync(
        HttpClient client,
        string email,
        string password)
    {
        await LoginAsAsync(client, email, password);
        var meResp = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);
        var me = await meResp.Content.ReadFromJsonAsync<AuthenticatedUserResponse>(JsonOptions);
        Assert.NotNull(me);
        return me;
    }

    private static HttpRequestMessage CreateJsonRequest<T>(
        HttpMethod method,
        string url,
        T? body,
        AntiforgeryDto csrf)
    {
        var req = new HttpRequestMessage(method, url);
        if (body is not null)
        {
            req.Content = JsonContent.Create(body);
        }

        req.Headers.Add(csrf.HeaderName, csrf.RequestToken);
        return req;
    }

    private static async Task<AntiforgeryDto> FetchAntiforgeryAsync(HttpClient client)
    {
        var resp = await client.GetAsync("/api/antiforgery/token");
        resp.EnsureSuccessStatusCode();
        var dto = await resp.Content.ReadFromJsonAsync<AntiforgeryDto>(JsonOptions);
        Assert.NotNull(dto);
        return dto;
    }

    private sealed record AntiforgeryDto(string HeaderName, string RequestToken);
}
