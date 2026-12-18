using Dormitory.Domain.Rooms;

namespace Dormitory.Tests.Unit.Domain;

public sealed class RoomAndEquipmentEntityTests
{
    [Fact]
    public void Room_ShouldNotContainFreeSpacesProperty()
    {
        var property = typeof(Room).GetProperty("FreeSpaces");
        Assert.Null(property);
    }

    [Fact]
    public void Room_CreateLivingRoom_ShouldSetLivingDefaultsAndAllowNullables()
    {
        var block = new DormitoryBlock("A", "Корпус А", "А", floorsCount: 5, livingRoomsPerFloor: 10);
        var room = Room.CreateLivingRoom(
            roomNumber: "204А",
            block: block,
            floor: 2,
            capacity: 2,
            genderPreference: null,
            roomType: null,
            hasBalcony: true,
            notes: null);

        Assert.False(room.IsServiceRoom);
        Assert.Equal("Корпус А", room.Block);
        Assert.Same(block, room.BlockEntity);
        Assert.Equal((short)2, room.Capacity);
        Assert.Null(room.ServiceTypeId);
        Assert.Null(room.OperatingHours);
        Assert.Null(room.StatusNotes);
        Assert.Null(room.GenderPreference);
        Assert.Null(room.RoomType);
        Assert.Null(room.Notes);
        Assert.True(room.HasBalcony);
        Assert.False(room.IsArchived);
    }

