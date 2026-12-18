using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Persistence;

/// <summary>
/// Идемпотентный заполнитель справочника корпусов, типов служебных помещений,
/// служебных помещений 1-го этажа и жилых комнат этажей 2–N (по 10 комнат на этаж).
/// </summary>
public sealed class DormitoryDataSeeder : IDormitoryDataSeeder
{
    private readonly DormitoryDbContext _dbContext;
    private readonly ILogger<DormitoryDataSeeder> _logger;

    private static readonly IReadOnlyList<BlockSeedSpec> DefaultBlocks =
    [
        new("A", "Корпус А", "А", FloorsCount: 5, LivingRoomsPerFloor: 10),
        new("B", "Корпус Б", "Б", FloorsCount: 4, LivingRoomsPerFloor: 10)
    ];

    private static readonly IReadOnlyList<ServiceTypeSeedSpec> DefaultServiceTypes =
    [
        new(RoomServiceType.StudyCode, "Читальный зал"),
        new(RoomServiceType.LaundryCode, "Прачечная"),
        new(RoomServiceType.KitchenCode, "Кухня"),
        new(RoomServiceType.RestroomCode, "Санузлы"),
        new(RoomServiceType.TechnicalCode, "Техническое помещение"),
        new(RoomServiceType.CommandantOfficeCode, "Кабинет коменданта"),
        new(RoomServiceType.LegacyElevatorCode, "Лифт / лестница (устар.)")
    ];

    private static readonly IReadOnlyList<FirstFloorServiceRoomSpec> FirstFloorServiceRooms =
    [
        new(
            RoomServiceType.StudyCode,
            "Читальный зал 1Э",
            "07:00 – 24:00",
            "Зона тишины и самоподготовки (1 этаж)",
            "Помещение для самостоятельной подготовки на 1-м этаже",
            [("Индивидуальное рабочее место", 16), ("Маркерная доска", 1)]),
        new(
            RoomServiceType.LaundryCode,
            "Прачечная 1Э",
            "07:00 – 22:00",
            "Работает в штатном режиме",
            "Общая прачечная 1-го этажа",
            [("Автоматическая стиральная машина", 4), ("Сушильный барабан", 2), ("Гладильная доска с утюгом", 2)]),
        new(
            RoomServiceType.KitchenCode,
            "Общая кухня 1Э",
            "06:00 – 23:30",
            "Центральная кухня корпуса (1 этаж)",
            "Центральная кухня 1-го этажа",
            [("Индукционная электроплита", 4), ("Духовой шкаф", 2), ("Мойка с горячей водой", 3)]),
        new(
            RoomServiceType.RestroomCode,
            "Санузлы 1Э",
            "Круглосуточно",
            "Уборка каждые 4 часа",
            "Общественные санузлы 1-го этажа",
            [("Сантехническая кабина", 6), ("Умывальная раковина", 4)]),
        new(
            RoomServiceType.TechnicalCode,
            "Техническое помещение 1Э",
            "Доступ персонала",
            "Доступ только инженерному персоналу",
            "Узел инженерных коммуникаций 1-го этажа",
            [("Главный электрощит и ИТП корпуса", 1), ("Узел водоснабжения", 1)]),
        new(
            RoomServiceType.CommandantOfficeCode,
            "Кабинет коменданта",
            "Пн–Сб 09:00 – 18:00",
            "Дежурный приём у главного входа",
            "Отдельный кабинет коменданта рядом с главным входом",
            [("Рабочее место коменданта", 1), ("Ключница и журнал регистрации", 1)])
    ];

    private static readonly IReadOnlyList<LivingRoomTemplateSpec> LivingRoomTemplates =
    [
        new("01", 3, "Стандарт", "мужской", false, "Окна в парк"),
        new("02", 3, "Стандарт", "женский", false, null),
        new("03", 2, "Комфорт", "мужской", true, null),
        new("04", 2, "Комфорт", "мужской", true, null),
        new("05", 4, "Блочный", "мужской", false, "Блочный санузел"),
        new("06", 4, "Блочный", "женский", false, "Блочный санузел"),
        new("07", 3, "Стандарт", "мужской", false, null),
        new("08", 3, "Стандарт", "женский", false, null),
        new("09", 3, "Стандарт", "мужской", false, null),
        new("10", 4, "Блочный", "женский", false, "Угловая светлая")
    ];

