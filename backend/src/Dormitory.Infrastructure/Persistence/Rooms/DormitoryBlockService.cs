using Dormitory.Application.Common.Exceptions;
using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Dormitory.Domain.Rooms;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Infrastructure.Persistence.Rooms;

public sealed class DormitoryBlockService : IDormitoryBlockService
{
    private readonly DormitoryDbContext _dbContext;

    public DormitoryBlockService(DormitoryDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<DormitoryBlockResponse>> GetAllAsync(
        bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.DormitoryBlocks.AsNoTracking();

        if (isActive.HasValue)
        {
            query = query.Where(b => b.IsActive == isActive.Value);
        }

        var blocks = await query
            .OrderBy(b => b.Name)
            .ToListAsync(cancellationToken);

        return await MapWithStatsAsync(blocks, cancellationToken);
    }

    public async Task<DormitoryBlockResponse> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var block = await _dbContext.DormitoryBlocks
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус общежития с ID={id} не найден.", "BLOCK_NOT_FOUND");
        }

        var mapped = await MapWithStatsAsync([block], cancellationToken);
        return mapped[0];
    }

    public async Task<DormitoryBlockResponse> CreateAsync(
        CreateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var code = request.Code.Trim();
        var name = request.Name.Trim();
        var suffix = request.RoomSuffix.Trim();

        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(suffix))
        {
            throw new BusinessValidationException("Код, название и суффикс корпуса обязательны.");
        }

        if (request.FloorsCount < 2)
        {
            throw new BusinessValidationException(
                "Корпус должен содержать минимум 2 этажа: 1-й служебный и не менее одного жилого (2+).",
                "INVALID_FLOORS_COUNT");
        }

        if (request.LivingRoomsPerFloor < 1)
        {
            throw new BusinessValidationException(
                "Количество жилых комнат на этаже должно быть не меньше 1.",
                "INVALID_ROOMS_PER_FLOOR");
        }

        var existingBlocks = await _dbContext.DormitoryBlocks
            .AsNoTracking()
            .Select(b => new { b.Code, b.Name })
            .ToListAsync(cancellationToken);

        if (existingBlocks.Any(b => string.Equals(b.Code, code, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException($"Корпус с кодом «{code}» уже существует.", "BLOCK_CODE_CONFLICT");
        }

        if (existingBlocks.Any(b => string.Equals(b.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException($"Корпус с названием «{name}» уже существует.", "BLOCK_NAME_CONFLICT");
        }

        DormitoryBlock block;
        try
        {
            block = new DormitoryBlock(
                code: code,
                name: name,
                roomSuffix: suffix,
                floorsCount: request.FloorsCount,
                livingRoomsPerFloor: request.LivingRoomsPerFloor,
                hasElevator: request.HasElevator,
                isActive: true);
        }
        catch (ArgumentException ex)
        {
            throw new BusinessValidationException(ex.Message);
        }

        _dbContext.DormitoryBlocks.Add(block);
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapWithStatsAsync([block], cancellationToken);
        return mapped[0];
    }

    public async Task<DormitoryBlockResponse> UpdateAsync(
        int id,
        UpdateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var block = await _dbContext.DormitoryBlocks
            .Include(b => b.Rooms)
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус общежития с ID={id} не найден.", "BLOCK_NOT_FOUND");
        }

        var name = request.Name.Trim();
        var suffix = request.RoomSuffix.Trim();

        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(suffix))
        {
            throw new BusinessValidationException("Название и суффикс корпуса не могут быть пустыми.");
        }

        if (request.FloorsCount < 2)
        {
            throw new BusinessValidationException(
                "Нельзя задать меньше 2 этажей: 1-й этаж всегда служебный, жилые начинаются со 2-го.",
                "INVALID_FLOORS_COUNT");
        }

        if (request.LivingRoomsPerFloor < 1)
        {
            throw new BusinessValidationException(
                "Количество жилых комнат на этаже должно быть не меньше 1.",
                "INVALID_ROOMS_PER_FLOOR");
        }

        var duplicateName = await _dbContext.DormitoryBlocks
            .AsNoTracking()
            .Where(b => b.Id != id)
            .Select(b => b.Name)
            .ToListAsync(cancellationToken);

        if (duplicateName.Any(n => string.Equals(n, name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException($"Корпус с названием «{name}» уже существует.", "BLOCK_NAME_CONFLICT");
        }

        // Нельзя уменьшать количество этажей, если на удаляемых этажах остаются активные комнаты
        var activeFloorsAboveTarget = block.Rooms
            .Where(r => !r.IsArchived && r.Floor > request.FloorsCount)
            .Select(r => r.Floor)
            .ToList();

        if (activeFloorsAboveTarget.Count > 0)
        {
            var maxActiveFloor = activeFloorsAboveTarget.Max();
            throw new ConflictException(
                $"Нельзя уменьшить этажность корпуса «{block.Name}» до {request.FloorsCount}: на {maxActiveFloor}-м этаже остаются активные комнаты.",
                "BLOCK_FLOORS_HAVE_ACTIVE_ROOMS");
        }

        var activeRoomIds = block.Rooms.Select(r => r.Id).ToList();
        short maxOccupiedFloor = 0;
        if (activeRoomIds.Count > 0)
        {
            var occupiedRoomIds = await _dbContext.AccommodationHistory
                .AsNoTracking()
                .Where(ah => activeRoomIds.Contains(ah.RoomId) && ah.EvictedAt == null)
                .Select(ah => ah.RoomId)
                .Distinct()
                .ToListAsync(cancellationToken);

            if (occupiedRoomIds.Count > 0)
            {
                maxOccupiedFloor = block.Rooms
                    .Where(r => occupiedRoomIds.Contains(r.Id))
                    .Max(r => r.Floor);
            }
        }

        try
        {
            block.UpdateStructure(
                floorsCount: request.FloorsCount,
                livingRoomsPerFloor: request.LivingRoomsPerFloor,
                hasElevator: request.HasElevator,
                maxOccupiedFloor: maxOccupiedFloor);

            block.Rename(name, suffix);
        }
        catch (ArgumentException ex)
        {
            throw new BusinessValidationException(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            throw new ConflictException(ex.Message, "BLOCK_STRUCTURE_CONFLICT");
        }

        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapWithStatsAsync([block], cancellationToken);
        return mapped[0];
    }

    public async Task<DormitoryBlockResponse> ArchiveAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var block = await _dbContext.DormitoryBlocks
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус общежития с ID={id} не найден.", "BLOCK_NOT_FOUND");
        }

        var hasActiveResidents = await _dbContext.AccommodationHistory
            .AsNoTracking()
            .AnyAsync(ah =>
                ah.EvictedAt == null &&
                _dbContext.Rooms.Any(r => r.Id == ah.RoomId && r.BlockId == id),
                cancellationToken);

        if (hasActiveResidents)
        {
            throw new ConflictException(
                $"Нельзя архивировать корпус «{block.Name}», пока в его комнатах проживают студенты.",
                "BLOCK_HAS_ACTIVE_RESIDENTS");
        }

        block.SetActive(false);
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapWithStatsAsync([block], cancellationToken);
        return mapped[0];
    }

    public async Task<DormitoryBlockResponse> RestoreAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var block = await _dbContext.DormitoryBlocks
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (block is null)
        {
            throw new EntityNotFoundException($"Корпус общежития с ID={id} не найден.", "BLOCK_NOT_FOUND");
        }

        block.SetActive(true);
        await _dbContext.SaveChangesWithTranslationAsync(cancellationToken);

        var mapped = await MapWithStatsAsync([block], cancellationToken);
        return mapped[0];
    }

    private async Task<IReadOnlyList<DormitoryBlockResponse>> MapWithStatsAsync(
        IReadOnlyList<DormitoryBlock> blocks,
        CancellationToken cancellationToken)
    {
        if (blocks.Count == 0)
        {
            return [];
        }

        var blockIds = blocks.Select(b => b.Id).ToList();

        var rooms = await _dbContext.Rooms
            .AsNoTracking()
            .Where(r => blockIds.Contains(r.BlockId))
            .Select(r => new
            {
                r.Id,
                r.BlockId,
                r.IsServiceRoom,
                r.IsArchived,
                r.Capacity
            })
            .ToListAsync(cancellationToken);

        var roomIds = rooms.Select(r => r.Id).ToList();

        var activeOccupancy = roomIds.Count > 0
            ? await _dbContext.AccommodationHistory
                .AsNoTracking()
                .Where(ah => roomIds.Contains(ah.RoomId) && ah.EvictedAt == null)
                .GroupBy(ah => ah.RoomId)
                .Select(g => new { RoomId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.RoomId, x => x.Count, cancellationToken)
            : new Dictionary<int, int>();

        var result = new List<DormitoryBlockResponse>(blocks.Count);

        foreach (var block in blocks)
        {
            var blockRooms = rooms.Where(r => r.BlockId == block.Id).ToList();
            var activeLiving = blockRooms.Where(r => !r.IsArchived && !r.IsServiceRoom).ToList();
            var activeService = blockRooms.Where(r => !r.IsArchived && r.IsServiceRoom).ToList();
            var archived = blockRooms.Count(r => r.IsArchived);

            var totalCapacity = activeLiving.Sum(r => (int)r.Capacity);
            var occupied = activeLiving.Sum(r => activeOccupancy.GetValueOrDefault(r.Id, 0));
            var free = Math.Max(0, totalCapacity - occupied);

            result.Add(new DormitoryBlockResponse(
                Id: block.Id,
                Code: block.Code,
                Name: block.Name,
                RoomSuffix: block.RoomSuffix,
                FloorsCount: block.FloorsCount,
                LivingRoomsPerFloor: block.LivingRoomsPerFloor,
                HasElevator: block.HasElevator,
                IsActive: block.IsActive,
                CreatedAt: block.CreatedAt,
                LivingRoomsCount: activeLiving.Count,
                ServiceRoomsCount: activeService.Count,
                ArchivedRoomsCount: archived,
                TotalCapacity: totalCapacity,
                OccupiedSpaces: occupied,
                FreeSpaces: free));
        }

        return result;
    }
}
