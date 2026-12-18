using Dormitory.Application.Common.Exceptions;
using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Infrastructure.Persistence.Rooms;

public sealed class RoomService : IRoomService
{
    private readonly DormitoryDbContext _dbContext;

    public RoomService(DormitoryDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<RoomResponse>> GetAllAsync(
        RoomFilterQuery filter,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Rooms
            .AsNoTracking()
            .Include(r => r.ServiceType)
            .Include(r => r.Equipment)
            .AsQueryable();

        if (filter.BlockId.HasValue)
        {
            query = query.Where(r => r.BlockId == filter.BlockId.Value);
        }

        if (filter.Floor.HasValue)
        {
            query = query.Where(r => r.Floor == filter.Floor.Value);
        }

        if (filter.IsServiceRoom.HasValue)
        {
            query = query.Where(r => r.IsServiceRoom == filter.IsServiceRoom.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.RoomType))
        {
            var normalizedRoomType = filter.RoomType.Trim().ToLowerInvariant();
            query = query.Where(r => r.RoomType != null && r.RoomType.ToLower() == normalizedRoomType);
        }

        if (filter.ServiceTypeId.HasValue)
        {
            query = query.Where(r => r.ServiceTypeId == filter.ServiceTypeId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.ServiceTypeCode))
        {
            var normalizedCode = filter.ServiceTypeCode.Trim().ToLowerInvariant();
            query = query.Where(r => r.ServiceType != null && r.ServiceType.Code.ToLower() == normalizedCode);
        }

        if (filter.IsArchived.HasValue)
        {
            query = query.Where(r => r.IsArchived == filter.IsArchived.Value);
        }

        var rooms = await query
            .OrderBy(r => r.Block)
            .ThenBy(r => r.Floor)
            .ThenBy(r => r.RoomNumber)
            .ToListAsync(cancellationToken);

        return await MapRoomsWithOccupancyAsync(rooms, cancellationToken);
    }

    public async Task<RoomResponse> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var room = await _dbContext.Rooms
            .AsNoTracking()
            .Include(r => r.ServiceType)
            .Include(r => r.Equipment)
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

        if (room is null)
        {
            throw new EntityNotFoundException($"Помещение с ID={id} не найдено.", "ROOM_NOT_FOUND");
        }

        var mapped = await MapRoomsWithOccupancyAsync([room], cancellationToken);
        return mapped[0];
    }

