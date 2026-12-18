using Dormitory.Application.Rooms.Interfaces;
using Dormitory.Application.Rooms.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/blocks")]
[Authorize]
public sealed class BlocksController : ControllerBase
{
    private readonly IDormitoryBlockService _blockService;

    public BlocksController(IDormitoryBlockService blockService)
    {
        _blockService = blockService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<DormitoryBlockResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<DormitoryBlockResponse>>> GetAll(
        [FromQuery] bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var blocks = await _blockService.GetAllAsync(isActive, cancellationToken);
        return Ok(blocks);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(DormitoryBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DormitoryBlockResponse>> GetById(
        int id,
        CancellationToken cancellationToken = default)
    {
        var block = await _blockService.GetByIdAsync(id, cancellationToken);
        return Ok(block);
    }

    [HttpPost]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(DormitoryBlockResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<DormitoryBlockResponse>> Create(
        [FromBody] CreateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await _blockService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(DormitoryBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<DormitoryBlockResponse>> Update(
        int id,
        [FromBody] UpdateDormitoryBlockRequest request,
        CancellationToken cancellationToken = default)
    {
        var updated = await _blockService.UpdateAsync(id, request, cancellationToken);
        return Ok(updated);
    }

    [HttpPatch("{id:int}/archive")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(DormitoryBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<DormitoryBlockResponse>> Archive(
        int id,
        CancellationToken cancellationToken = default)
    {
        var archived = await _blockService.ArchiveAsync(id, cancellationToken);
        return Ok(archived);
    }

    [HttpPatch("{id:int}/restore")]
    [Authorize(Policy = "RequireStaff")]
    [ProducesResponseType(typeof(DormitoryBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DormitoryBlockResponse>> Restore(
        int id,
        CancellationToken cancellationToken = default)
    {
        var restored = await _blockService.RestoreAsync(id, cancellationToken);
        return Ok(restored);
    }
}