    public DormitoryDataSeeder(
        DormitoryDbContext dbContext,
        ILogger<DormitoryDataSeeder> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<DormitorySeedResult> SeedAsync(CancellationToken cancellationToken = default)
    {
        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var blocksCreated = 0;
        var serviceTypesCreated = 0;
        var serviceRoomsCreated = 0;
        var livingRoomsCreated = 0;
        var equipmentItemsCreated = 0;

        // 1. Корпуса (не перезаписываем существующие настройки корпусов пользователя)
        var existingBlocks = await _dbContext.DormitoryBlocks.ToListAsync(cancellationToken);
        var managedBlocks = new List<DormitoryBlock>(DefaultBlocks.Count);

        foreach (var spec in DefaultBlocks)
        {
            var existingBlock = existingBlocks.FirstOrDefault(b =>
                string.Equals(b.Code, spec.Code, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(b.Name, spec.Name, StringComparison.OrdinalIgnoreCase));

            if (existingBlock is null)
            {
                existingBlock = new DormitoryBlock(
                    code: spec.Code,
                    name: spec.Name,
                    roomSuffix: spec.RoomSuffix,
                    floorsCount: spec.FloorsCount,
                    livingRoomsPerFloor: spec.LivingRoomsPerFloor,
                    hasElevator: true,
                    isActive: true);

                _dbContext.DormitoryBlocks.Add(existingBlock);
                existingBlocks.Add(existingBlock);
                blocksCreated++;
            }

            managedBlocks.Add(existingBlock);
        }

        if (blocksCreated > 0)
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        // 2. Справочник типов служебных помещений
        var existingServiceTypes = await _dbContext.RoomServiceTypes.ToListAsync(cancellationToken);

        foreach (var spec in DefaultServiceTypes)
        {
            var exists = existingServiceTypes.Any(t =>
                string.Equals(t.Code, spec.Code, StringComparison.OrdinalIgnoreCase));

            if (!exists)
            {
                var serviceType = new RoomServiceType(spec.Code, spec.Name);
                _dbContext.RoomServiceTypes.Add(serviceType);
                existingServiceTypes.Add(serviceType);
                serviceTypesCreated++;
            }
        }

        if (serviceTypesCreated > 0)
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        var serviceTypesByCode = existingServiceTypes
            .ToDictionary(t => t.Code, StringComparer.OrdinalIgnoreCase);

        // 3. Помещения по активным стандартным корпусам (1 этаж — служебный, 2..FloorsCount — жилые)
        var managedBlockIds = managedBlocks.Select(b => b.Id).ToHashSet();
        var existingRooms = await _dbContext.Rooms
            .Where(r => managedBlockIds.Contains(r.BlockId))
            .ToListAsync(cancellationToken);

        var createdRoomsWithEquipment = new List<(Room Room, IReadOnlyList<(string ItemName, short Quantity)> Equipment)>();

        foreach (var block in managedBlocks.Where(b => b.IsActive))
        {
            var blockRooms = existingRooms
                .Where(r => r.BlockId == block.Id)
                .ToList();

            // 3.1. Служебные помещения 1-го этажа
            foreach (var serviceSpec in FirstFloorServiceRooms)
            {
                if (!serviceTypesByCode.TryGetValue(serviceSpec.Code, out var serviceType))
                {
                    continue;
                }

                var roomNumber = $"{serviceSpec.RoomLabel} ({block.RoomSuffix})";
                var alreadyExists = blockRooms.Any(r =>
                    (!r.IsArchived && r.Floor == Room.ServiceFirstFloor && r.ServiceTypeId == serviceType.Id) ||
                    string.Equals(r.RoomNumber, roomNumber, StringComparison.OrdinalIgnoreCase));

                if (alreadyExists)
                {
                    continue;
                }

                var serviceRoom = Room.CreateServiceRoom(
                    roomNumber: roomNumber,
                    block: block,
                    floor: Room.ServiceFirstFloor,
                    serviceType: serviceType,
                    operatingHours: serviceSpec.OperatingHours,
                    statusNotes: serviceSpec.StatusNotes,
                    notes: serviceSpec.Notes);

                _dbContext.Rooms.Add(serviceRoom);
                blockRooms.Add(serviceRoom);
                existingRooms.Add(serviceRoom);
                createdRoomsWithEquipment.Add((serviceRoom, serviceSpec.DefaultEquipment));
                serviceRoomsCreated++;
            }

            // 3.2. Жилые комнаты со 2-го этажа по FloorsCount
            var roomsPerFloor = Math.Clamp((int)block.LivingRoomsPerFloor, 1, LivingRoomTemplates.Count);

            for (short floor = Room.MinimumLivingFloor; floor <= block.FloorsCount; floor++)
            {
                for (var idx = 0; idx < roomsPerFloor; idx++)
                {
                    var template = LivingRoomTemplates[idx];
                    var roomNumber = $"{floor}{template.Suffix}{block.RoomSuffix}";

                    var alreadyExists = blockRooms.Any(r =>
                        string.Equals(r.RoomNumber, roomNumber, StringComparison.OrdinalIgnoreCase));

                    if (alreadyExists)
                    {
                        continue;
                    }

                    var livingRoom = Room.CreateLivingRoom(
                        roomNumber: roomNumber,
                        block: block,
                        floor: floor,
                        capacity: template.Capacity,
                        genderPreference: template.GenderPreference,
                        roomType: template.RoomType,
                        hasBalcony: template.HasBalcony,
                        notes: template.Notes);

                    IReadOnlyList<(string ItemName, short Quantity)> defaultEquipment =
                    [
                        ("Кровать", template.Capacity),
                        ("Письменный стол", template.Capacity),
                        ("Шкаф для одежды", 1)
                    ];

                    _dbContext.Rooms.Add(livingRoom);
                    blockRooms.Add(livingRoom);
                    existingRooms.Add(livingRoom);
                    createdRoomsWithEquipment.Add((livingRoom, defaultEquipment));
                    livingRoomsCreated++;
                }
            }
        }

        if (createdRoomsWithEquipment.Count > 0)
        {
            await _dbContext.SaveChangesAsync(cancellationToken);

            foreach (var (room, equipmentSpecs) in createdRoomsWithEquipment)
            {
                foreach (var (itemName, quantity) in equipmentSpecs)
                {
                    _dbContext.RoomEquipment.Add(new RoomEquipment(room, itemName, quantity));
                    equipmentItemsCreated++;
                }
            }

            if (equipmentItemsCreated > 0)
            {
                await _dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        _logger.LogInformation(
            "Seed общежития завершён: корпусов={Blocks}, типов={ServiceTypes}, служебных={ServiceRooms}, жилых={LivingRooms}, оснащения={Equipment}.",
            blocksCreated,
            serviceTypesCreated,
            serviceRoomsCreated,
            livingRoomsCreated,
            equipmentItemsCreated);

        return new DormitorySeedResult(
            BlocksCreated: blocksCreated,
            ServiceTypesCreated: serviceTypesCreated,
            ServiceRoomsCreated: serviceRoomsCreated,
            LivingRoomsCreated: livingRoomsCreated,
            EquipmentItemsCreated: equipmentItemsCreated);
    }

    private sealed record BlockSeedSpec(
        string Code,
        string Name,
        string RoomSuffix,
        short FloorsCount,
        short LivingRoomsPerFloor);

    private sealed record ServiceTypeSeedSpec(
        string Code,
        string Name);

    private sealed record FirstFloorServiceRoomSpec(
        string Code,
        string RoomLabel,
        string OperatingHours,
        string StatusNotes,
        string Notes,
        IReadOnlyList<(string ItemName, short Quantity)> DefaultEquipment);

    private sealed record LivingRoomTemplateSpec(
        string Suffix,
        short Capacity,
        string RoomType,
        string GenderPreference,
        bool HasBalcony,
        string? Notes);
}
