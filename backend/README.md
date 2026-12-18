# Backend ИС «Общежитие» (ASP.NET Core + EF Core + PostgreSQL)

Серверная часть информационной системы общежития, построенная на **.NET 10 (LTS)** по спецификации базы данных PostgreSQL **редакция 2.7**.

> На текущем этапе реализованы каркас приложения (EF Core + Npgsql + ASP.NET Core Identity, Cookie + Antiforgery CSRF, FallbackPolicy, диагностика `/api/health`, `/api/health/db`), первая группа доменных сущностей (`Faculty`, `Student`, `RoomServiceType`, `Room`, `RoomEquipment`, `AccommodationHistory`, `StudentAccountInvitation`) и их конфигурации EF Core Fluent API. Бизнес-сервисы, бизнес-контроллеры и миграции EF Core будут добавляться на следующих этапах.

---

## Структура проектов

Решение `backend/Dormitory.sln` включает 5 проектов:

- **`src/Dormitory.Domain`** — доменные сущности первой очереди (`Faculty`, `Student`, `RoomServiceType`, `Room`, `RoomEquipment`, `AccommodationHistory`, `StudentAccountInvitation`) и ролевая модель (`SystemRoles`: `Admin`, `Commandant`, `Student`).
- **`src/Dormitory.Application`** — прикладные интерфейсы и модели (`IDatabaseHealthChecker`, `IRoleInitializer`, `HealthModels`).
- **`src/Dormitory.Infrastructure`** — контекст данных `DormitoryDbContext` (`IdentityDbContext<ApplicationUser, ApplicationRole, Guid>`), Fluent API конфигурации в `Persistence/Configurations/`, интеграция с PostgreSQL (`Npgsql`), Identity-сущности (`asp_net_*`), `SystemRoleInitializer` и `DatabaseHealthChecker`.
- **`src/Dormitory.Api`** — HTTP API, конфигурация Cookie-аутентификации, Antiforgery CSRF, глобальная `FallbackPolicy`, CORS, Swagger/OpenAPI, централизованная обработка ошибок (`GlobalExceptionHandler` + `ProblemDetails`) и диагностика (`/api/health`, `/api/health/db`).
- **`tests/Dormitory.Tests`** — модульные тесты домена и модели EF Core, а также интеграционные тесты (`xUnit` + `WebApplicationFactory`).

---

## Требования к окружению

- **.NET SDK 10.0 LTS** (проверить: `dotnet --version`)
- **PostgreSQL 16+** (для проверки `/api/health/db` и применения миграций)
- **EF Core CLI** (для создания и применения миграций):
  ```bash
  dotnet tool install --global dotnet-ef --version 10.0.16
  ```

---

## Настройка конфигурации и секретов

Реальные пароли и строки подключения **никогда не сохраняются в Git**. `appsettings.json` и `appsettings.Development.json` содержат пустое значение `ConnectionStrings:DefaultConnection`.

### Вариант 1: User Secrets (рекомендуется для локальной разработки)

Из каталога `backend/`:

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=dormitory_db;Username=dormitory_app;Password=ВАШ_НАДЁЖНЫЙ_ПАРОЛЬ" --project src/Dormitory.Api/Dormitory.Api.csproj
```

Проверить сохранённые секреты:

```bash
dotnet user-secrets list --project src/Dormitory.Api/Dormitory.Api.csproj
```

### Вариант 2: Переменные окружения

См. пример в `backend/.env.example`.

---

## Сборка, тесты и запуск API

Все команды выполняются из каталога `backend/`:

### Восстановление зависимостей и сборка

```bash
dotnet restore Dormitory.sln
dotnet build Dormitory.sln
```

### Запуск автотестов

```bash
dotnet test Dormitory.sln
```

### Запуск HTTP API (режим Development)

```bash
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj
```

После запуска доступны:
- API Health (без требования БД): `GET http://localhost:5193/api/health`
- DB Health (проверка PostgreSQL): `GET http://localhost:5193/api/health/db`
- Получение CSRF-токена: `GET http://localhost:5193/api/antiforgery/token`
- Swagger UI (только Development): `http://localhost:5193/swagger`
- OpenAPI JSON (только Development): `http://localhost:5193/openapi/v1.json`

---

## Работа с миграциями EF Core

> **Важно:** на данном этапе миграции EF Core ещё не создавались, а автоматическое удаление/пересоздание БД не выполняется.

Когда потребуется создать или применить миграцию из каталога `backend/`:

### Создание миграции

```bash
dotnet ef migrations add <MigrationName> \
  --project src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj \
  --startup-project src/Dormitory.Api/Dormitory.Api.csproj \
  --output-dir Persistence/Migrations
```

### Просмотр SQL-скрипта миграции перед применением (рекомендуется)

```bash
dotnet ef migrations script \
  --project src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj \
  --startup-project src/Dormitory.Api/Dormitory.Api.csproj
```

### Применение миграций к PostgreSQL

```bash
dotnet ef database update \
  --project src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj \
  --startup-project src/Dormitory.Api/Dormitory.Api.csproj
```

---

## Принципы безопасности каркаса (по спецификации 2.7)

- **Глобальная авторизация (FallbackPolicy):** все контроллеры и маршруты по умолчанию требуют аутентифицированного пользователя; публичный доступ разрешён только явно размеченным маршрутам (`/api/health`, `/api/health/db`, `/api/antiforgery/token`, а в `Development` — OpenAPI/Swagger).
- **Cookie-аутентификация + CSRF:** JWT не используется; настроены `HttpOnly` Identity Cookie, скользящая сессия, `SecurityStampValidator` (интервал 15 с) и глобальная проверка `AutoValidateAntiforgeryFilter` (`X-XSRF-TOKEN`).
- **Роли и их инициализация:** `Admin`, `Commandant`, `Student`. Отдельная роль `Master` отсутствует; уникальный индекс `ux_user_single_role` запрещает более 1 роли на пользователя в `asp_net_user_roles`. Идемпотентное создание отсутствующих ролей выполняется через `IRoleInitializer` (`SystemRoleInitializer`) только по явному запуску (`dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --init-roles`) или при включении `Identity:InitializeRolesOnStartup=true` (по умолчанию `false`), без создания пользователей с жёстко заданными паролями и без выполнения на каждом HTTP-запросе.
- **CORS:** разрешены только явные источники из `Cors:AllowedOrigins` с `AllowCredentials()` (без wildcard `*`).
- **Диагностика и ошибки:** `GlobalExceptionHandler` возвращает единый RFC 7807 `ProblemDetails` без утечки паролей, строк подключения и стек-трейсов; `/api/health/db` корректно отдаёт `503 Service Unavailable` при недоступной или ненастроенной PostgreSQL.
