using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Rooms.Models;
using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Identity;
using Dormitory.Domain.Rooms;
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

public sealed class BlocksAndRoomsEndpointsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly WebApplicationFactory<Program> _factory;

    public BlocksAndRoomsEndpointsTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Blocks_GetListGetByIdCreateUpdateRenameArchiveRestore_ShouldWorkAndEnforceFloorRule()
    {
        using var app = CreateTestApp(nameof(Blocks_GetListGetByIdCreateUpdateRenameArchiveRestore_ShouldWorkAndEnforceFloorRule), out _);
        using var client = CreateHttpsClient(app);

        await LoginAsAsync(client, "admin@dormitory.local", "AdminPass123");

        // 1. Получение списка корпусов
        var listResp = await client.GetAsync("/api/blocks");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var blocks = await listResp.Content.ReadFromJsonAsync<List<DormitoryBlockResponse>>(JsonOptions);
        Assert.NotNull(blocks);
        Assert.Equal(2, blocks.Count);
        Assert.Contains(blocks, b => b.Name == "Корпус А" && b.FloorsCount == 5 && b.LivingRoomsCount == 40);
        Assert.Contains(blocks, b => b.Name == "Корпус Б" && b.FloorsCount == 4 && b.LivingRoomsCount == 30);

        var blockA = blocks.First(b => b.Name == "Корпус А");

        // 2. Получение корпуса по ID (+ 404 для несуществующего)
        var byIdResp = await client.GetAsync($"/api/blocks/{blockA.Id}");
        Assert.Equal(HttpStatusCode.OK, byIdResp.StatusCode);
        var blockADetail = await byIdResp.Content.ReadFromJsonAsync<DormitoryBlockResponse>(JsonOptions);
        Assert.NotNull(blockADetail);
        Assert.Equal("A", blockADetail.Code);
        Assert.Equal(6, blockADetail.ServiceRoomsCount);

        var missingResp = await client.GetAsync("/api/blocks/99999");
        Assert.Equal(HttpStatusCode.NotFound, missingResp.StatusCode);

        // 3. Создание нового корпуса
        var csrf1 = await FetchAntiforgeryAsync(client);
        using var createReq = CreateJsonRequest(HttpMethod.Post, "/api/blocks", new CreateDormitoryBlockRequest
        {
            Code = "C",
            Name = "Корпус В",
            RoomSuffix = "В",
            FloorsCount = 3,
            LivingRoomsPerFloor = 8,
            HasElevator = false
        }, csrf1);
        var createResp = await client.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var createdBlock = await createResp.Content.ReadFromJsonAsync<DormitoryBlockResponse>(JsonOptions);
        Assert.NotNull(createdBlock);
        Assert.Equal("Корпус В", createdBlock.Name);
        Assert.Equal((short)3, createdBlock.FloorsCount);

        // Добавляем жилую комнату на 3-й этаж Корпуса В
        var csrf2 = await FetchAntiforgeryAsync(client);
        using var room301Req = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = createdBlock.Id,
            RoomNumber = "301В",
            Floor = 3,
            IsServiceRoom = false,
            Capacity = 2,
            RoomType = "Комфорт",
            GenderPreference = "любой"
        }, csrf2);
        var room301Resp = await client.SendAsync(room301Req);
        Assert.Equal(HttpStatusCode.Created, room301Resp.StatusCode);

        // 4. Невозможность уменьшения этажности при наличии активных комнат на удаляемых этажах
        var csrf3 = await FetchAntiforgeryAsync(client);
        using var shrinkFailReq = CreateJsonRequest(HttpMethod.Put, $"/api/blocks/{createdBlock.Id}", new UpdateDormitoryBlockRequest
        {
            Name = "Корпус В",
            RoomSuffix = "В",
            FloorsCount = 2,
            LivingRoomsPerFloor = 8,
            HasElevator = false
        }, csrf3);
        var shrinkFailResp = await client.SendAsync(shrinkFailReq);
        Assert.Equal(HttpStatusCode.Conflict, shrinkFailResp.StatusCode);

        // 5. Изменение корпуса: повышение этажности и переименование синхронизирует название корпуса в комнатах
        var csrf4 = await FetchAntiforgeryAsync(client);
        using var updateReq = CreateJsonRequest(HttpMethod.Put, $"/api/blocks/{createdBlock.Id}", new UpdateDormitoryBlockRequest
        {
            Name = "Корпус Вега",
            RoomSuffix = "ВГ",
            FloorsCount = 4,
            LivingRoomsPerFloor = 10,
            HasElevator = true
        }, csrf4);
        var updateResp = await client.SendAsync(updateReq);
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);
        var updatedBlock = await updateResp.Content.ReadFromJsonAsync<DormitoryBlockResponse>(JsonOptions);
        Assert.NotNull(updatedBlock);
        Assert.Equal("Корпус Вега", updatedBlock.Name);
        Assert.Equal((short)4, updatedBlock.FloorsCount);

        var roomsInUpdatedBlockResp = await client.GetAsync($"/api/rooms?blockId={createdBlock.Id}");
        var roomsInUpdatedBlock = await roomsInUpdatedBlockResp.Content.ReadFromJsonAsync<List<RoomResponse>>(JsonOptions);
        Assert.NotNull(roomsInUpdatedBlock);
        Assert.All(roomsInUpdatedBlock, r => Assert.Equal("Корпус Вега", r.Block));

        // 6. Архивирование и восстановление корпуса сохраняют связанные комнаты
        var csrf5 = await FetchAntiforgeryAsync(client);
        using var archiveReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/blocks/{createdBlock.Id}/archive", null, csrf5);
        var archiveResp = await client.SendAsync(archiveReq);
        Assert.Equal(HttpStatusCode.OK, archiveResp.StatusCode);
        var archivedBlock = await archiveResp.Content.ReadFromJsonAsync<DormitoryBlockResponse>(JsonOptions);
        Assert.NotNull(archivedBlock);
        Assert.False(archivedBlock.IsActive);
        Assert.Equal(1, archivedBlock.LivingRoomsCount);

        var csrf6 = await FetchAntiforgeryAsync(client);
        using var restoreReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/blocks/{createdBlock.Id}/restore", null, csrf6);
        var restoreResp = await client.SendAsync(restoreReq);
        Assert.Equal(HttpStatusCode.OK, restoreResp.StatusCode);
        var restoredBlock = await restoreResp.Content.ReadFromJsonAsync<DormitoryBlockResponse>(JsonOptions);
        Assert.NotNull(restoredBlock);
        Assert.True(restoredBlock.IsActive);
    }

    [Fact]
    public async Task Rooms_GetFilterCreateLivingAndService_ShouldRespectAllBusinessRules()
    {
        using var app = CreateTestApp(nameof(Rooms_GetFilterCreateLivingAndService_ShouldRespectAllBusinessRules), out _);
        using var client = CreateHttpsClient(app);

        await LoginAsAsync(client, "commandant@dormitory.local", "CommandantPass123");

        // 1. Получение типов служебных помещений
        var serviceTypesResp = await client.GetAsync("/api/room-service-types");
        Assert.Equal(HttpStatusCode.OK, serviceTypesResp.StatusCode);
        var serviceTypes = await serviceTypesResp.Content.ReadFromJsonAsync<List<RoomServiceTypeResponse>>(JsonOptions);
        Assert.NotNull(serviceTypes);
        Assert.Equal(7, serviceTypes.Count);
        var kitchenType = serviceTypes.First(t => t.Code == RoomServiceType.KitchenCode);
        var officeType = serviceTypes.First(t => t.Code == RoomServiceType.CommandantOfficeCode);
        Assert.True(kitchenType.CanBeAssignedForStudentDuty);
        Assert.False(officeType.CanBeAssignedForStudentDuty);

        var blocks = await (await client.GetAsync("/api/blocks")).Content.ReadFromJsonAsync<List<DormitoryBlockResponse>>(JsonOptions);
        Assert.NotNull(blocks);
        var blockB = blocks.First(b => b.Name == "Корпус Б");

        // 2. Получение и фильтрация списка комнат
        var allRoomsResp = await client.GetAsync("/api/rooms");
        Assert.Equal(HttpStatusCode.OK, allRoomsResp.StatusCode);
        var allRooms = await allRoomsResp.Content.ReadFromJsonAsync<List<RoomResponse>>(JsonOptions);
        Assert.NotNull(allRooms);
        Assert.Equal(82, allRooms.Count);

        var filteredResp = await client.GetAsync($"/api/rooms?blockId={blockB.Id}&floor=2&isServiceRoom=false&roomType=Комфорт&isArchived=false");
        Assert.Equal(HttpStatusCode.OK, filteredResp.StatusCode);
        var filteredRooms = await filteredResp.Content.ReadFromJsonAsync<List<RoomResponse>>(JsonOptions);
        Assert.NotNull(filteredRooms);
        Assert.Equal(2, filteredRooms.Count);
        Assert.All(filteredRooms, r =>
        {
            Assert.Equal(blockB.Id, r.BlockId);
            Assert.Equal((short)2, r.Floor);
            Assert.False(r.IsServiceRoom);
            Assert.Equal("Комфорт", r.RoomType);
            Assert.False(r.IsArchived);
        });

        // 3. Создание жилой комнаты
        var csrf1 = await FetchAntiforgeryAsync(client);
        using var createLivingReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "211Б",
            Floor = 2,
            IsServiceRoom = false,
            Capacity = 3,
            GenderPreference = "женский",
            RoomType = "Стандарт",
            HasBalcony = true,
            Notes = "Новая жилая комната",
            Equipment = [new RoomEquipmentItemRequest { ItemName = "Кровать", Quantity = 3 }]
        }, csrf1);
        var createLivingResp = await client.SendAsync(createLivingReq);
        Assert.Equal(HttpStatusCode.Created, createLivingResp.StatusCode);
        var createdLiving = await createLivingResp.Content.ReadFromJsonAsync<RoomResponse>(JsonOptions);
        Assert.NotNull(createdLiving);
        Assert.Equal("211Б", createdLiving.RoomNumber);
        Assert.Equal((short)3, createdLiving.Capacity);
        Assert.Equal(3, createdLiving.FreeSpaces);
        Assert.Single(createdLiving.Equipment);

        // 4. Создание служебной комнаты (вместимость 0, тип обязателен)
        var csrf2 = await FetchAntiforgeryAsync(client);
        using var createServiceReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "Буфет 2Э (Б)",
            Floor = 2,
            IsServiceRoom = true,
            Capacity = 0,
            ServiceTypeId = kitchenType.Id,
            OperatingHours = "08:00 – 22:00",
            StatusNotes = "Дополнительная кухня 2-го этажа"
        }, csrf2);
        var createServiceResp = await client.SendAsync(createServiceReq);
        Assert.Equal(HttpStatusCode.Created, createServiceResp.StatusCode);
        var createdService = await createServiceResp.Content.ReadFromJsonAsync<RoomResponse>(JsonOptions);
        Assert.NotNull(createdService);
        Assert.True(createdService.IsServiceRoom);
        Assert.Equal((short)0, createdService.Capacity);
        Assert.Equal(RoomServiceType.KitchenCode, createdService.ServiceTypeCode);

        // 5. Запрет жилой комнаты на 1-м этаже
        var csrf3 = await FetchAntiforgeryAsync(client);
        using var firstFloorLivingReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "199Б",
            Floor = 1,
            IsServiceRoom = false,
            Capacity = 2
        }, csrf3);
        var firstFloorLivingResp = await client.SendAsync(firstFloorLivingReq);
        Assert.Equal(HttpStatusCode.BadRequest, firstFloorLivingResp.StatusCode);

        // 6. Запрет вместимости 0 для жилой комнаты
        var csrf4 = await FetchAntiforgeryAsync(client);
        using var zeroCapLivingReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "212Б",
            Floor = 2,
            IsServiceRoom = false,
            Capacity = 0
        }, csrf4);
        var zeroCapLivingResp = await client.SendAsync(zeroCapLivingReq);
        Assert.Equal(HttpStatusCode.BadRequest, zeroCapLivingResp.StatusCode);

        // 7. Запрет вместимости > 0 для служебной комнаты
        var csrf5 = await FetchAntiforgeryAsync(client);
        using var nonZeroCapServiceReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "Прачечная доп (Б)",
            Floor = 1,
            IsServiceRoom = true,
            Capacity = 2,
            ServiceTypeId = kitchenType.Id
        }, csrf5);
        var nonZeroCapServiceResp = await client.SendAsync(nonZeroCapServiceReq);
        Assert.Equal(HttpStatusCode.BadRequest, nonZeroCapServiceResp.StatusCode);

        // 8. Запрет commandant_office на 2-м этаже
        var csrf6 = await FetchAntiforgeryAsync(client);
        using var upperOfficeReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "Кабинет коменданта 2Э",
            Floor = 2,
            IsServiceRoom = true,
            Capacity = 0,
            ServiceTypeId = officeType.Id
        }, csrf6);
        var upperOfficeResp = await client.SendAsync(upperOfficeReq);
        Assert.Equal(HttpStatusCode.BadRequest, upperOfficeResp.StatusCode);

        // 9. Запрет повторного номера среди активных комнат одного корпуса (409)
        var csrf7 = await FetchAntiforgeryAsync(client);
        using var dupActiveReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "211Б",
            Floor = 2,
            IsServiceRoom = false,
            Capacity = 2
        }, csrf7);
        var dupActiveResp = await client.SendAsync(dupActiveReq);
        Assert.Equal(HttpStatusCode.Conflict, dupActiveResp.StatusCode);

        // 10. После архивации комнаты 211Б повторное создание 211Б в том же корпусе разрешено
        var csrf8 = await FetchAntiforgeryAsync(client);
        using var archive211Req = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/rooms/{createdLiving.Id}/archive", null, csrf8);
        var archive211Resp = await client.SendAsync(archive211Req);
        Assert.Equal(HttpStatusCode.OK, archive211Resp.StatusCode);

        var csrf9 = await FetchAntiforgeryAsync(client);
        using var recreate211Req = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = blockB.Id,
            RoomNumber = "211Б",
            Floor = 2,
            IsServiceRoom = false,
            Capacity = 4
        }, csrf9);
        var recreate211Resp = await client.SendAsync(recreate211Req);
        Assert.Equal(HttpStatusCode.Created, recreate211Resp.StatusCode);
        var recreated211 = await recreate211Resp.Content.ReadFromJsonAsync<RoomResponse>(JsonOptions);
        Assert.NotNull(recreated211);

        // 11. Восстановление старой архивной 211Б при наличии новой активной 211Б запрещено -> 409 Conflict
        var csrf10 = await FetchAntiforgeryAsync(client);
        using var restoreConflictReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/rooms/{createdLiving.Id}/restore", null, csrf10);
        var restoreConflictResp = await client.SendAsync(restoreConflictReq);
        Assert.Equal(HttpStatusCode.Conflict, restoreConflictResp.StatusCode);

        // После архивации дубликата восстановление старой 211Б успешно -> 200 OK
        var csrf11 = await FetchAntiforgeryAsync(client);
        using var archiveDupReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/rooms/{recreated211.Id}/archive", null, csrf11);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(archiveDupReq)).StatusCode);

        var csrf12 = await FetchAntiforgeryAsync(client);
        using var restoreOkReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/rooms/{createdLiving.Id}/restore", null, csrf12);
        var restoreOkResp = await client.SendAsync(restoreOkReq);
        Assert.Equal(HttpStatusCode.OK, restoreOkResp.StatusCode);
        var restored211 = await restoreOkResp.Content.ReadFromJsonAsync<RoomResponse>(JsonOptions);
        Assert.NotNull(restored211);
        Assert.False(restored211.IsArchived);
    }

    [Fact]
    public async Task Rooms_OccupiedRoom_ShouldRejectArchiveAndServiceConversion()
    {
        using var app = CreateTestApp(nameof(Rooms_OccupiedRoom_ShouldRejectArchiveAndServiceConversion), out _);
        using var client = CreateHttpsClient(app);

        await LoginAsAsync(client, "admin@dormitory.local", "AdminPass123");

        int occupiedRoomId;
        int kitchenServiceTypeId;

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<DormitoryDbContext>();
            var faculty = new Faculty("PI", "Программная инженерия");
            db.Faculties.Add(faculty);
            await db.SaveChangesAsync();

            var room = await db.Rooms.FirstAsync(r => !r.IsServiceRoom && !r.IsArchived && r.RoomNumber == "201А");
            occupiedRoomId = room.Id;
            kitchenServiceTypeId = (await db.RoomServiceTypes.FirstAsync(t => t.Code == RoomServiceType.KitchenCode)).Id;

            var student = new Student(
                fullName: "Алишер Каримов",
                facultyId: faculty.Id,
                course: 2,
                passportData: "enc_test",
                passportHash: "hash_occupied_test",
                phone: "+992918000001",
                status: "Проживает",
                gender: "мужской",
                createdAt: DateTimeOffset.UtcNow);
            db.Students.Add(student);
            await db.SaveChangesAsync();

            db.AccommodationHistory.Add(new AccommodationHistory(
                student: student,
                room: room,
                settledAt: new DateOnly(2026, 9, 1),
                createdAt: DateTimeOffset.UtcNow));
            await db.SaveChangesAsync();
        }

        // Проверяем подсчёт занятости в ответе API
        var roomResp = await client.GetAsync($"/api/rooms/{occupiedRoomId}");
        Assert.Equal(HttpStatusCode.OK, roomResp.StatusCode);
        var roomDto = await roomResp.Content.ReadFromJsonAsync<RoomResponse>(JsonOptions);
        Assert.NotNull(roomDto);
        Assert.Equal(1, roomDto.OccupiedSpaces);
        Assert.Equal(roomDto.Capacity - 1, roomDto.FreeSpaces);

        // Запрет архивирования занятой комнаты -> 409 Conflict
        var csrf1 = await FetchAntiforgeryAsync(client);
        using var archiveReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/rooms/{occupiedRoomId}/archive", null, csrf1);
        var archiveResp = await client.SendAsync(archiveReq);
        Assert.Equal(HttpStatusCode.Conflict, archiveResp.StatusCode);

        // Запрет преобразования занятой жилой комнаты в служебную -> 409 Conflict
        var csrf2 = await FetchAntiforgeryAsync(client);
        using var convertReq = CreateJsonRequest(HttpMethod.Put, $"/api/rooms/{occupiedRoomId}", new UpdateRoomRequest
        {
            BlockId = roomDto.BlockId,
            RoomNumber = roomDto.RoomNumber,
            Floor = roomDto.Floor,
            IsServiceRoom = true,
            Capacity = 0,
            ServiceTypeId = kitchenServiceTypeId
        }, csrf2);
        var convertResp = await client.SendAsync(convertReq);
        Assert.Equal(HttpStatusCode.Conflict, convertResp.StatusCode);
    }

    [Fact]
    public async Task BlocksAndRooms_AuthorizationAndCsrf_ShouldAllowReadAndForbidStudentMutations()
    {
        using var app = CreateTestApp(nameof(BlocksAndRooms_AuthorizationAndCsrf_ShouldAllowReadAndForbidStudentMutations), out _);
        using var unauthClient = CreateHttpsClient(app);

        // Без авторизации -> 401
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthClient.GetAsync("/api/blocks")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthClient.GetAsync("/api/rooms")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthClient.GetAsync("/api/room-service-types")).StatusCode);

        // Авторизуемся как Студент
        using var studentClient = CreateHttpsClient(app);
        await LoginAsAsync(studentClient, "student@dormitory.local", "StudentPass123");

        // Чтение разрешено -> 200
        var blocksResp = await studentClient.GetAsync("/api/blocks");
        Assert.Equal(HttpStatusCode.OK, blocksResp.StatusCode);
        var blocks = await blocksResp.Content.ReadFromJsonAsync<List<DormitoryBlockResponse>>(JsonOptions);
        Assert.NotNull(blocks);
        var firstBlock = blocks[0];

        Assert.Equal(HttpStatusCode.OK, (await studentClient.GetAsync("/api/rooms")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await studentClient.GetAsync("/api/room-service-types")).StatusCode);

        // Все операции управления запрещены для студента -> 403 Forbidden
        var csrf = await FetchAntiforgeryAsync(studentClient);

        using var createBlockReq = CreateJsonRequest(HttpMethod.Post, "/api/blocks", new CreateDormitoryBlockRequest
        {
            Code = "X",
            Name = "Корпус X",
            RoomSuffix = "Х",
            FloorsCount = 3,
            LivingRoomsPerFloor = 10
        }, csrf);
        Assert.Equal(HttpStatusCode.Forbidden, (await studentClient.SendAsync(createBlockReq)).StatusCode);

        using var updateBlockReq = CreateJsonRequest(HttpMethod.Put, $"/api/blocks/{firstBlock.Id}", new UpdateDormitoryBlockRequest
        {
            Name = firstBlock.Name,
            RoomSuffix = firstBlock.RoomSuffix,
            FloorsCount = firstBlock.FloorsCount,
            LivingRoomsPerFloor = firstBlock.LivingRoomsPerFloor
        }, csrf);
        Assert.Equal(HttpStatusCode.Forbidden, (await studentClient.SendAsync(updateBlockReq)).StatusCode);

        using var archiveBlockReq = CreateJsonRequest<object?>(HttpMethod.Patch, $"/api/blocks/{firstBlock.Id}/archive", null, csrf);
        Assert.Equal(HttpStatusCode.Forbidden, (await studentClient.SendAsync(archiveBlockReq)).StatusCode);

        using var createRoomReq = CreateJsonRequest(HttpMethod.Post, "/api/rooms", new CreateRoomRequest
        {
            BlockId = firstBlock.Id,
            RoomNumber = "299А",
            Floor = 2,
            IsServiceRoom = false,
            Capacity = 2
        }, csrf);
        Assert.Equal(HttpStatusCode.Forbidden, (await studentClient.SendAsync(createRoomReq)).StatusCode);

        using var archiveRoomReq = CreateJsonRequest<object?>(HttpMethod.Patch, "/api/rooms/1/archive", null, csrf);
        Assert.Equal(HttpStatusCode.Forbidden, (await studentClient.SendAsync(archiveRoomReq)).StatusCode);

        // Мутирующий запрос без CSRF от имени администратора -> 400 CSRF_VALIDATION_FAILED
        using var adminClient = CreateHttpsClient(app);
        await LoginAsAsync(adminClient, "admin@dormitory.local", "AdminPass123");
        var noCsrfResp = await adminClient.PostAsJsonAsync("/api/blocks", new CreateDormitoryBlockRequest
        {
            Code = "Z",
            Name = "Корпус Z",
            RoomSuffix = "З",
            FloorsCount = 2,
            LivingRoomsPerFloor = 5
        });
        Assert.Equal(HttpStatusCode.BadRequest, noCsrfResp.StatusCode);
        var noCsrfBody = await noCsrfResp.Content.ReadAsStringAsync();
        Assert.Contains("CSRF_VALIDATION_FAILED", noCsrfBody);
    }

    private static HttpClient CreateHttpsClient(WebApplicationFactory<Program> app)
        => app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = true,
            BaseAddress = new Uri("https://localhost")
        });

    private WebApplicationFactory<Program> CreateTestApp(string testName, out string dbName)
    {
        var isolatedDbName = $"dorm_api_test_{testName}_{Guid.NewGuid():N}";
        dbName = isolatedDbName;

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

        var seeder = sp.GetRequiredService<IDormitoryDataSeeder>();
        seeder.SeedAsync().GetAwaiter().GetResult();

        var userManager = sp.GetRequiredService<UserManager<ApplicationUser>>();
        SeedTestUserAsync(userManager, "admin@dormitory.local", "AdminPass123", "Тест Администратор", SystemRoles.Admin).GetAwaiter().GetResult();
        SeedTestUserAsync(userManager, "commandant@dormitory.local", "CommandantPass123", "Тест Комендант", SystemRoles.Commandant).GetAwaiter().GetResult();
        SeedTestUserAsync(userManager, "student@dormitory.local", "StudentPass123", "Тест Студент", SystemRoles.Student).GetAwaiter().GetResult();

        return app;
    }

    private static async Task SeedTestUserAsync(
        UserManager<ApplicationUser> userManager,
        string email,
        string password,
        string fullName,
        string role)
    {
        if (await userManager.FindByEmailAsync(email) is not null)
        {
            return;
        }

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var created = await userManager.CreateAsync(user, password);
        if (!created.Succeeded)
        {
            throw new InvalidOperationException(string.Join("; ", created.Errors.Select(e => e.Description)));
        }

        var roleAssigned = await userManager.AddToRoleAsync(user, role);
        if (!roleAssigned.Succeeded)
        {
            throw new InvalidOperationException(string.Join("; ", roleAssigned.Errors.Select(e => e.Description)));
        }
    }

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
