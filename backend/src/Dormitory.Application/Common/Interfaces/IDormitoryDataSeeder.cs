namespace Dormitory.Application.Common.Interfaces;

public interface IDormitoryDataSeeder
{
    Task<DormitorySeedResult> SeedAsync(CancellationToken cancellationToken = default);
}

public sealed record DormitorySeedResult(
    int BlocksCreated,
    int ServiceTypesCreated,
    int ServiceRoomsCreated,
    int LivingRoomsCreated,
    int EquipmentItemsCreated);

public interface IDemoStudentSeeder
{
    Task<DemoStudentSeedResult> SeedAsync(CancellationToken cancellationToken = default);
}

public sealed record DemoStudentSeedResult(
    int? StudentId,
    bool FacultyCreated,
    bool StudentCreated,
    bool AccommodationCreated,
    bool UserLinked);