    [Fact]
    public void Room_CreateLivingRoom_OnFirstFloorOrAboveBlockFloors_ShouldThrow()
    {
        var block = new DormitoryBlock("B", "Корпус Б", "Б", floorsCount: 4, livingRoomsPerFloor: 10);

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Room.CreateLivingRoom("101Б", "Корпус Б", floor: 1, capacity: 2));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Room.CreateLivingRoom("101Б", block, floor: 1, capacity: 2));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Room.CreateLivingRoom("501Б", block, floor: 5, capacity: 2));
    }

    [Fact]
    public void Room_CreateServiceRoom_ShouldHaveZeroCapacityAndRestrictCommandantOfficeToFirstFloor()
    {
        var serviceType = new RoomServiceType(RoomServiceType.KitchenCode, "Кухня");

        var room = Room.CreateServiceRoom(
            roomNumber: "Общая кухня 1Э (А)",
            block: "Корпус А",
            floor: 1,
            serviceType: serviceType,
            operatingHours: "06:00 – 23:30",
            statusNotes: "Санитарная обработка по пятницам",
            notes: null);

        Assert.True(room.IsServiceRoom);
        Assert.Equal((short)0, room.Capacity);
        Assert.Same(serviceType, room.ServiceType);
        Assert.Null(room.GenderPreference);
        Assert.Null(room.RoomType);
        Assert.False(room.HasBalcony);
        Assert.Equal("06:00 – 23:30", room.OperatingHours);
        Assert.Equal("Санитарная обработка по пятницам", room.StatusNotes);

        var commandantOffice = new RoomServiceType(RoomServiceType.CommandantOfficeCode, "Кабинет коменданта");
        var firstFloorOffice = Room.CreateServiceRoom("Кабинет коменданта (А)", "Корпус А", 1, commandantOffice);
        Assert.Equal((short)1, firstFloorOffice.Floor);

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Room.CreateServiceRoom("Кабинет коменданта 2Э", "Корпус А", 2, commandantOffice));
    }

    [Fact]
    public void DormitoryBlock_ShouldRequireAtLeastTwoFloorsAndProtectOccupiedFloors()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            new DormitoryBlock("C", "Корпус В", "В", floorsCount: 1, livingRoomsPerFloor: 10));

        var block = new DormitoryBlock("C", "Корпус В", "В", floorsCount: 5, livingRoomsPerFloor: 10);
        Assert.Equal(new short[] { 2, 3, 4, 5 }, block.GetLivingFloors());

        Assert.Throws<InvalidOperationException>(() =>
            block.UpdateStructure(floorsCount: 3, livingRoomsPerFloor: 10, hasElevator: true, maxOccupiedFloor: 4));

        block.UpdateStructure(floorsCount: 4, livingRoomsPerFloor: 10, hasElevator: true, maxOccupiedFloor: 4);
        Assert.Equal((short)4, block.FloorsCount);
    }

    [Fact]
    public void Room_CrossTypeUpdates_ShouldThrowInvalidOperationException()
    {
        var living = Room.CreateLivingRoom("302А", "Корпус А", 3, 3);
        var service = Room.CreateServiceRoom("Прачечная 1Э", "Корпус А", 1, serviceTypeId: 2);

        Assert.Throws<InvalidOperationException>(() =>
            living.UpdateServiceDetails(2, "08:00–20:00", null, null));

        Assert.Throws<InvalidOperationException>(() =>
            service.UpdateLivingDetails(2, "мужской", "Стандарт", false, null));
    }

    [Fact]
    public void Room_WhenInvalidDimensions_ShouldThrow()
    {
        Assert.Throws<ArgumentException>(() => Room.CreateLivingRoom("", "Корпус А", 2, 2));
        Assert.Throws<ArgumentException>(() => Room.CreateLivingRoom("201А", "", 2, 2));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateLivingRoom("201А", "Корпус А", 0, 2));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateLivingRoom("201А", "Корпус А", 2, 0));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateServiceRoom("Кухня", "Корпус А", 1, 0));
    }

    [Fact]
    public void RoomEquipment_WhenValid_ShouldSetFieldsAndValidateQuantity()
    {
        var room = Room.CreateLivingRoom("201А", "Корпус А", 2, 3);
        var equipment = new RoomEquipment(room, "  Письменный стол  ", 3);

        Assert.Same(room, equipment.Room);
        Assert.Equal("Письменный стол", equipment.ItemName);
        Assert.Equal((short)3, equipment.Quantity);

        equipment.UpdateQuantity(4);
        equipment.Rename("Стол учебный");
        Assert.Equal((short)4, equipment.Quantity);
        Assert.Equal("Стол учебный", equipment.ItemName);

        Assert.Throws<ArgumentOutOfRangeException>(() => equipment.UpdateQuantity(0));
        Assert.Throws<ArgumentOutOfRangeException>(() => new RoomEquipment(room, "Стул", -1));
        Assert.Throws<ArgumentException>(() => new RoomEquipment(1, "   ", 1));
    }

    [Fact]
    public void DormitoryBlock_Rename_ShouldSyncBlockNameOnAttachedRooms()
    {
        var block = new DormitoryBlock("A", "Корпус А", "А", floorsCount: 5, livingRoomsPerFloor: 10);
        var activeRoom = Room.CreateLivingRoom("201А", block, floor: 2, capacity: 3);
        var archivedRoom = Room.CreateLivingRoom("202А", block, floor: 2, capacity: 3, isArchived: true);

        block.AttachRoomForTest(activeRoom);
        block.AttachRoomForTest(archivedRoom);

        block.Rename("Корпус Альфа", "АЛ");

        Assert.Equal("Корпус Альфа", block.Name);
        Assert.Equal("Корпус Альфа", activeRoom.Block);
        Assert.Equal("Корпус Альфа", archivedRoom.Block);
    }

    [Fact]
    public void Room_UpdateServiceDetails_WithCommandantOfficeOnUpperFloor_ShouldThrow()
    {
        var block = new DormitoryBlock("A", "Корпус А", "А", floorsCount: 5, livingRoomsPerFloor: 10);
        var kitchenType = new RoomServiceType(RoomServiceType.KitchenCode, "Кухня");
        var commandantOfficeType = new RoomServiceType(RoomServiceType.CommandantOfficeCode, "Кабинет коменданта");
        var upperServiceRoom = Room.CreateServiceRoom("Чайная 2Э", block, floor: 2, serviceType: kitchenType);

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            upperServiceRoom.UpdateServiceDetails(commandantOfficeType, "09:00–18:00", null, null));
    }
}

internal static class DormitoryBlockTestExtensions
{
    public static void AttachRoomForTest(this DormitoryBlock block, Room room)
    {
        var roomsField = typeof(DormitoryBlock).GetField("_rooms", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
        var list = (List<Room>)roomsField!.GetValue(block)!;
        if (!list.Contains(room))
        {
            list.Add(room);
        }
    }
}
