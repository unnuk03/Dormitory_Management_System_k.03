using Dormitory.Domain.Faculties;
using Dormitory.Domain.Rooms;

namespace Dormitory.Tests.Unit.Domain;

public sealed class FacultyAndRoomServiceTypeTests
{
    [Fact]
    public void Faculty_WhenValid_ShouldTrimAndPreserveValues()
    {
        var faculty = new Faculty("  ПИ  ", "  Программная инженерия  ", isActive: true);

        Assert.Equal("ПИ", faculty.Code);
        Assert.Equal("Программная инженерия", faculty.Name);
        Assert.True(faculty.IsActive);
        Assert.Empty(faculty.Students);
    }

    [Theory]
    [InlineData("", "Программная инженерия")]
    [InlineData("   ", "Программная инженерия")]
    [InlineData("ПИ", "")]
    [InlineData("ПИ", "   ")]
    public void Faculty_WhenRequiredTextMissing_ShouldThrow(string code, string name)
    {
        Assert.Throws<ArgumentException>(() => new Faculty(code, name));
    }

    [Fact]
    public void Faculty_DeactivateAndActivate_ShouldToggleIsActive()
    {
        var faculty = new Faculty("ИБ", "Информационная безопасность");

        faculty.Deactivate();
        Assert.False(faculty.IsActive);

        faculty.Activate();
        Assert.True(faculty.IsActive);

        faculty.UpdateDetails("ИБ-2", "Безопасность систем");
        Assert.Equal("ИБ-2", faculty.Code);
        Assert.Equal("Безопасность систем", faculty.Name);
    }

    [Fact]
    public void RoomServiceType_WhenValid_ShouldSetCodeAndName()
    {
        var type = new RoomServiceType(" kitchen ", " Кухня ");

        Assert.Equal("kitchen", type.Code);
        Assert.Equal("Кухня", type.Name);
        Assert.Empty(type.Rooms);

        type.Update("laundry", "Прачечная");
        Assert.Equal("laundry", type.Code);
        Assert.Equal("Прачечная", type.Name);
    }

    [Theory]
    [InlineData("", "Кухня")]
    [InlineData("kitchen", "  ")]
    [InlineData("unknown_code", "Неизвестный тип")]
    public void RoomServiceType_WhenInvalidInput_ShouldThrow(string code, string name)
    {
        Assert.Throws<ArgumentException>(() => new RoomServiceType(code, name));
    }

    [Fact]
    public void RoomServiceType_CommandantOffice_ShouldNotBeAssignableForStudentDuties()
    {
        var commandantOffice = new RoomServiceType(RoomServiceType.CommandantOfficeCode, "Кабинет коменданта");
        var kitchen = new RoomServiceType(RoomServiceType.KitchenCode, "Кухня");

        Assert.True(commandantOffice.IsCommandantOffice);
        Assert.False(commandantOffice.CanBeAssignedForStudentDuty);
        Assert.True(kitchen.CanBeAssignedForStudentDuty);
        Assert.False(RoomServiceType.CanUseCodeForStudentDuty(RoomServiceType.CommandantOfficeCode));
        Assert.True(RoomServiceType.CanUseCodeForStudentDuty(RoomServiceType.StudyCode));
    }
}
