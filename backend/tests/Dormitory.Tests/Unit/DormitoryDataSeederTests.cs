using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Logging.Abstractions;

namespace Dormitory.Tests.Unit;

public sealed class DormitoryDataSeederTests
{
    private static DormitoryDbContext CreateInMemoryContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;

        return new DormitoryDbContext(options);
    }

    private static DormitoryDbContext CreateNpgsqlDesignContext()
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseNpgsql("Host=localhost;Port=5432;Database=dormitory_model_test;Username=postgres")
            .Options;

        return new DormitoryDbContext(options);
    }

    [Fact]
    public async Task SeedAsync_OnEmptyDatabase_ShouldCreateDefaultBlocksServiceRoomsAndTenLivingRoomsPerFloorFromFloor2()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_OnEmptyDatabase_ShouldCreateDefaultBlocksServiceRoomsAndTenLivingRoomsPerFloorFromFloor2));
        var seeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);

        var result = await seeder.SeedAsync();

        Assert.Equal(2, result.BlocksCreated);
        Assert.Equal(7, result.ServiceTypesCreated);
        Assert.Equal(12, result.ServiceRoomsCreated);
        Assert.Equal(70, result.LivingRoomsCreated);
        Assert.True(result.EquipmentItemsCreated > 0);

        var blocks = await context.DormitoryBlocks.OrderBy(b => b.Code).ToListAsync();
        Assert.Equal(2, blocks.Count);
        Assert.Equal("Корпус А", blocks[0].Name);
        Assert.Equal((short)5, blocks[0].FloorsCount);
        Assert.Equal("Корпус Б", blocks[1].Name);
        Assert.Equal((short)4, blocks[1].FloorsCount);

        var rooms = await context.Rooms.ToListAsync();
        // На 1-м этаже нет жилых комнат
        Assert.DoesNotContain(rooms, r => r.Floor == 1 && !r.IsServiceRoom);

        // В Корпусе А — 6 служебных (1 эт.) + 40 жилых (2..5 эт., по 10 на этаж)
        var blockARooms = rooms.Where(r => r.BlockId == blocks[0].Id).ToList();
        Assert.Equal(6, blockARooms.Count(r => r.IsServiceRoom && r.Floor == 1));
        for (short f = 2; f <= 5; f++)
        {
            var floorRooms = blockARooms.Where(r => !r.IsServiceRoom && r.Floor == f).ToList();
            Assert.Equal(10, floorRooms.Count);
            Assert.All(floorRooms, r => Assert.True(r.Capacity >= 1));
        }

        // В Корпусе Б — 6 служебных (1 эт.) + 30 жилых (2..4 эт., по 10 на этаж)
        var blockBRooms = rooms.Where(r => r.BlockId == blocks[1].Id).ToList();
        Assert.Equal(6, blockBRooms.Count(r => r.IsServiceRoom && r.Floor == 1));
        for (short f = 2; f <= 4; f++)
        {
            var floorRooms = blockBRooms.Where(r => !r.IsServiceRoom && r.Floor == f).ToList();
            Assert.Equal(10, floorRooms.Count);
            Assert.All(floorRooms, r => Assert.True(r.Capacity >= 1));
        }

        // У всего оснащения количество положительное
        var equipment = await context.RoomEquipment.ToListAsync();
        Assert.All(equipment, e => Assert.True(e.Quantity > 0));
    }

    [Fact]
    public async Task SeedAsync_WhenExecutedTwice_ShouldBeIdempotentAndNotCreateDuplicates()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_WhenExecutedTwice_ShouldBeIdempotentAndNotCreateDuplicates));
        var seeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);

        var firstRun = await seeder.SeedAsync();
        var secondRun = await seeder.SeedAsync();

        Assert.Equal(70, firstRun.LivingRoomsCreated);
        Assert.Equal(0, secondRun.BlocksCreated);
        Assert.Equal(0, secondRun.ServiceTypesCreated);
        Assert.Equal(0, secondRun.ServiceRoomsCreated);
        Assert.Equal(0, secondRun.LivingRoomsCreated);
        Assert.Equal(0, secondRun.EquipmentItemsCreated);

        Assert.Equal(2, await context.DormitoryBlocks.CountAsync());
        Assert.Equal(7, await context.RoomServiceTypes.CountAsync());
        Assert.Equal(82, await context.Rooms.CountAsync());
    }

    [Fact]
    public async Task SeedAsync_ShouldPreserveExistingUsersArchivedRoomsCustomEditsAndAccommodationHistory()
    {
        await using var context = CreateInMemoryContext(nameof(SeedAsync_ShouldPreserveExistingUsersArchivedRoomsCustomEditsAndAccommodationHistory));

        // 1. Существующие пользователь, факультет, студент и корпус
        var existingUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "admin@dorm.local",
            NormalizedUserName = "ADMIN@DORM.LOCAL",
            Email = "admin@dorm.local",
            NormalizedEmail = "ADMIN@DORM.LOCAL",
            FullName = "Существующий Администратор",
            SecurityStamp = Guid.NewGuid().ToString("N"),
            IsActive = true
        };
        context.Users.Add(existingUser);

        var blockA = new DormitoryBlock("A", "Корпус А", "А", floorsCount: 5, livingRoomsPerFloor: 10);
        context.DormitoryBlocks.Add(blockA);

        var faculty = new Faculty("PI", "Программная инженерия");
        context.Faculties.Add(faculty);
        await context.SaveChangesAsync();

        // Пользовательская настроенная комната 201А + архивная 202А + новая активная 202А-Н с историей заселения
        var customRoom201 = Room.CreateLivingRoom("201А", blockA, floor: 2, capacity: 4, genderPreference: "женский", roomType: "Комфорт", hasBalcony: true, notes: "Пользовательский ремонт");
        var archivedRoom202 = Room.CreateLivingRoom("202А", blockA, floor: 2, capacity: 3, isArchived: true, notes: "Историческая запись");
        var replacementRoom202 = Room.CreateLivingRoom("202А", blockA, floor: 2, capacity: 2, notes: "Новая активная после архивации");
        context.Rooms.AddRange(customRoom201, archivedRoom202, replacementRoom202);

        var student = new Student(
            fullName: "Алишер Каримов",
            facultyId: faculty.Id,
            course: 2,
            passportData: "enc",
            passportHash: "hash_1",
            phone: "+992900000001",
            status: "Проживает",
            gender: "мужской",
            createdAt: DateTimeOffset.UtcNow);
        context.Students.Add(student);
        await context.SaveChangesAsync();

        var oldHistory = new AccommodationHistory(
            student: student,
            room: archivedRoom202,
            settledAt: new DateOnly(2025, 9, 1),
            createdAt: DateTimeOffset.UtcNow);
        oldHistory.Evict(new DateOnly(2026, 8, 30), "Переезд в обновлённую комнату");

        var currentHistory = new AccommodationHistory(
            student: student,
            room: replacementRoom202,
            settledAt: new DateOnly(2026, 9, 1),
            createdAt: DateTimeOffset.UtcNow);
        context.AccommodationHistory.AddRange(oldHistory, currentHistory);
        await context.SaveChangesAsync();

        // 2. Запуск seeder
        var seeder = new DormitoryDataSeeder(context, NullLogger<DormitoryDataSeeder>.Instance);
        var result = await seeder.SeedAsync();

        // Создан только недостающий Корпус Б (1), а из 70 жилых комнат пропущены уже существующие 201А и 202А -> 68
        Assert.Equal(1, result.BlocksCreated);
        Assert.Equal(68, result.LivingRoomsCreated);

        // Данные пользователя и история проживания сохранены полностью без изменений
        var userAfter = await context.Users.SingleAsync(u => u.Id == existingUser.Id);
        Assert.Equal("Существующий Администратор", userAfter.FullName);

        var room201After = await context.Rooms.SingleAsync(r => r.Id == customRoom201.Id);
        Assert.Equal((short)4, room201After.Capacity);
        Assert.Equal("Пользовательский ремонт", room201After.Notes);

        var archivedAfter = await context.Rooms.SingleAsync(r => r.Id == archivedRoom202.Id);
        Assert.True(archivedAfter.IsArchived);

        var historyCount = await context.AccommodationHistory.CountAsync(h => h.StudentId == student.Id);
        Assert.Equal(2, historyCount);
        Assert.Contains(await context.AccommodationHistory.ToListAsync(), h => h.RoomId == archivedRoom202.Id && h.EvictedAt.HasValue);
        Assert.Contains(await context.AccommodationHistory.ToListAsync(), h => h.RoomId == replacementRoom202.Id && h.EvictedAt is null);
    }

    [Fact]
    public void MigrationScript_ShouldIncludeFilteredActiveRoomIndexCheckConstraintsAndIntegrityTriggers()
    {
        using var context = CreateNpgsqlDesignContext();
        var migrator = context.GetService<IMigrator>();
        var sql = migrator.GenerateScript(
            fromMigration: "20261216000002_FlexibleFloorsAndServiceFirstFloor",
            toMigration: "20261217145223_RoomIntegrityAndArchivalConstraints");

        Assert.Contains("DROP INDEX ux_rooms_block_room_number;", sql);
        Assert.Contains("ux_rooms_block_id_room_number_active", sql);
        Assert.Contains("WHERE is_archived = false", sql);
        Assert.Contains("ck_rooms_capacity_consistency", sql);
        Assert.Contains("ck_room_equipment_quantity_positive", sql);
        Assert.Contains("trg_dormitory_blocks_sync_room_block", sql);
        Assert.Contains("trg_rooms_sync_block_name", sql);
        Assert.Contains("trg_rooms_enforce_floor_and_occupancy_integrity", sql);
        Assert.Contains("trg_dormitory_blocks_enforce_floors_count", sql);
        Assert.Contains("DEFERRABLE INITIALLY DEFERRED", sql);
    }
}
