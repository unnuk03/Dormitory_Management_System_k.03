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
        var room = Room.CreateLivingRoom(
            roomNumber: "204Б",
            block: "Корпус Б",
            floor: 2,
            capacity: 2,
            genderPreference: null,
            roomType: null,
            hasBalcony: true,
            notes: null);

        Assert.False(room.IsServiceRoom);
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
    public void Room_CreateServiceRoom_ShouldHaveZeroCapacityAndServiceType()
    {
        var serviceType = new RoomServiceType("kitchen", "Кухня");

        var room = Room.CreateServiceRoom(
            roomNumber: "Кухня 2Э (А)",
            block: "Корпус А",
            floor: 2,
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
        Assert.Throws<ArgumentException>(() => Room.CreateLivingRoom("", "Корпус А", 1, 2));
        Assert.Throws<ArgumentException>(() => Room.CreateLivingRoom("101А", "", 1, 2));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateLivingRoom("101А", "Корпус А", 0, 2));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateLivingRoom("101А", "Корпус А", 1, 0));
        Assert.Throws<ArgumentOutOfRangeException>(() => Room.CreateServiceRoom("Кухня", "Корпус А", 1, 0));
    }

    [Fact]
    public void RoomEquipment_WhenValid_ShouldSetFieldsAndValidateQuantity()
    {
        var room = Room.CreateLivingRoom("101А", "Корпус А", 1, 3);
        var equipment = new RoomEquipment(room, "  Письменный стол  ", 3);

        Assert.Same(room, equipment.Room);
        Assert.Equal("Письменный стол", equipment.ItemName);
        Assert.Equal((short)3, equipment.Quantity);

        equipment.UpdateQuantity(4);
        equipment.Rename("Стол учебный");
        Assert.Equal((short)4, equipment.Quantity);
        Assert.Equal("Стол учебный", equipment.ItemName);

        Assert.Throws<ArgumentOutOfRangeException>(() => equipment.UpdateQuantity(0));
        Assert.Throws<ArgumentException>(() => new RoomEquipment(1, "   ", 1));
    }
}
