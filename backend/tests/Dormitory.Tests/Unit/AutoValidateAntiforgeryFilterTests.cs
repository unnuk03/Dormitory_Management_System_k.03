using Dormitory.Api.Filters;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;

namespace Dormitory.Tests.Unit;

public sealed class AutoValidateAntiforgeryFilterTests
{
    [Fact]
    public async Task UnsafePostWithoutToken_ShouldReturn400ProblemDetails()
    {
        var filter = new AutoValidateAntiforgeryFilter(new RejectingAntiforgeryStub());
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Method = HttpMethods.Post;
        httpContext.Request.Path = "/api/test";

        var actionContext = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
        var context = new AuthorizationFilterContext(actionContext, []);

        await filter.OnAuthorizationAsync(context);

        var result = Assert.IsType<ObjectResult>(context.Result);
        Assert.Equal(StatusCodes.Status400BadRequest, result.StatusCode);
        var problem = Assert.IsType<ProblemDetails>(result.Value);
        Assert.Equal("CSRF_VALIDATION_FAILED", problem.Extensions["errorCode"]);
    }

    [Fact]
    public async Task SafeGetRequest_ShouldBypassAntiforgeryValidation()
    {
        var filter = new AutoValidateAntiforgeryFilter(new RejectingAntiforgeryStub());
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Method = HttpMethods.Get;

        var actionContext = new ActionContext(httpContext, new RouteData(), new ActionDescriptor());
        var context = new AuthorizationFilterContext(actionContext, []);

        await filter.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    private sealed class RejectingAntiforgeryStub : IAntiforgery
    {
        public AntiforgeryTokenSet GetAndStoreTokens(HttpContext httpContext) =>
            throw new NotSupportedException();

        public AntiforgeryTokenSet GetTokens(HttpContext httpContext) =>
            throw new NotSupportedException();

        public Task<bool> IsRequestValidAsync(HttpContext httpContext) =>
            Task.FromResult(false);

        public void SetCookieTokenAndHeader(HttpContext httpContext) =>
            throw new NotSupportedException();

        public Task ValidateRequestAsync(HttpContext httpContext) =>
            throw new AntiforgeryValidationException("Missing CSRF token");
    }
}
