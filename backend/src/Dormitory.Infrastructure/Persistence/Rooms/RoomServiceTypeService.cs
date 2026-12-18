using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Infrastructure.Persistence.Rooms;

public sealed class RoomServiceTypeService : IRoomServiceTypeService
{
    private readonly DormitoryDbContext _dbContext;

    public RoomServiceTypeService(DormitoryDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<RoomServiceTypeResponse>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        var items = await _dbContext.RoomServiceTypes
            .AsNoTracking()
            .OrderBy(t => t.Id)
            .ToListAsync(cancellationToken);

        return items
            .Select(t => new RoomServiceTypeResponse(
                Id: t.Id,
                Code: t.Code,
                Name: t.Name,
                CanBeAssignedForStudentDuty: t.CanBeAssignedForStudentDuty,
                IsLegacyArchitecturalElement: t.IsLegacyArchitecturalElement))
            .ToList();
    }
}
