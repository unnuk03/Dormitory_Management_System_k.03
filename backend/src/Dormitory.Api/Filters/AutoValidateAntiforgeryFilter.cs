using System.Diagnostics;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Dormitory.Api.Filters;

/// <summary>
/// Глобальный фильтр проверки Antiforgery CSRF-токена для всех изменяющих HTTP-запросов API.
/// </summary>
public sealed class AutoValidateAntiforgeryFilter : IAsyncAuthorizationFilter
{
    private static readonly HashSet<string> SafeMethods = new(StringComparer.OrdinalIgnoreCase)
    {
        HttpMethods.Get,
        HttpMethods.Head,
        HttpMethods.Options,
        HttpMethods.Trace
    };

    private readonly IAntiforgery _antiforgery;

    public AutoValidateAntiforgeryFilter(IAntiforgery antiforgery)
    {
        _antiforgery = antiforgery;
    }

    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        if (SafeMethods.Contains(context.HttpContext.Request.Method))
        {
            return;
        }

        if (context.Filters.OfType<IgnoreAntiforgeryTokenAttribute>().Any() ||
            context.ActionDescriptor.EndpointMetadata.OfType<IgnoreAntiforgeryTokenAttribute>().Any())
        {
            return;
        }

        try
        {
            await _antiforgery.ValidateRequestAsync(context.HttpContext);
        }
        catch (AntiforgeryValidationException)
        {
            var traceId = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Antiforgery Validation Failed",
                Detail = "Отсутствует или недействителен CSRF-токен запроса.",
                Instance = context.HttpContext.Request.Path
            };
            problem.Extensions["traceId"] = traceId;
            problem.Extensions["errorCode"] = "CSRF_VALIDATION_FAILED";

            context.Result = new ObjectResult(problem)
            {
                StatusCode = StatusCodes.Status400BadRequest,
                ContentTypes = { "application/problem+json" }
            };
        }
    }
}
