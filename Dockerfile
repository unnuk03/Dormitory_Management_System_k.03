FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["backend/src/Dormitory.Domain/Dormitory.Domain.csproj", "backend/src/Dormitory.Domain/"]
COPY ["backend/src/Dormitory.Application/Dormitory.Application.csproj", "backend/src/Dormitory.Application/"]
COPY ["backend/src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj", "backend/src/Dormitory.Infrastructure/"]
COPY ["backend/src/Dormitory.Api/Dormitory.Api.csproj", "backend/src/Dormitory.Api/"]

RUN dotnet restore "backend/src/Dormitory.Api/Dormitory.Api.csproj"

COPY backend/src/ ./backend/src/

RUN dotnet publish "backend/src/Dormitory.Api/Dormitory.Api.csproj" \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_HTTP_PORTS=""

USER $APP_UID
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec dotnet Dormitory.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]