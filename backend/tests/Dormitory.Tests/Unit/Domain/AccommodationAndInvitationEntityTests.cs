using Dormitory.Domain.Accommodation;
using Dormitory.Domain.Faculties;
using Dormitory.Domain.Invitations;
using Dormitory.Domain.Rooms;
using Dormitory.Domain.Students;

namespace Dormitory.Tests.Unit.Domain;

public sealed class AccommodationAndInvitationEntityTests
{
    private static readonly DateTimeOffset Now = new(2026, 10, 1, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void AccommodationHistory_WhenSettledInLivingRoom_ShouldAlwaysHaveRoomIsServiceFalse()
    {
        var student = CreateSampleStudent();
        var livingRoom = Room.CreateLivingRoom("204Б", "Корпус Б", 2, 2);
        var settledAt = new DateOnly(2026, 9, 1);

        var history = new AccommodationHistory(
            student: student,
            room: livingRoom,
            settledAt: settledAt,
            createdAt: Now,
            settledByUserId: null);

        Assert.Same(student, history.Student);
        Assert.Same(livingRoom, history.Room);
        Assert.False(history.RoomIsService);
        Assert.Equal(settledAt, history.SettledAt);
        Assert.Null(history.EvictedAt);
        Assert.Null(history.EvictionReason);
        Assert.Null(history.SettledByUserId);
        Assert.Null(history.EvictedByUserId);
    }

    [Fact]
    public void AccommodationHistory_WhenRoomIsService_ShouldThrow()
    {
        var student = CreateSampleStudent();
        var serviceRoom = Room.CreateServiceRoom("Кухня 2Э", "Корпус А", 2, serviceTypeId: 1);

        Assert.Throws<InvalidOperationException>(() =>
            new AccommodationHistory(student, serviceRoom, new DateOnly(2026, 9, 1), Now));
    }

    [Fact]
    public void AccommodationHistory_Evict_ShouldValidateDateAndPreventDoubleEviction()
    {
        var staffUserId = Guid.NewGuid();
        var history = new AccommodationHistory(
            studentId: 10,
            roomId: 20,
            settledAt: new DateOnly(2026, 9, 1),
            createdAt: Now,
            settledByUserId: staffUserId);

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            history.Evict(new DateOnly(2026, 8, 31), "Неверная дата", staffUserId));

        history.Evict(new DateOnly(2026, 10, 15), " Окончание обучения ", staffUserId);

        Assert.Equal(new DateOnly(2026, 10, 15), history.EvictedAt);
        Assert.Equal("Окончание обучения", history.EvictionReason);
        Assert.Equal(staffUserId, history.EvictedByUserId);

        Assert.Throws<InvalidOperationException>(() =>
            history.Evict(new DateOnly(2026, 10, 16)));
    }

    [Fact]
    public void StudentAccountInvitation_WhenValid_ShouldTrackAttemptsUsageAndRevocation()
    {
        var creatorId = Guid.NewGuid();
        var invitation = new StudentAccountInvitation(
            studentId: 101,
            tokenHash: "sha256_token_hash_value",
            maxAttempts: 3,
            expiresAt: Now.AddDays(3),
            createdByUserId: creatorId,
            createdAt: Now);

        Assert.NotEqual(Guid.Empty, invitation.Id);
        Assert.Equal((short)0, invitation.FailedAttempts);
        Assert.Equal((short)3, invitation.MaxAttempts);
        Assert.Null(invitation.LastFailedAttemptAt);
        Assert.Null(invitation.UsedAt);
        Assert.Null(invitation.RevokedAt);
        Assert.Null(invitation.RevokedReason);

        invitation.RegisterFailedAttempt(Now.AddHours(1));
        Assert.Equal((short)1, invitation.FailedAttempts);
        Assert.Equal(Now.AddHours(1), invitation.LastFailedAttemptAt);

        invitation.MarkAsUsed(Now.AddHours(2));
        Assert.Equal(Now.AddHours(2), invitation.UsedAt);

        Assert.Throws<InvalidOperationException>(() => invitation.MarkAsUsed(Now.AddHours(3)));
        Assert.Throws<InvalidOperationException>(() => invitation.Revoke(Now.AddHours(3), "Повторный выпуск"));
    }

    [Fact]
    public void StudentAccountInvitation_WhenExpiredOrAttemptsExhaustedOrRevoked_ShouldRejectUsage()
    {
        var creatorId = Guid.NewGuid();

        var expired = new StudentAccountInvitation(
            studentId: 1,
            tokenHash: "hash_1",
            maxAttempts: 3,
            expiresAt: Now.AddHours(1),
            createdByUserId: creatorId,
            createdAt: Now);
        Assert.Throws<InvalidOperationException>(() => expired.MarkAsUsed(Now.AddHours(2)));

        var exhausted = new StudentAccountInvitation(
            studentId: 2,
            tokenHash: "hash_2",
            maxAttempts: 1,
            expiresAt: Now.AddDays(1),
            createdByUserId: creatorId,
            createdAt: Now);
        exhausted.RegisterFailedAttempt(Now.AddMinutes(1));
        Assert.Throws<InvalidOperationException>(() => exhausted.MarkAsUsed(Now.AddMinutes(2)));

        var revoked = new StudentAccountInvitation(
            studentId: 3,
            tokenHash: "hash_3",
            maxAttempts: 3,
            expiresAt: Now.AddDays(1),
            createdByUserId: creatorId,
            createdAt: Now);
        revoked.Revoke(Now.AddMinutes(5), "Отозвано комендантом");
        Assert.Equal("Отозвано комендантом", revoked.RevokedReason);
        Assert.Throws<InvalidOperationException>(() => revoked.MarkAsUsed(Now.AddMinutes(6)));
    }

    [Fact]
    public void StudentAccountInvitation_WhenInvalidConstructorArgs_ShouldThrow()
    {
        var creatorId = Guid.NewGuid();

        Assert.Throws<ArgumentException>(() =>
            new StudentAccountInvitation(1, "   ", 3, Now.AddDays(1), creatorId, Now));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            new StudentAccountInvitation(1, "hash", 0, Now.AddDays(1), creatorId, Now));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            new StudentAccountInvitation(1, "hash", 3, Now, creatorId, Now));

        Assert.Throws<ArgumentException>(() =>
            new StudentAccountInvitation(1, "hash", 3, Now.AddDays(1), Guid.Empty, Now));
    }

    private static Student CreateSampleStudent()
    {
        return new Student(
            fullName: "Алишер Каримов",
            faculty: new Faculty("ПИ", "Программная инженерия"),
            course: 2,
            passportData: "enc_v1_sample",
            passportHash: "hash_sample",
            phone: "+992918432100",
            status: "Ожидает заселения",
            gender: "мужской",
            createdAt: Now);
    }
}
