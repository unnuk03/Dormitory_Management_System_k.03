using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/room-service-types")]
[Authorize]
public sealed class RoomServiceTypesController : ControllerBase
{
    private readonly IRoomServiceTypeService _serviceTypeService;

    public RoomServiceTypesController(IRoomServiceTypeService serviceTypeService)
    {
        _serviceTypeService = serviceTypeService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RoomServiceTypeResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<RoomServiceTypeResponse>>> GetAll(
        CancellationToken cancellationToken = default)
    {
        var items = await _serviceTypeService.GetAllAsync(cancellationToken);
        return Ok(items);
    }
}
