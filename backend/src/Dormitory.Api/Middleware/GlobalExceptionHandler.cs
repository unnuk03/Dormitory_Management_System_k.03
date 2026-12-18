using System.Diagnostics;
using Dormitory.Application.Common.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Dormitory.Api.Middleware;

/// <summary>
/// Централизованный обработчик необработанных исключений с единым форматом RFC 7807 ProblemDetails.
/// </summary>
public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = Activity.Current?.Id ?? httpContext.TraceIdentifier;

        _logger.LogError(
            exception,
            "Unhandled exception while processing {Method} {Path}. TraceId: {TraceId}",
            httpContext.Request.Method,
            httpContext.Request.Path,
            traceId);

        var (statusCode, title, detail, errorCode) = exception switch
        {
            BusinessValidationException ex => (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                ex.Message,
                ex.ErrorCode),
            EntityNotFoundException ex => (
                StatusCodes.Status404NotFound,
                "Not Found",
                ex.Message,
                ex.ErrorCode),
            ConflictException ex => (
                StatusCodes.Status409Conflict,
                "Conflict",
                ex.Message,
                ex.ErrorCode),
            ArgumentException => (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                "Переданы некорректные параметры запроса.",
                "INVALID_ARGUMENT"),
            UnauthorizedAccessException => (
                StatusCodes.Status403Forbidden,
                "Forbidden",
                "Недостаточно прав для выполнения операции.",
                "FORBIDDEN"),
            _ => (
                StatusCodes.Status500InternalServerError,
                "Internal Server Error",
                "Произошла внутренняя ошибка сервера. Обратитесь к администратору.",
                "INTERNAL_ERROR")
        };

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };

        problemDetails.Extensions["traceId"] = traceId;
        problemDetails.Extensions["errorCode"] = errorCode;

        httpContext.Response.StatusCode = statusCode;

        await httpContext.Response.WriteAsJsonAsync(
            problemDetails,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);
        return true;
    }
}
