using Dormitory.Application.Common.Interfaces;
using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Identity;
using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Dormitory.Infrastructure.Persistence;

/// <summary>
/// Идемпотентная демонстрационная инициализация единственного профиля студента (Алишер Каримов),
/// его факультета и активного заселения в комнату 204Б (без жёстко заданных паролей и создания пользователей).
/// </summary>
public sealed class DemoStudentSeeder : IDemoStudentSeeder
{
    public const string DemoFacultyCode = "SE";
    public const string DemoFacultyName = "Программная инженерия";
    public const string DemoStudentFullName = "Каримов Алишер Рустамович";
    public const string DemoStudentShortFullName = "Алишер Каримов";
    public const string DemoStudentPassportData = "4518 789123";
    public const string DemoStudentPassportHash = "DEMO_ALISHER_KARIMOV_4518_789123";
    public const string DemoStudentPhone = "+992 (918) 43-21-00";
    public const string DemoStudentRoomNumber = "204Б";
    public const string DemoStudentEmail = "alisher@student.univ.ru";
    public const string LegacyDemoStudentEmail = "alisher.karimov@student.univ.ru";
    public const string DemoStudentUserName = "alisher";

    private readonly DormitoryDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ILogger<DemoStudentSeeder> _logger;

    public DemoStudentSeeder(
        DormitoryDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        ILogger<DemoStudentSeeder> logger)
    {
        _dbContext = dbContext;
        _userManager = userManager;
        _logger = logger;
    }

    public async Task<DemoStudentSeedResult> SeedAsync(CancellationToken cancellationToken = default)
    {
        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var now = DateTimeOffset.UtcNow;
        var facultyCreated = false;
        var studentCreated = false;
        var accommodationCreated = false;
        var userLinked = false;

        // 1. Факультет (идемпотентно по коду или названию)
        var faculties = await _dbContext.Faculties.ToListAsync(cancellationToken);
        var faculty = faculties.FirstOrDefault(f =>
            string.Equals(f.Name, DemoFacultyName, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(f.Code, DemoFacultyCode, StringComparison.OrdinalIgnoreCase));

        if (faculty is null)
        {
            faculty = new Faculty(DemoFacultyCode, DemoFacultyName, isActive: true);
            _dbContext.Faculties.Add(faculty);
            await _dbContext.SaveChangesAsync(cancellationToken);
            facultyCreated = true;
        }

        // 2. Запись Student для Алишера (строго без дублей)
        var student = await _dbContext.Students
            .FirstOrDefaultAsync(
                s => s.PassportHash == DemoStudentPassportHash ||
                     (!s.IsArchived &&
                      (s.FullName == DemoStudentFullName || s.FullName == DemoStudentShortFullName)),
                cancellationToken);

        if (student is null)
        {
            student = new Student(
                fullName: DemoStudentFullName,
                facultyId: faculty.Id,
                course: 3,
                passportData: DemoStudentPassportData,
                passportHash: DemoStudentPassportHash,
                phone: DemoStudentPhone,
                status: "Проживает",
                gender: "мужской",
                createdAt: now);

            _dbContext.Students.Add(student);
            await _dbContext.SaveChangesAsync(cancellationToken);
            studentCreated = true;
        }

        // 3. Активное заселение в жилую комнату 204Б (если ещё нет активного проживания и есть свободное место)
        var hasActiveStay = await _dbContext.AccommodationHistory
            .AsNoTracking()
            .AnyAsync(ah => ah.StudentId == student.Id && ah.EvictedAt == null, cancellationToken);

        if (!hasActiveStay)
        {
            var targetRoom = await _dbContext.Rooms
                .AsNoTracking()
                .Where(r => !r.IsArchived &&
                            !r.IsServiceRoom &&
                            r.Floor >= Room.MinimumLivingFloor &&
                            r.RoomNumber == DemoStudentRoomNumber)
                .FirstOrDefaultAsync(cancellationToken);

            if (targetRoom is not null)
            {
                var currentOccupancy = await _dbContext.AccommodationHistory
                    .AsNoTracking()
                    .CountAsync(ah => ah.RoomId == targetRoom.Id && ah.EvictedAt == null, cancellationToken);

                if (currentOccupancy < targetRoom.Capacity)
                {
                    var stay = new AccommodationHistory(
                        studentId: student.Id,
                        roomId: targetRoom.Id,
                        settledAt: new DateOnly(2024, 9, 1),
                        createdAt: now);

                    _dbContext.AccommodationHistory.Add(stay);
                    await _dbContext.SaveChangesAsync(cancellationToken);
                    accommodationCreated = true;
                }
            }
        }

        // 4. Безопасная привязка к уже существующей учётной записи Identity Алишера (без создания дубля и без смены пароля)
        if (!student.UserId.HasValue)
        {
            var existingAlisherUser = await FindExistingAlisherUserAsync(student.Id, cancellationToken);
            if (existingAlisherUser is not null)
            {
                student.LinkUserAccount(existingAlisherUser.Id, now);
                await _dbContext.SaveChangesAsync(cancellationToken);
                userLinked = true;
            }
        }

        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        _logger.LogInformation(
            "Демо-профиль студента: StudentId={StudentId}, FacultyCreated={FacultyCreated}, StudentCreated={StudentCreated}, AccommodationCreated={AccommodationCreated}, UserLinked={UserLinked}.",
            student.Id,
            facultyCreated,
            studentCreated,
            accommodationCreated,
            userLinked);

        return new DemoStudentSeedResult(
            StudentId: student.Id,
            FacultyCreated: facultyCreated,
            StudentCreated: studentCreated,
            AccommodationCreated: accommodationCreated,
            UserLinked: userLinked);
    }

    private async Task<ApplicationUser?> FindExistingAlisherUserAsync(
        int currentStudentId,
        CancellationToken cancellationToken)
    {
        var candidateUsers = new List<ApplicationUser>();

        var primaryByEmail = await _userManager.FindByEmailAsync(DemoStudentEmail);
        if (primaryByEmail is not null)
        {
            candidateUsers.Add(primaryByEmail);
        }

        var legacyByEmail = await _userManager.FindByEmailAsync(LegacyDemoStudentEmail);
        if (legacyByEmail is not null && candidateUsers.All(u => u.Id != legacyByEmail.Id))
        {
            candidateUsers.Add(legacyByEmail);
        }

        var byUserName = await _userManager.FindByNameAsync(DemoStudentUserName);
        if (byUserName is not null &&
            candidateUsers.All(u => u.Id != byUserName.Id) &&
            IsCompatibleAlisherFullName(byUserName.FullName))
        {
            candidateUsers.Add(byUserName);
        }

        foreach (var candidate in candidateUsers)
        {
            if (!candidate.IsActive)
            {
                continue;
            }

            if (!await _userManager.IsInRoleAsync(candidate, SystemRoles.Student))
            {
                continue;
            }

            var alreadyBoundElsewhere = await _dbContext.Students
                .AsNoTracking()
                .AnyAsync(s => s.UserId == candidate.Id && s.Id != currentStudentId, cancellationToken);

            if (!alreadyBoundElsewhere)
            {
                return candidate;
            }
        }

        return null;
    }

    private static bool IsCompatibleAlisherFullName(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName))
        {
            return false;
        }

        var tokens = fullName
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(t => t.ToLowerInvariant())
            .ToHashSet();

        return tokens.Contains("алишер") && tokens.Contains("каримов");
    }
}
