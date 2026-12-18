using Dormitory.Application.Common.Interfaces;
using Dormitory.Application.Common.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/health")]
public sealed class HealthController : ControllerBase
{
    private readonly IHostEnvironment _environment;
    private readonly IDatabaseHealthChecker _databaseHealthChecker;

    public HealthController(
        IHostEnvironment environment,
        IDatabaseHealthChecker databaseHealthChecker)
    {
        _environment = environment;
        _databaseHealthChecker = databaseHealthChecker;
    }

    /// <summary>
    /// Проверка доступности HTTP API без обращения к PostgreSQL.
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiHealthResponse), StatusCodes.Status200OK)]
    public ActionResult<ApiHealthResponse> GetApiHealth()
    {
        return Ok(new ApiHealthResponse(
            Status: "Healthy",
            Service: "Dormitory.Api",
            Environment: _environment.EnvironmentName,
            TimestampUtc: DateTimeOffset.UtcNow));
    }

    /// <summary>
    /// Проверка доступности базы данных PostgreSQL без раскрытия секретов подключения.
    /// </summary>
    [HttpGet("db")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(DatabaseHealthResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(DatabaseHealthResponse), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<DatabaseHealthResponse>> GetDatabaseHealth(CancellationToken cancellationToken)
    {
        var result = await _databaseHealthChecker.CheckAsync(cancellationToken);

        return result.Reachable
            ? Ok(result)
            : StatusCode(StatusCodes.Status503ServiceUnavailable, result);
    }
}