    public async Task<RoomResponse> CreateAsync(
        CreateRoomRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var roomNumber = request.RoomNumber.Trim();
        if (string.IsNullOrWhiteSpace(roomNumber))
        {
            throw new BusinessValidationException("Укажите номер или название помещения.");
        }

        var block = await _dbContext.DormitoryBlocks
            .FirstOrDefaultAsync(b => b.Id == request.BlockId, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус с ID={request.BlockId} не найден.", "BLOCK_NOT_FOUND");
        }

        if (!block.IsActive)
        {
            throw new ConflictException(
                $"Корпус «{block.Name}» архивирован и недоступен для добавления помещений.",
                "BLOCK_INACTIVE");
        }

        if (request.Floor < 1)
        {
            throw new BusinessValidationException("Номер этажа должен быть не меньше 1.", "INVALID_FLOOR");
        }

        if (request.Floor > block.FloorsCount)
        {
            throw new BusinessValidationException(
                $"Этаж {request.Floor} превышает настроенную этажность корпуса «{block.Name}» ({block.FloorsCount} эт.).",
                "FLOOR_EXCEEDS_BLOCK");
        }

        await EnsureRoomNumberUniqueAmongActiveAsync(block.Id, block.Name, roomNumber, excludeRoomId: null, cancellationToken);

        Room room;

        if (!request.IsServiceRoom)
        {
            if (request.ServiceTypeId.HasValue)
            {
                throw new BusinessValidationException(
                    "Жилая комната не может иметь тип служебного помещения.",
                    "LIVING_ROOM_WITH_SERVICE_TYPE");
            }

            if (request.Floor < Room.MinimumLivingFloor)
            {
                throw new BusinessValidationException(
                    "1-й этаж является строго служебным. Жилые комнаты разрешены только начиная со 2-го этажа.",
                    "LIVING_ROOM_ON_FIRST_FLOOR");
            }

            if (request.Capacity < 1)
            {
                throw new BusinessValidationException(
                    "Вместимость жилой комнаты должна быть не меньше 1.",
                    "INVALID_LIVING_CAPACITY");
            }

            try
            {
                room = Room.CreateLivingRoom(
                    roomNumber: roomNumber,
                    block: block,
                    floor: request.Floor,
                    capacity: request.Capacity,
                    genderPreference: request.GenderPreference,
                    roomType: request.RoomType,
                    hasBalcony: request.HasBalcony,
                    notes: request.Notes);
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message);
            }
        }
        else
        {
            if (request.Capacity != 0)
            {
                throw new BusinessValidationException(
                    "Вместимость служебного помещения должна быть равна 0.",
                    "INVALID_SERVICE_CAPACITY");
            }

            if (!request.ServiceTypeId.HasValue || request.ServiceTypeId.Value <= 0)
            {
                throw new BusinessValidationException(
                    "Для служебного помещения необходимо указать тип служебного помещения.",
                    "SERVICE_TYPE_REQUIRED");
            }

            var serviceType = await _dbContext.RoomServiceTypes
                .FirstOrDefaultAsync(t => t.Id == request.ServiceTypeId.Value, cancellationToken);

            if (serviceType is null)
            {
                throw new EntityNotFoundException(
                    $"Тип служебного помещения с ID={request.ServiceTypeId.Value} не найден.",
                    "SERVICE_TYPE_NOT_FOUND");
            }

            if (serviceType.IsCommandantOffice && request.Floor != Room.ServiceFirstFloor)
            {
                throw new BusinessValidationException(
                    "Кабинет коменданта может располагаться только на 1-м служебном этаже.",
                    "COMMANDANT_OFFICE_FLOOR_INVALID");
            }

            try
            {
                room = Room.CreateServiceRoom(
                    roomNumber: roomNumber,
                    block: block,
                    floor: request.Floor,
                    serviceType: serviceType,
                    operatingHours: request.OperatingHours,
                    statusNotes: request.StatusNotes,
                    notes: request.Notes);
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message);
            }
        }

        if (request.Equipment.Count > 0)
        {
            try
            {
                room.SyncEquipment(request.Equipment.Select(e => (e.ItemName, e.Quantity)));
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message, "INVALID_EQUIPMENT");
            }
        }

        _dbContext.Rooms.Add(room);
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        return await GetByIdAsync(room.Id, cancellationToken);
    }

    public async Task<RoomResponse> UpdateAsync(
        int id,
        UpdateRoomRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var room = await _dbContext.Rooms
            .Include(r => r.ServiceType)
            .Include(r => r.Equipment)
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

        if (room is null)
        {
            throw new EntityNotFoundException($"Помещение с ID={id} не найдено.", "ROOM_NOT_FOUND");
        }

        var roomNumber = request.RoomNumber.Trim();
        if (string.IsNullOrWhiteSpace(roomNumber))
        {
            throw new BusinessValidationException("Укажите номер или название помещения.");
        }

        var block = await _dbContext.DormitoryBlocks
            .FirstOrDefaultAsync(b => b.Id == request.BlockId, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус с ID={request.BlockId} не найден.", "BLOCK_NOT_FOUND");
        }

        if (!block.IsActive)
        {
            throw new ConflictException(
                $"Корпус «{block.Name}» архивирован и недоступен для изменения помещений.",
                "BLOCK_INACTIVE");
        }

        if (request.Floor < 1)
        {
            throw new BusinessValidationException("Номер этажа должен быть не меньше 1.", "INVALID_FLOOR");
        }

        if (!room.IsArchived && request.Floor > block.FloorsCount)
        {
            throw new BusinessValidationException(
                $"Этаж {request.Floor} превышает настроенную этажность корпуса «{block.Name}» ({block.FloorsCount} эт.).",
                "FLOOR_EXCEEDS_BLOCK");
        }

        if (!room.IsArchived)
        {
            await EnsureRoomNumberUniqueAmongActiveAsync(block.Id, block.Name, roomNumber, excludeRoomId: room.Id, cancellationToken);
        }

        var occupiedCount = await _dbContext.AccommodationHistory
            .AsNoTracking()
            .CountAsync(ah => ah.RoomId == room.Id && ah.EvictedAt == null, cancellationToken);

        if (!room.IsServiceRoom && request.IsServiceRoom)
        {
            if (occupiedCount > 0)
            {
                throw new ConflictException(
                    $"Нельзя перевести жилую комнату «{room.RoomNumber}» в служебную: в ней проживает {occupiedCount} чел.",
                    "ROOM_OCCUPIED");
            }

            var hasAnyHistory = await _dbContext.AccommodationHistory
                .AsNoTracking()
                .AnyAsync(ah => ah.RoomId == room.Id, cancellationToken);

            if (hasAnyHistory)
            {
                throw new ConflictException(
                    $"Нельзя преобразовать жилую комнату «{room.RoomNumber}» в служебную: по ней сохранена история заселений.",
                    "ROOM_HAS_ACCOMMODATION_HISTORY");
            }
        }

        if (!request.IsServiceRoom)
        {
            if (request.ServiceTypeId.HasValue)
            {
                throw new BusinessValidationException(
                    "Жилая комната не может иметь тип служебного помещения.",
                    "LIVING_ROOM_WITH_SERVICE_TYPE");
            }

            if (request.Floor < Room.MinimumLivingFloor)
            {
                throw new BusinessValidationException(
                    "1-й этаж является строго служебным. Жилые комнаты разрешены только начиная со 2-го этажа.",
                    "LIVING_ROOM_ON_FIRST_FLOOR");
            }

            if (request.Capacity < 1)
            {
                throw new BusinessValidationException(
                    "Вместимость жилой комнаты должна быть не меньше 1.",
                    "INVALID_LIVING_CAPACITY");
            }

            if (request.Capacity < occupiedCount)
            {
                throw new ConflictException(
                    $"Нельзя уменьшить вместимость комнаты ниже текущего числа жильцов ({occupiedCount}).",
                    "ROOM_CAPACITY_BELOW_OCCUPANCY");
            }

            try
            {
                if (room.IsServiceRoom)
                {
                    room.UpdateLocation(block, roomNumber, request.Floor);
                    room.ConvertToLivingRoom(
                        capacity: request.Capacity,
                        genderPreference: request.GenderPreference,
                        roomType: request.RoomType,
                        hasBalcony: request.HasBalcony,
                        notes: request.Notes);
                }
                else
                {
                    room.UpdateLocation(block, roomNumber, request.Floor);
                    room.UpdateLivingDetails(
                        capacity: request.Capacity,
                        genderPreference: request.GenderPreference,
                        roomType: request.RoomType,
                        hasBalcony: request.HasBalcony,
                        notes: request.Notes);
                }
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message);
            }
        }
        else
        {
            if (request.Capacity != 0)
            {
                throw new BusinessValidationException(
                    "Вместимость служебного помещения должна быть равна 0.",
                    "INVALID_SERVICE_CAPACITY");
            }

            if (!request.ServiceTypeId.HasValue || request.ServiceTypeId.Value <= 0)
            {
                throw new BusinessValidationException(
                    "Для служебного помещения необходимо указать тип служебного помещения.",
                    "SERVICE_TYPE_REQUIRED");
            }

            var serviceType = await _dbContext.RoomServiceTypes
                .FirstOrDefaultAsync(t => t.Id == request.ServiceTypeId.Value, cancellationToken);

            if (serviceType is null)
            {
                throw new EntityNotFoundException(
                    $"Тип служебного помещения с ID={request.ServiceTypeId.Value} не найден.",
                    "SERVICE_TYPE_NOT_FOUND");
            }

            if (serviceType.IsCommandantOffice && request.Floor != Room.ServiceFirstFloor)
            {
                throw new BusinessValidationException(
                    "Кабинет коменданта может располагаться только на 1-м служебном этаже.",
                    "COMMANDANT_OFFICE_FLOOR_INVALID");
            }

            try
            {
                if (!room.IsServiceRoom)
                {
                    // Сначала устанавливаем временный безопасный Floor без конфликта, затем конвертируем и обновляем локацию
                    room.ConvertToServiceRoom(
                        serviceType: serviceType,
                        operatingHours: request.OperatingHours,
                        statusNotes: request.StatusNotes,
                        notes: request.Notes);
                    room.UpdateLocation(block, roomNumber, request.Floor);
                }
                else
                {
                    room.UpdateServiceDetails(
                        serviceType: serviceType,
                        operatingHours: request.OperatingHours,
                        statusNotes: request.StatusNotes,
                        notes: request.Notes);
                    room.UpdateLocation(block, roomNumber, request.Floor);
                }
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message);
            }
        }

        if (request.Equipment is not null)
        {
            try
            {
                room.SyncEquipment(request.Equipment.Select(e => (e.ItemName, e.Quantity)));
            }
            catch (ArgumentException ex)
            {
                throw new BusinessValidationException(ex.Message, "INVALID_EQUIPMENT");
            }
        }

        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        return await GetByIdAsync(room.Id, cancellationToken);
    }

    public async Task<RoomResponse> ArchiveAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var room = await _dbContext.Rooms
            .Include(r => r.ServiceType)
            .Include(r => r.Equipment)
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

        if (room is null)
        {
            throw new EntityNotFoundException($"Помещение с ID={id} не найдено.", "ROOM_NOT_FOUND");
        }

        var hasActiveResidents = await _dbContext.AccommodationHistory
            .AsNoTracking()
            .AnyAsync(ah => ah.RoomId == room.Id && ah.EvictedAt == null, cancellationToken);

        if (hasActiveResidents)
        {
            throw new ConflictException(
                $"Нельзя архивировать комнату «{room.RoomNumber}»: в ней есть незакрытая запись о проживании.",
                "ROOM_HAS_ACTIVE_ACCOMMODATION");
        }

        room.Archive();
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapRoomsWithOccupancyAsync([room], cancellationToken);
        return mapped[0];
    }

    public async Task<RoomResponse> RestoreAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var room = await _dbContext.Rooms
            .Include(r => r.ServiceType)
            .Include(r => r.Equipment)
            .Include(r => r.BlockEntity)
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

        if (room is null)
        {
            throw new EntityNotFoundException($"Помещение с ID={id} не найдено.", "ROOM_NOT_FOUND");
        }

        var block = room.BlockEntity
            ?? await _dbContext.DormitoryBlocks.FirstOrDefaultAsync(b => b.Id == room.BlockId, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус с ID={room.BlockId} не найден.", "BLOCK_NOT_FOUND");
        }

        if (!block.IsActive)
        {
            throw new ConflictException(
                $"Нельзя восстановить помещение «{room.RoomNumber}», пока корпус «{block.Name}» архивирован.",
                "BLOCK_INACTIVE");
        }

        if (room.Floor > block.FloorsCount)
        {
            throw new ConflictException(
                $"Нельзя восстановить помещение «{room.RoomNumber}» на {room.Floor}-м этаже: этажность корпуса «{block.Name}» составляет {block.FloorsCount}.",
                "FLOOR_EXCEEDS_BLOCK");
        }

        if (!room.IsServiceRoom && room.Floor < Room.MinimumLivingFloor)
        {
            throw new ConflictException(
                $"Нельзя восстановить жилую комнату «{room.RoomNumber}» на {room.Floor}-м этаже: жилые комнаты начинаются со 2-го этажа.",
                "LIVING_ROOM_ON_FIRST_FLOOR");
        }

        await EnsureRoomNumberUniqueAmongActiveAsync(block.Id, block.Name, room.RoomNumber, excludeRoomId: room.Id, cancellationToken);

        room.Restore();
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapRoomsWithOccupancyAsync([room], cancellationToken);
        return mapped[0];
    }

    private async Task EnsureRoomNumberUniqueAmongActiveAsync(
        int blockId,
        string blockName,
        string roomNumber,
        int? excludeRoomId,
        CancellationToken cancellationToken)
    {
        var existingNumbers = await _dbContext.Rooms
            .AsNoTracking()
            .Where(r => r.BlockId == blockId && !r.IsArchived && (!excludeRoomId.HasValue || r.Id != excludeRoomId.Value))
            .Select(r => r.RoomNumber)
            .ToListAsync(cancellationToken);

        if (existingNumbers.Any(n => string.Equals(n, roomNumber, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException(
                $"В корпусе «{blockName}» уже существует активное помещение с номером «{roomNumber}».",
                "ROOM_NUMBER_CONFLICT");
        }
    }

    private async Task<IReadOnlyList<RoomResponse>> MapRoomsWithOccupancyAsync(
        IReadOnlyList<Room> rooms,
        CancellationToken cancellationToken)
    {
        if (rooms.Count == 0)
        {
            return [];
        }

        var roomIds = rooms.Select(r => r.Id).ToList();

        var activeOccupancy = await _dbContext.AccommodationHistory
            .AsNoTracking()
            .Where(ah => roomIds.Contains(ah.RoomId) && ah.EvictedAt == null)
            .GroupBy(ah => ah.RoomId)
            .Select(g => new { RoomId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RoomId, x => x.Count, cancellationToken);

        return rooms.Select(r =>
        {
            var occupied = activeOccupancy.GetValueOrDefault(r.Id, 0);
            var free = r.IsServiceRoom || r.IsArchived
                ? 0
                : Math.Max(0, r.Capacity - occupied);

            var equipment = r.Equipment
                .OrderBy(e => e.ItemName)
                .Select(e => new RoomEquipmentResponse(e.Id, e.ItemName, e.Quantity))
                .ToList();

            return new RoomResponse(
                Id: r.Id,
                BlockId: r.BlockId,
                Block: r.Block,
                RoomNumber: r.RoomNumber,
                Floor: r.Floor,
                IsServiceRoom: r.IsServiceRoom,
                Capacity: r.Capacity,
                OccupiedSpaces: occupied,
                FreeSpaces: free,
                GenderPreference: r.GenderPreference,
                RoomType: r.RoomType,
                HasBalcony: r.HasBalcony,
                Notes: r.Notes,
                ServiceTypeId: r.ServiceTypeId,
                ServiceTypeCode: r.ServiceType?.Code,
                ServiceTypeName: r.ServiceType?.Name,
                OperatingHours: r.OperatingHours,
                StatusNotes: r.StatusNotes,
                IsArchived: r.IsArchived,
                Equipment: equipment);
        }).ToList();
    }
}
