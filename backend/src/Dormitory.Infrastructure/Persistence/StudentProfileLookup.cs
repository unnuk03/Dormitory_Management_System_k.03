using System.Globalization;
using Dormitory.Application.Auth.Models;
using Dormitory.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Dormitory.Infrastructure.Persistence;

public sealed class StudentProfileLookup : IStudentProfileLookup
{
    private readonly DormitoryDbContext _dbContext;

    public StudentProfileLookup(DormitoryDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<int?> FindActiveStudentIdByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return null;
        }

        return await _dbContext.Students
            .AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsArchived)
            .Select(s => (int?)s.Id)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<StudentProfileResponse?> FindActiveStudentProfileByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return null;
        }

        var row = await _dbContext.Students
            .AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsArchived)
            .Select(s => new
            {
                s.Id,
                s.FullName,
                FacultyName = s.Faculty != null ? s.Faculty.Name : string.Empty,
                s.Course,
                s.PassportData,
                s.Phone,
                s.Status,
                s.Gender,
                s.AvatarUrl,
                ActiveStay = s.AccommodationHistory
                    .Where(ah => ah.EvictedAt == null)
                    .OrderByDescending(ah => ah.SettledAt)
                    .Select(ah => new
                    {
                        ah.RoomId,
                        RoomNumber = ah.Room != null ? ah.Room.RoomNumber : null,
                        Block = ah.Room != null ? ah.Room.Block : null,
                        Floor = ah.Room != null ? (short?)ah.Room.Floor : null,
                        ah.SettledAt
                    })
                    .FirstOrDefault()
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        return new StudentProfileResponse(
            Id: row.Id,
            FullName: row.FullName,
            Faculty: row.FacultyName,
            Course: row.Course,
            PassportData: row.PassportData,
            Phone: row.Phone,
            Status: row.Status,
            Gender: row.Gender,
            AvatarUrl: row.AvatarUrl,
            RoomId: row.ActiveStay?.RoomId,
            RoomNumber: row.ActiveStay?.RoomNumber,
            Block: row.ActiveStay?.Block,
            Floor: row.ActiveStay?.Floor,
            SettlementDate: row.ActiveStay?.SettledAt.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
    }
}

