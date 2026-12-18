using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/rooms")]
[Authorize]
public sealed class RoomsController : ControllerBase
{
    private readonly IRoomService _roomService;

    public RoomsController(IRoomService roomService)
    {
        _roomService = roomService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RoomResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<RoomResponse>>> GetAll(
        [FromQuery] int? blockId = null,
        [FromQuery] short? floor = null,
        [FromQuery] bool? isServiceRoom = null,
        [FromQuery] string? roomType = null,
        [FromQuery] string? serviceTypeCode = null,
        [FromQuery] int? serviceTypeId = null,
        [FromQuery] bool? isArchived = null,
        CancellationToken cancellationToken = default)
    {
        var filter = new RoomFilterQuery(
            BlockId: blockId,
            Floor: floor,
            IsServiceRoom: isServiceRoom,
            RoomType: roomType,
            ServiceTypeCode: serviceTypeCode,
            ServiceTypeId: serviceTypeId,
            IsArchived: isArchived);

        var rooms = await _roomService.GetAllAsync(filter, cancellationToken);
        return Ok(rooms);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(RoomResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RoomResponse>> GetById(
        int id,
        CancellationToken cancellationToken = default)
    {
        var room = await _roomService.GetByIdAsync(id, cancellationToken);
        return Ok(room);
    }

    [HttpPost]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(RoomResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RoomResponse>> Create(
        [FromBody] CreateRoomRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await _roomService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(RoomResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RoomResponse>> Update(
        int id,
        [FromBody] UpdateRoomRequest request,
        CancellationToken cancellationToken = default)
    {
        var updated = await _roomService.UpdateAsync(id, request, cancellationToken);
        return Ok(updated);
    }

    [HttpPatch("{id:int}/archive")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(RoomResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RoomResponse>> Archive(
        int id,
        CancellationToken cancellationToken = default)
    {
        var archived = await _roomService.ArchiveAsync(id, cancellationToken);
        return Ok(archived);
    }

    [HttpPatch("{id:int}/restore")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(RoomResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RoomResponse>> Restore(
        int id,
        CancellationToken cancellationToken = default)
    {
        var restored = await _roomService.RestoreAsync(id, cancellationToken);
        return Ok(restored);
    }
}
