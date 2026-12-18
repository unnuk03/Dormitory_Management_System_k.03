using Dormitory.Domain.Faculties;
using Dormitory.Domain.Students;

namespace Dormitory.Tests.Unit.Domain;

public sealed class StudentEntityTests
{
    private static readonly DateTimeOffset Now = new(2026, 10, 1, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Student_ShouldNotContainCurrentRoomIdProperty()
    {
        var property = typeof(Student).GetProperty("CurrentRoomId");
        Assert.Null(property);
    }

    [Fact]
    public void Student_WhenValidWithoutAccountAndAvatar_ShouldAllowNullables()
    {
        var faculty = new Faculty("ПИ", "Программная инженерия");
        var student = new Student(
            fullName: "Алишер Каримов",
            faculty: faculty,
            course: 2,
            passportData: "enc_v1_payload",
            passportHash: "sha256_hash_001",
            phone: "+992918432100",
            status: "Ожидает заселения",
            gender: "мужской",
            createdAt: Now);

        Assert.Null(student.UserId);
        Assert.Null(student.AvatarUrl);
        Assert.False(student.IsArchived);
        Assert.Equal("Алишер Каримов", student.FullName);
        Assert.Equal(2, student.Course);
        Assert.Equal(Now, student.CreatedAt);
        Assert.Equal(Now, student.UpdatedAt);
        Assert.Same(faculty, student.Faculty);
    }

    [Fact]
    public void Student_WhenNullableFieldsProvided_ShouldStoreThem()
    {
        var userId = Guid.NewGuid();
        var updatedAt = Now.AddHours(2);

        var student = new Student(
            fullName: "София Дмитриева",
            facultyId: 1,
            course: 3,
            passportData: "enc_v1_payload_2",
            passportHash: "sha256_hash_002",
            phone: "+992925559988",
            status: "Проживает",
            gender: "женский",
            createdAt: Now,
            userId: userId,
            avatarUrl: "https://cdn.example/avatar.jpg",
            isArchived: false,
            updatedAt: updatedAt);

        Assert.Equal(userId, student.UserId);
        Assert.Equal("https://cdn.example/avatar.jpg", student.AvatarUrl);
        Assert.Equal(updatedAt, student.UpdatedAt);
    }

    [Fact]
    public void Student_LinkUserAccount_WhenAlreadyLinked_ShouldThrow()
    {
        var student = new Student(
            fullName: "Иван Петров",
            facultyId: 1,
            course: 1,
            passportData: "enc_v1_payload_3",
            passportHash: "sha256_hash_003",
            phone: "+992900000001",
            status: "Ожидает заселения",
            gender: "мужской",
            createdAt: Now);

        var userId = Guid.NewGuid();
        student.LinkUserAccount(userId, Now.AddMinutes(5));

        Assert.Equal(userId, student.UserId);
        Assert.Throws<InvalidOperationException>(() =>
            student.LinkUserAccount(Guid.NewGuid(), Now.AddMinutes(10)));
    }

    [Theory]
    [InlineData("", "enc", "hash", "+1", "Проживает", "мужской")]
    [InlineData("Иван", "", "hash", "+1", "Проживает", "мужской")]
    [InlineData("Иван", "enc", "", "+1", "Проживает", "мужской")]
    [InlineData("Иван", "enc", "hash", "", "Проживает", "мужской")]
    [InlineData("Иван", "enc", "hash", "+1", "", "мужской")]
    [InlineData("Иван", "enc", "hash", "+1", "Проживает", "")]
    public void Student_WhenRequiredFieldsMissing_ShouldThrow(
        string fullName,
        string passportData,
        string passportHash,
        string phone,
        string status,
        string gender)
    {
        Assert.Throws<ArgumentException>(() => new Student(
            fullName: fullName,
            facultyId: 1,
            course: 1,
            passportData: passportData,
            passportHash: passportHash,
            phone: phone,
            status: status,
            gender: gender,
            createdAt: Now));
    }

    [Fact]
    public void Student_WhenCourseOrFacultyOrUserIdInvalid_ShouldThrow()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new Student(
            "Иван", 0, 1, "enc", "hash", "+1", "Проживает", "мужской", Now));

        Assert.Throws<ArgumentOutOfRangeException>(() => new Student(
            "Иван", 1, 0, "enc", "hash", "+1", "Проживает", "мужской", Now));

        Assert.Throws<ArgumentException>(() => new Student(
            "Иван", 1, 1, "enc", "hash", "+1", "Проживает", "мужской", Now, userId: Guid.Empty));
    }
}
