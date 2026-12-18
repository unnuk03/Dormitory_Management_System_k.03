using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Invitations;
using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;
using Dormitory.Infrastructure.Identity;
using Dormitory.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

namespace Dormitory.Tests.Unit;

public sealed class DomainEntityModelConfigurationTests
{
    private static DormitoryDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<DormitoryDbContext>()
            .UseNpgsql("Host=localhost;Port=5432;Database=dormitory_model_test;Username=postgres")
            .Options;

        return new DormitoryDbContext(options);
    }

    [Fact]
    public void Model_ShouldContainAllDomainEntitiesWithExpectedTableNames()
    {
        using var context = CreateContext();

        Assert.Equal("faculties", GetEntity(context, typeof(Faculty)).GetTableName());
        Assert.Equal("students", GetEntity(context, typeof(Student)).GetTableName());
        Assert.Equal("dormitory_blocks", GetEntity(context, typeof(DormitoryBlock)).GetTableName());
        Assert.Equal("room_service_types", GetEntity(context, typeof(RoomServiceType)).GetTableName());
        Assert.Equal("rooms", GetEntity(context, typeof(Room)).GetTableName());
        Assert.Equal("room_equipment", GetEntity(context, typeof(RoomEquipment)).GetTableName());
        Assert.Equal("accommodation_history", GetEntity(context, typeof(AccommodationHistory)).GetTableName());
        Assert.Equal("student_account_invitations", GetEntity(context, typeof(StudentAccountInvitation)).GetTableName());
    }

    [Fact]
    public void Faculty_ShouldMapColumnsTypesAndUniqueIndexes()
    {
        using var context = CreateContext();
        var entity = GetEntity(context, typeof(Faculty));

        AssertColumn(entity, nameof(Faculty.Id), "id", "integer", isNullable: false);
        AssertColumn(entity, nameof(Faculty.Code), "code", "varchar", isNullable: false);
        AssertColumn(entity, nameof(Faculty.Name), "name", "varchar", isNullable: false);
        AssertColumn(entity, nameof(Faculty.IsActive), "is_active", "boolean", isNullable: false);

        AssertUniqueIndex(entity, "ux_faculties_code", nameof(Faculty.Code));
        AssertUniqueIndex(entity, "ux_faculties_name", nameof(Faculty.Name));
    }

    [Fact]
    public void Student_ShouldMapColumnsTypesNullablesUniqueIndexesAndForeignKeys()
    {
        using var context = CreateContext();
        var entity = GetEntity(context, typeof(Student));

        Assert.Null(entity.FindProperty("CurrentRoomId"));

        AssertColumn(entity, nameof(Student.Id), "id", "integer", isNullable: false);
        AssertColumn(entity, nameof(Student.UserId), "user_id", "uuid", isNullable: true);
        AssertColumn(entity, nameof(Student.FullName), "full_name", "varchar(200)", isNullable: false, maxLength: 200);
        AssertColumn(entity, nameof(Student.FacultyId), "faculty_id", "integer", isNullable: false);
        AssertColumn(entity, nameof(Student.Course), "course", "smallint", isNullable: false);
        AssertColumn(entity, nameof(Student.PassportData), "passport_data", "text", isNullable: false);
        AssertColumn(entity, nameof(Student.PassportHash), "passport_hash", "varchar(128)", isNullable: false, maxLength: 128);
        AssertColumn(entity, nameof(Student.Phone), "phone", "varchar(50)", isNullable: false, maxLength: 50);
        AssertColumn(entity, nameof(Student.Status), "status", "varchar", isNullable: false);
        AssertColumn(entity, nameof(Student.Gender), "gender", "varchar", isNullable: false);
        AssertColumn(entity, nameof(Student.AvatarUrl), "avatar_url", "text", isNullable: true);
        AssertColumn(entity, nameof(Student.IsArchived), "is_archived", "boolean", isNullable: false);
        AssertColumn(entity, nameof(Student.CreatedAt), "created_at", "timestamptz", isNullable: false);
        AssertColumn(entity, nameof(Student.UpdatedAt), "updated_at", "timestamptz", isNullable: false);

        var userIdIndex = AssertUniqueIndex(entity, "ux_students_user_id", nameof(Student.UserId));
        Assert.Equal("user_id IS NOT NULL", userIdIndex.GetFilter());
        AssertUniqueIndex(entity, "ux_students_passport_hash", nameof(Student.PassportHash));

        AssertForeignKey(entity, typeof(Faculty), DeleteBehavior.Restrict, nameof(Student.FacultyId));
        AssertForeignKey(entity, typeof(ApplicationUser), DeleteBehavior.Restrict, nameof(Student.UserId));
    }

    [Fact]
    public void RoomAndBlockAndServiceTypeAndEquipment_ShouldMapCompositeKeyUniqueIndexesAndConstraints()
    {
        using var context = CreateContext();

        var blockEntity = GetEntity(context, typeof(DormitoryBlock));
        AssertColumn(blockEntity, nameof(DormitoryBlock.Id), "id", "integer", isNullable: false);
        AssertColumn(blockEntity, nameof(DormitoryBlock.Code), "code", "varchar(30)", isNullable: false, maxLength: 30);
        AssertColumn(blockEntity, nameof(DormitoryBlock.Name), "name", "varchar(100)", isNullable: false, maxLength: 100);
        AssertColumn(blockEntity, nameof(DormitoryBlock.RoomSuffix), "room_suffix", "varchar(10)", isNullable: false, maxLength: 10);
        AssertColumn(blockEntity, nameof(DormitoryBlock.FloorsCount), "floors_count", "smallint", isNullable: false);
        AssertColumn(blockEntity, nameof(DormitoryBlock.LivingRoomsPerFloor), "living_rooms_per_floor", "smallint", isNullable: false);
        AssertColumn(blockEntity, nameof(DormitoryBlock.HasElevator), "has_elevator", "boolean", isNullable: false);
        AssertColumn(blockEntity, nameof(DormitoryBlock.IsActive), "is_active", "boolean", isNullable: false);
        AssertColumn(blockEntity, nameof(DormitoryBlock.CreatedAt), "created_at", "timestamptz", isNullable: false);
        AssertUniqueIndex(blockEntity, "ux_dormitory_blocks_code", nameof(DormitoryBlock.Code));
        AssertUniqueIndex(blockEntity, "ux_dormitory_blocks_name", nameof(DormitoryBlock.Name));

        var designTimeBlock = context.GetService<IDesignTimeModel>()
            .Model
            .FindEntityType(typeof(DormitoryBlock));
        Assert.NotNull(designTimeBlock);
        Assert.Contains(designTimeBlock.GetCheckConstraints(), c => c.Name == "ck_dormitory_blocks_floors_count" && c.Sql == "floors_count >= 2");

        var serviceType = GetEntity(context, typeof(RoomServiceType));
        AssertColumn(serviceType, nameof(RoomServiceType.Id), "id", "integer", isNullable: false);
        AssertColumn(serviceType, nameof(RoomServiceType.Code), "code", "varchar(30)", isNullable: false, maxLength: 30);
        AssertColumn(serviceType, nameof(RoomServiceType.Name), "name", "varchar(100)", isNullable: false, maxLength: 100);
        AssertUniqueIndex(serviceType, "ux_room_service_types_code", nameof(RoomServiceType.Code));
        AssertUniqueIndex(serviceType, "ux_room_service_types_name", nameof(RoomServiceType.Name));

        var designTimeServiceType = context.GetService<IDesignTimeModel>()
            .Model
            .FindEntityType(typeof(RoomServiceType));
        Assert.NotNull(designTimeServiceType);
        var serviceCodeCheck = designTimeServiceType.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_room_service_types_code_allowed");
        Assert.NotNull(serviceCodeCheck);
        Assert.Contains("'commandant_office'", serviceCodeCheck.Sql);

        var room = GetEntity(context, typeof(Room));
        Assert.Null(room.FindProperty("FreeSpaces"));

        AssertColumn(room, nameof(Room.Id), "id", "integer", isNullable: false);
        AssertColumn(room, nameof(Room.BlockId), "block_id", "integer", isNullable: false);
        AssertColumn(room, nameof(Room.RoomNumber), "room_number", "varchar(30)", isNullable: false, maxLength: 30);
        AssertColumn(room, nameof(Room.Block), "block", "varchar", isNullable: false);
        AssertColumn(room, nameof(Room.Floor), "floor", "smallint", isNullable: false);
        AssertColumn(room, nameof(Room.IsServiceRoom), "is_service_room", "boolean", isNullable: false);
        AssertColumn(room, nameof(Room.Capacity), "capacity", "smallint", isNullable: false);
        AssertColumn(room, nameof(Room.GenderPreference), "gender_preference", "varchar", isNullable: true);
        AssertColumn(room, nameof(Room.RoomType), "room_type", "varchar", isNullable: true);
        AssertColumn(room, nameof(Room.HasBalcony), "has_balcony", "boolean", isNullable: false);
        AssertColumn(room, nameof(Room.Notes), "notes", "text", isNullable: true);
        AssertColumn(room, nameof(Room.ServiceTypeId), "service_type_id", "integer", isNullable: true);
        AssertColumn(room, nameof(Room.OperatingHours), "operating_hours", "varchar", isNullable: true);
        AssertColumn(room, nameof(Room.StatusNotes), "status_notes", "text", isNullable: true);
        AssertColumn(room, nameof(Room.IsArchived), "is_archived", "boolean", isNullable: false);

        var designTimeRoom = context.GetService<IDesignTimeModel>()
            .Model
            .FindEntityType(typeof(Room));
        Assert.NotNull(designTimeRoom);

        Assert.Null(designTimeRoom.GetCheckConstraints().FirstOrDefault(c => c.Name == "ck_rooms_block_allowed"));

        var floorPurposeCheck = designTimeRoom.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_rooms_floor_purpose_consistency");
        Assert.NotNull(floorPurposeCheck);
        Assert.Equal("(is_service_room = false AND floor >= 2) OR (is_service_room = true)", floorPurposeCheck.Sql);

        var serviceConsistencyCheck = designTimeRoom.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_rooms_service_type_consistency");
        Assert.NotNull(serviceConsistencyCheck);
        Assert.Equal(
            "(is_service_room = false AND service_type_id IS NULL) OR (is_service_room = true AND service_type_id IS NOT NULL)",
            serviceConsistencyCheck.Sql);

        var capacityConsistencyCheck = designTimeRoom.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_rooms_capacity_consistency");
        Assert.NotNull(capacityConsistencyCheck);
        Assert.Equal(
            "(is_service_room = false AND capacity >= 1) OR (is_service_room = true AND capacity = 0)",
            capacityConsistencyCheck.Sql);

        var compositeAltKey = room.GetKeys().FirstOrDefault(k =>
            !k.IsPrimaryKey() &&
            k.Properties.Select(p => p.Name).SequenceEqual([nameof(Room.Id), nameof(Room.IsServiceRoom)]));
        Assert.NotNull(compositeAltKey);
        Assert.Equal("ak_rooms_id_is_service_room", compositeAltKey.GetName());

        Assert.Null(room.GetIndexes().FirstOrDefault(i => i.GetDatabaseName() == "ux_rooms_block_room_number"));
        var activeRoomNumberIndex = AssertUniqueIndex(
            room,
            "ux_rooms_block_id_room_number_active",
            nameof(Room.BlockId),
            nameof(Room.RoomNumber));
        Assert.Equal("is_archived = false", activeRoomNumberIndex.GetFilter());

        AssertForeignKey(room, typeof(DormitoryBlock), DeleteBehavior.Restrict, nameof(Room.BlockId));
        AssertForeignKey(room, typeof(RoomServiceType), DeleteBehavior.Restrict, nameof(Room.ServiceTypeId));

        var equipment = GetEntity(context, typeof(RoomEquipment));
        AssertColumn(equipment, nameof(RoomEquipment.Id), "id", "integer", isNullable: false);
        AssertColumn(equipment, nameof(RoomEquipment.RoomId), "room_id", "integer", isNullable: false);
        AssertColumn(equipment, nameof(RoomEquipment.ItemName), "item_name", "varchar(150)", isNullable: false, maxLength: 150);
        AssertColumn(equipment, nameof(RoomEquipment.Quantity), "quantity", "smallint", isNullable: false);
        AssertUniqueIndex(equipment, "ux_room_equipment_room_id_item_name", nameof(RoomEquipment.RoomId), nameof(RoomEquipment.ItemName));
        AssertForeignKey(equipment, typeof(Room), DeleteBehavior.Cascade, nameof(RoomEquipment.RoomId));

        var designTimeEquipment = context.GetService<IDesignTimeModel>()
            .Model
            .FindEntityType(typeof(RoomEquipment));
        Assert.NotNull(designTimeEquipment);
        var equipmentQuantityCheck = designTimeEquipment.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_room_equipment_quantity_positive");
        Assert.NotNull(equipmentQuantityCheck);
        Assert.Equal("quantity > 0", equipmentQuantityCheck.Sql);
    }

    [Fact]
    public void AccommodationHistory_ShouldMapCompositeRoomFkCheckConstraintAndColumns()
    {
        using var context = CreateContext();
        var entity = GetEntity(context, typeof(AccommodationHistory));

        AssertColumn(entity, nameof(AccommodationHistory.Id), "id", "integer", isNullable: false);
        AssertColumn(entity, nameof(AccommodationHistory.StudentId), "student_id", "integer", isNullable: false);
        AssertColumn(entity, nameof(AccommodationHistory.RoomId), "room_id", "integer", isNullable: false);
        AssertColumn(entity, nameof(AccommodationHistory.RoomIsService), "room_is_service", "boolean", isNullable: false);
        AssertColumn(entity, nameof(AccommodationHistory.SettledAt), "settled_at", "date", isNullable: false);
        AssertColumn(entity, nameof(AccommodationHistory.EvictedAt), "evicted_at", "date", isNullable: true);
        AssertColumn(entity, nameof(AccommodationHistory.EvictionReason), "eviction_reason", "text", isNullable: true);
        AssertColumn(entity, nameof(AccommodationHistory.SettledByUserId), "settled_by_user_id", "uuid", isNullable: true);
        AssertColumn(entity, nameof(AccommodationHistory.EvictedByUserId), "evicted_by_user_id", "uuid", isNullable: true);
        AssertColumn(entity, nameof(AccommodationHistory.CreatedAt), "created_at", "timestamptz", isNullable: false);

        var roomIsServiceProp = entity.FindProperty(nameof(AccommodationHistory.RoomIsService));
        Assert.NotNull(roomIsServiceProp);
        Assert.Equal(false, roomIsServiceProp.GetDefaultValue());

        var designTimeEntity = context.GetService<IDesignTimeModel>()
            .Model
            .FindEntityType(typeof(AccommodationHistory));
        Assert.NotNull(designTimeEntity);

        var checkConstraint = designTimeEntity.GetCheckConstraints()
            .FirstOrDefault(c => c.Name == "ck_accommodation_history_room_is_service_false");
        Assert.NotNull(checkConstraint);
        Assert.Equal("room_is_service = false", checkConstraint.Sql);

        var activeAccommodationIndex = AssertUniqueIndex(
            entity,
            "ux_active_accommodation_per_student",
            nameof(AccommodationHistory.StudentId));
        Assert.Equal("evicted_at IS NULL", activeAccommodationIndex.GetFilter());

        AssertForeignKey(entity, typeof(Student), DeleteBehavior.Restrict, nameof(AccommodationHistory.StudentId));
        var roomFk = AssertForeignKey(
            entity,
            typeof(Room),
            DeleteBehavior.Restrict,
            nameof(AccommodationHistory.RoomId),
            nameof(AccommodationHistory.RoomIsService));
        Assert.Equal(
            [nameof(Room.Id), nameof(Room.IsServiceRoom)],
            roomFk.PrincipalKey.Properties.Select(p => p.Name).ToArray());

        AssertForeignKey(entity, typeof(ApplicationUser), DeleteBehavior.Restrict, nameof(AccommodationHistory.SettledByUserId));
        AssertForeignKey(entity, typeof(ApplicationUser), DeleteBehavior.Restrict, nameof(AccommodationHistory.EvictedByUserId));
    }

    [Fact]
    public void StudentAccountInvitation_ShouldMapColumnsUniqueIndexAndForeignKeys()
    {
        using var context = CreateContext();
        var entity = GetEntity(context, typeof(StudentAccountInvitation));

        AssertColumn(entity, nameof(StudentAccountInvitation.Id), "id", "uuid", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.StudentId), "student_id", "integer", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.TokenHash), "token_hash", "varchar(128)", isNullable: false, maxLength: 128);
        AssertColumn(entity, nameof(StudentAccountInvitation.FailedAttempts), "failed_attempts", "smallint", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.MaxAttempts), "max_attempts", "smallint", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.LastFailedAttemptAt), "last_failed_attempt_at", "timestamptz", isNullable: true);
        AssertColumn(entity, nameof(StudentAccountInvitation.ExpiresAt), "expires_at", "timestamptz", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.UsedAt), "used_at", "timestamptz", isNullable: true);
        AssertColumn(entity, nameof(StudentAccountInvitation.RevokedAt), "revoked_at", "timestamptz", isNullable: true);
        AssertColumn(entity, nameof(StudentAccountInvitation.RevokedReason), "revoked_reason", "varchar", isNullable: true);
        AssertColumn(entity, nameof(StudentAccountInvitation.CreatedByUserId), "created_by_user_id", "uuid", isNullable: false);
        AssertColumn(entity, nameof(StudentAccountInvitation.CreatedAt), "created_at", "timestamptz", isNullable: false);

        var maxAttemptsProp = entity.FindProperty(nameof(StudentAccountInvitation.MaxAttempts));
        Assert.NotNull(maxAttemptsProp);
        Assert.Equal((short)5, maxAttemptsProp.GetDefaultValue());

        var activeInviteIndex = AssertUniqueIndex(
            entity,
            "ux_active_invite_per_student",
            nameof(StudentAccountInvitation.StudentId));
        Assert.Equal("used_at IS NULL AND revoked_at IS NULL", activeInviteIndex.GetFilter());

        var studentHistoryIndex = entity.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "ix_student_account_invitations_student_id");
        Assert.NotNull(studentHistoryIndex);
        Assert.False(studentHistoryIndex.IsUnique);

        AssertUniqueIndex(entity, "ux_student_account_invitations_token_hash", nameof(StudentAccountInvitation.TokenHash));
        AssertForeignKey(entity, typeof(Student), DeleteBehavior.Restrict, nameof(StudentAccountInvitation.StudentId));
        AssertForeignKey(entity, typeof(ApplicationUser), DeleteBehavior.Restrict, nameof(StudentAccountInvitation.CreatedByUserId));
    }

    private static IEntityType GetEntity(DbContext context, Type clrType)
    {
        var entity = context.Model.FindEntityType(clrType);
        Assert.NotNull(entity);
        return entity;
    }

    private static void AssertColumn(
        IEntityType entity,
        string propertyName,
        string expectedColumnName,
        string expectedColumnType,
        bool isNullable,
        int? maxLength = null)
    {
        var property = entity.FindProperty(propertyName);
        Assert.NotNull(property);
        Assert.Equal(expectedColumnName, property.GetColumnName());
        Assert.Equal(expectedColumnType, property.GetColumnType());
        Assert.Equal(isNullable, property.IsNullable);
        if (maxLength.HasValue)
        {
            Assert.Equal(maxLength.Value, property.GetMaxLength());
        }
    }

    private static IIndex AssertUniqueIndex(
        IEntityType entity,
        string expectedIndexName,
        params string[] propertyNames)
    {
        var index = entity.GetIndexes().FirstOrDefault(i => i.GetDatabaseName() == expectedIndexName);
        Assert.NotNull(index);
        Assert.True(index.IsUnique);
        Assert.Equal(propertyNames, index.Properties.Select(p => p.Name).ToArray());
        return index;
    }

    private static IForeignKey AssertForeignKey(
        IEntityType entity,
        Type principalType,
        DeleteBehavior expectedDeleteBehavior,
        params string[] fkPropertyNames)
    {
        var fk = entity.GetForeignKeys().FirstOrDefault(f =>
            f.PrincipalEntityType.ClrType == principalType &&
            f.Properties.Select(p => p.Name).SequenceEqual(fkPropertyNames));
        Assert.NotNull(fk);
        Assert.Equal(expectedDeleteBehavior, fk.DeleteBehavior);
        return fk;
    }
}
