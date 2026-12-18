using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Controllers;

[ApiController]
[Route("api/antiforgery")]
public sealed class SecurityController : ControllerBase
{
    private readonly IAntiforgery _antiforgery;

    public SecurityController(IAntiforgery antiforgery)
    {
        _antiforgery = antiforgery;
    }

    /// <summary>
    /// Выдаёт и сохраняет в cookie пару Antiforgery-токена для защиты изменяющих запросов (CSRF).
    /// </summary>
    [HttpGet("token")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AntiforgeryTokenResponse), StatusCodes.Status200OK)]
    public ActionResult<AntiforgeryTokenResponse> GetToken()
    {
        var tokens = _antiforgery.GetAndStoreTokens(HttpContext);

        return Ok(new AntiforgeryTokenResponse(
            HeaderName: tokens.HeaderName ?? "X-XSRF-TOKEN",
            RequestToken: tokens.RequestToken ?? string.Empty));
    }
}

public sealed record AntiforgeryTokenResponse(
    string HeaderName,
    string RequestToken);
