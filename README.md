# Информационная система общежития института (Dormitory Management System)

Веб-приложение для автоматизации учёта и управления студенческим общежитием: ведение номерного фонда и корпусов с гибкой этажностью, интерактивная схема этажей, реестр проживающих, сервисные заявки, учёт оплат и квитанций в таджикских сомони (**TJS**), график студенческих дежурств, печатные формы, журнал аудита и управление учётными записями пользователей.

---

## Содержание

1. [Назначение и описание системы](#1-назначение-и-описание-системы)
2. [Основные возможности приложения](#2-основные-возможности-приложения)
3. [Роли пользователей и их возможности](#3-роли-пользователей-и-их-возможности)
4. [Технологический стек и архитектура](#4-технологический-стек-и-архитектура)
5. [Хранение данных: PostgreSQL и LocalStorage](#5-хранение-данных-postgresql-и-localstorage)
6. [Структура проекта](#6-структура-проекта)
7. [База данных PostgreSQL и Entity Framework Core](#7-база-данных-postgresql-и-entity-framework-core)
8. [Авторизация и разграничение доступа](#8-авторизация-и-разграничение-доступа)
9. [Поддержка русского и таджикского языков](#9-поддержка-русского-и-таджикского-языков)
10. [Валюта и расчёты (TJS)](#10-валюта-и-расчёты-tjs)
11. [Локальный запуск (Frontend и Backend)](#11-локальный-запуск-frontend-и-backend)
12. [Переменные окружения](#12-переменные-окружения)
13. [Развёртывание на Vercel и Render](#13-развёртывание-на-vercel-и-render)
14. [Проверка состояния API и тестирование](#14-проверка-состояния-api-и-тестирование)

---

## 1. Назначение и описание системы

Система предназначена для централизованного сопровождения работы студенческого общежития института и объединяет:

- **Клиентскую SPA-часть** на React 19 + TypeScript + Vite;
- **Серверное HTTP API** на ASP.NET Core Web API (.NET 10 LTS) + Entity Framework Core + ASP.NET Core Identity;
- **Реляционную базу данных PostgreSQL** для учётных записей, ролей, корпусов, комнат, типов служебных помещений и связанных доменных таблиц.

Репозиторий используется для публикации опубликованной версии:

- **Frontend (Vercel):** `https://dormitory-management-system-k-03.vercel.app/`
- **Backend (Render):** `https://dormitory-management-system-k-03.onrender.com`

---

## 2. Основные возможности приложения

- **Главная страница общежития:** приветственный баннер с фотографией здания, лента объявлений с закреплением и выбором категории при создании (добавление и удаление объявлений доступно сотрудникам; фильтрации объявлений по категориям нет).
- **Панель управления (Dashboard):** сводные KPI-показатели по фонду, заселённости, заявкам и оплатам, визуализация загрузки, быстрый переход к разделам.
- **Интерактивная схема этажей (2D-карта):**
  - переключение корпусов и этажей (1-й этаж — всегда служебный: холл, вестибюль, главный вход, кабинет коменданта, кухня, прачечная, читальный зал, санузлы и техпомещение; этажи 2..N — жилые);
  - 3 режима отображения: архитектурная схема, сетка помещений, план эвакуации;
  - фильтрация комнат (все, свободные, занятые, служебные) и масштабирование;
  - просмотр карточки помещения, проживающих, быстрое заселение/выселение (для персонала) и переход к заявке на ремонт (для студента);
  - создание нового корпуса и изменение этажности существующего (для персонала).
- **Реестр студентов:** поиск, фильтрация, добавление/редактирование карточек, заселение и выселение, экспорт в CSV, формирование печатной ведомости и справки о проживании.
- **Номерной фонд и корпуса:** управление жилыми и служебными помещениями, добавление/редактирование, архивирование и восстановление через серверное API (`/api/blocks`, `/api/rooms`, `/api/room-service-types`).
- **Сервисные заявки:** список и канбан-доска, создание заявок студентами и сотрудниками, изменение статусов и приоритетов, комментарии и обработка.
- **Оплата и квитанции (биллинг):** регистрация платежей, массовое ежемесячное начисление по тарифу по умолчанию, фильтрация по периоду и статусу, экспорт в CSV (`billing_dormitory_YYYY-MM-DD.csv`), печатные квитанции с условной отметкой об оплате и сводная финансовая ведомость в **TJS**.
- **График дежурств:** просмотр и назначение дежурств по зонам и дням недели (кабинет коменданта на 1-м этаже исключён из списка зон дежурств), отметка о выполнении.
- **Печатные формы:** справка о проживании, сводный отчёт по заселённости, платёжная ведомость, реестр студентов.
- **Управление пользователями (только Администратор):** просмотр реестра учётных записей ASP.NET Core Identity, создание новых пользователей (с опциональной привязкой аккаунта студента к свободной записи в таблице `students`) и изменение системной роли через `/api/users`.
- **Журнал аудита:** хронологический просмотр системных событий, фильтрация по категориям, поиск и выгрузка в TXT.
- **Индикатор доступности сервера:** проверка `/api/health` и `/api/health/db` при загрузке интерфейса и по ручному обновлению (без фонового периодического опроса).
- **Двуязычный интерфейс:** переключение `RU` / `TJ` на экране входа и в верхней панели.

---

## 3. Роли пользователей и их возможности

В системе определены **три** системные роли (`SystemRoles` в `Dormitory.Domain.Identity`): **`Admin`**, **`Commandant`**, **`Student`**. Отдельная роль для мастеров отсутствует; ограничение уникального индекса `ux_user_single_role` запрещает назначать пользователю более одной роли.

В интерфейсе роли отображаются на выбранном языке (например, в RU: *Администратор*, *Комендант*, *Студент*).

### Администратор (`Admin`)
- Доступные разделы: *Главная*, *Панель управления*, *Карта этажей*, *Студенты*, *Комнаты*, *Сервисные заявки*, *Оплата и финансы*, *Управление пользователями*, *Журнал аудита*.
- Эксклюзивные полномочия (`RequireAdmin`): просмотр реестра учётных записей, создание новых аккаунтов (включая привязку к профилю `Student` в PostgreSQL), изменение ролей пользователей (защита от снятия роли `Admin` у собственной учётной записи).
- Полный доступ к управлению корпусами, этажностью и помещениями (`RequireStaff`).

### Комендант (`Commandant`)
- Доступные разделы: *Главная*, *Панель управления*, *Карта этажей*, *Студенты*, *Комнаты*, *Сервисные заявки*, *Оплата и финансы*, *Дежурства студентов*, *Журнал аудита*.
- Оперативное управление фондом и этажностью (`RequireStaff`), заселение и выселение, работа с заявками, начислениями и квитанциями, объявлениями и графиком дежурств.
- Доступ к разделу *Управление пользователями* и эндпоинтам `/api/users` закрыт.

### Студент (`Student`)
- Доступные разделы: *Главная*, *Кабинет студента*, *Карта этажей*, *Мои заявки*, *Оплата и квитанции*, *Дежурства*.
- Просмотр электронного пропуска, информации о своей комнате и соседях (при привязке учётной записи к записи `Student` в PostgreSQL; при отсутствии привязки отображается предупреждение), подача сервисных заявок, просмотр своих начислений и квитанций, формирование справки о проживании.
- Поиск своей комнаты на схеме этажей.

---

## 4. Технологический стек и архитектура

### Frontend
- **React 19**, **TypeScript**, **Vite 8**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **lucide-react** — иконки интерфейса
- Собственный контекст локализации (`src/i18n/LanguageContext.tsx`, без сторонних i18n-библиотек)
- Утилиты форматирования валюты (`src/utils/currency.ts`)
- HTTP-клиент (`src/api/client.ts`): относительные запросы строго к `/api/*`, `credentials: 'include'`, автоматическая подстановка заголовка `X-XSRF-TOKEN`

### Backend (`backend/Dormitory.sln`)
- **.NET 10 (LTS)**, **ASP.NET Core Web API**
- **Entity Framework Core 10.0.16** + **Npgsql.EntityFrameworkCore.PostgreSQL 10.0.4**
- **ASP.NET Core Identity** (`IdentityDbContext<ApplicationUser, ApplicationRole, Guid>`)
- **Cookie Authentication** + **Antiforgery (CSRF)**
- **OpenAPI / Swagger UI** (подключается только в среде `Development`)
- **GlobalExceptionHandler** + RFC 7807 `ProblemDetails` с `traceId`
- **ForwardedHeaders** для корректной работы за reverse proxy Render

### Слои решения Backend
1. `Dormitory.Domain` — доменные сущности, перечисления и системные роли (`SystemRoles`).
2. `Dormitory.Application` — прикладные интерфейсы и модели (`IDatabaseHealthChecker`, `IRoleInitializer`, `HealthModels` и др.).
3. `Dormitory.Infrastructure` — `DormitoryDbContext`, конфигурации Fluent API, миграции EF Core, `PostgresConnectionStringResolver`, инициализаторы и сидеры.
4. `Dormitory.Api` — контроллеры, фильтры (`AutoValidateAntiforgeryFilter`), middleware (`GlobalExceptionHandler`), `Program.cs`, настройка CORS, Cookie, CSRF и политик авторизации.
5. `Dormitory.Tests` — модульные и интеграционные тесты (`xUnit` + `WebApplicationFactory`).

### Схема взаимодействия в Production
```text
Браузер пользователя
   │
   ├── GET /...       ──► Vercel (статическая SPA-сборка dist/)
   └── /api/(.*)      ──► Vercel Rewrites (vercel.json)
                              │
                              ▼
                     Render (ASP.NET Core Web API, Docker .NET 10)
                              │
                              ▼
                     PostgreSQL (SSL Mode=Require для внешних хостов)
```

Использование Vercel Rewrites позволяет фронтенду и API работать для браузера на одном origin, благодаря чему `HttpOnly` cookie с `SameSite=Lax` (`Dormitory.Auth`, `Dormitory.XSRF`) корректно передаются при всех запросах.

---

## 5. Хранение данных: PostgreSQL и LocalStorage

На текущем этапе используется **гибридная модель хранения**: часть модулей уже работает напрямую с PostgreSQL через серверное API, а часть клиентских модулей сохраняет состояние локально в браузере (`localStorage` с префиксом `dormitory_management_db_v6`).

| Модуль / данные | Хранилище | Примечание |
| --- | --- | --- |
| Учётные записи и роли (`asp_net_users`, `asp_net_roles`, `asp_net_user_roles` и др.) | **PostgreSQL (API)** | `/api/auth`, `/api/users` |
| Корпуса (`dormitory_blocks`) | **PostgreSQL (API)** | `/api/blocks` |
| Комнаты, оснащение и типы помещений (`rooms`, `room_equipment`, `room_service_types`) | **PostgreSQL (API)** | `/api/rooms`, `/api/room-service-types` |
| Профиль привязанного студента для входа (`students`) | **PostgreSQL (API)** | `GET /api/auth/student-profile`, `GET /api/users/available-students` |
| Реестр студентов (операции клиентского интерфейса) | **LocalStorage** | Ключ `dormitory_management_db_v6_students` |
| Сервисные заявки | **LocalStorage** | Ключ `dormitory_management_db_v6_requests` |
| Платежи и квитанции | **LocalStorage** | Ключ `dormitory_management_db_v6_payments` |
| Журнал аудита | **LocalStorage** | Ключ `dormitory_management_db_v6_logs` |
| Объявления | **LocalStorage** | Ключ `dormitory_management_db_v6_announcements` |
| График дежурств | **LocalStorage** | Ключ `dormitory_management_db_v6_duties` |
| Совместимость комнат и локальный список пользователей | **LocalStorage** | `dormitory_management_db_v6_room_compat`, `dormitory_management_db_v6_users` |
| Устаревшие ключи корпусов и комнат (не перезаписываются) | **LocalStorage (legacy)** | `dormitory_management_db_v6_blocks`, `dormitory_management_db_v6_rooms` — сохраняются только для обратной совместимости при первичном чтении, основным источником выступает PostgreSQL API |
| Выбранный язык интерфейса (`ru` / `tj`) | **LocalStorage** | Ключ `dormitory_app_language_v1` |

> Дополнительно в `src/data/seedData.ts` содержатся начальные демонстрационные данные для локальных клиентских модулей.

---

## 6. Структура проекта

```text
.
├── Dockerfile                          # Multi-stage сборка backend (.NET 10) для Render
├── .dockerignore                       # Исключения Docker build context
├── .env.example                        # Пример переменных для локальной разработки
├── index.html                          # HTML-точка входа SPA
├── package.json                        # Скрипты и зависимости frontend
├── tsconfig.json                       # Конфигурация TypeScript
├── vercel.json                         # Rewrites /api/* -> Render и SPA fallback
├── vite.config.ts                      # Конфигурация Vite (порт 3000, proxy /api)
├── public/                             # Статические файлы (в т.ч. фото общежития)
├── src/
│   ├── App.tsx                         # Корневой компонент и маршрутизация вкладок
│   ├── main.tsx                        # Точка входа React
│   ├── index.css                       # Подключение Tailwind CSS
│   ├── api/                            # Клиенты API: auth, client, health, rooms, users
│   ├── components/                     # Интерфейсные экраны и модальные окна:
│   │   ├── AuditLogs.tsx
│   │   ├── BackendStatusBadge.tsx
│   │   ├── BillingManager.tsx
│   │   ├── Dashboard.tsx
│   │   ├── FloorMap.tsx
│   │   ├── Header.tsx
│   │   ├── HomePortal.tsx
│   │   ├── LanguageSwitcher.tsx
│   │   ├── LoginPage.tsx
│   │   ├── Pagination.tsx
│   │   ├── PrintableForms.tsx
│   │   ├── RequestsManager.tsx
│   │   ├── RoomsList.tsx
│   │   ├── Sidebar.tsx
│   │   ├── StudentDuties.tsx
│   │   ├── StudentPortal.tsx
│   │   ├── StudentsList.tsx
│   │   └── UserManagement.tsx
│   ├── context/
│   │   ├── AuthContext.tsx             # Серверная сессия (/api/auth/me, login, logout)
│   │   ├── DormitoryContext.tsx        # Состояние модулей и синхронизация API/LocalStorage
│   │   └── DormitoryContext.studentProfile.test.ts
│   ├── data/
│   │   └── seedData.ts                 # Демонстрационные данные клиентских модулей
│   ├── i18n/
│   │   ├── LanguageContext.tsx         # Контекст локализации и мапперы статусов/ролей
│   │   └── translations/
│   │       ├── ru.ts                   # Русский словарь
│   │       └── tj.ts                   # Таджикский словарь (кириллица)
│   ├── types/                          # Типы TypeScript
│   └── utils/
│       └── currency.ts                 # Форматирование и тариф по умолчанию (TJS)
└── backend/
    ├── .env.example                    # Пример переменных окружения backend
    ├── Dormitory.sln                   # Решение .NET 10
    ├── README.md                       # Документация backend
    ├── SPEC_2_7_ADDENDUM_FLOORS.md     # Дополнение к спецификации по этажности
    ├── src/
    │   ├── Dormitory.Domain/           # Доменные модели и SystemRoles
    │   ├── Dormitory.Application/      # Интерфейсы сервисов и DTO/модели
    │   ├── Dormitory.Infrastructure/   # EF Core, PostgreSQL, Identity, миграции, сидеры
    │   └── Dormitory.Api/              # Контроллеры, фильтры, middleware, Program.cs
    └── tests/
        └── Dormitory.Tests/            # Модульные и интеграционные тесты (xUnit)
```

---

## 7. База данных PostgreSQL и Entity Framework Core

### Наборы данных (`DormitoryDbContext`)
Наследуется от `IdentityDbContext<ApplicationUser, ApplicationRole, Guid>` и содержит следующие `DbSet`:

- `Faculties` → `faculties`
- `Students` → `students`
- `DormitoryBlocks` → `dormitory_blocks`
- `RoomServiceTypes` → `room_service_types`
- `Rooms` → `rooms`
- `RoomEquipment` → `room_equipment`
- `AccommodationHistory` → `accommodation_history`
- `StudentAccountInvitations` → `student_account_invitations`
- таблицы ASP.NET Core Identity: `asp_net_roles`, `asp_net_users`, `asp_net_role_claims`, `asp_net_user_claims`, `asp_net_user_logins`, `asp_net_user_roles`, `asp_net_user_tokens`

### Миграции EF Core
Находятся в `backend/src/Dormitory.Infrastructure/Persistence/Migrations/`:

1. `20261001000001_InitialBaselineSchema`
2. `20261216000002_FlexibleFloorsAndServiceFirstFloor`
3. `20261217145223_RoomIntegrityAndArchivalConstraints`

Автоматическое удаление или пересоздание БД (`EnsureDeleted` / `EnsureCreated`) **не используется**. По умолчанию применение миграций на старте выключено (`Database:ApplyMigrationsOnStartup = false`).

### Формат строки подключения
`PostgresConnectionStringResolver` поддерживает:
- стандартный формат Npgsql: `Host=...;Port=5432;Database=...;Username=...;Password=...`
- URL-формат `postgres://...` и `postgresql://...` (используемый Render и Neon) с автоматическим включением `SslMode=Require` для удалённых хостов.

### Служебные CLI-флаги backend
Все команды запускаются из каталога `backend/`:

```bash
# Применить ожидающие миграции EF Core (Database.MigrateAsync)
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --migrate

# Идемпотентно создать системные роли Admin, Commandant, Student
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --init-roles

# Создать первоначального администратора по настройкам BootstrapAdmin__*
# (без BootstrapAdmin__Enabled=true команда завершается без создания пользователя)
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --bootstrap-initial-admin

# Создать/проверить dev-администратора (работает ТОЛЬКО в среде Development;
# читает BootstrapAdmin:Email, BootstrapAdmin:Password, BootstrapAdmin:FullName — без BootstrapAdmin:UserName)
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --bootstrap-admin

# Заполнить корпуса, типы помещений, комнаты, оснащение и демо-студента
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --seed-dormitory

# Инициализировать только демо-профиль студента
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --seed-demo-student
```

Работа с миграциями через `dotnet ef` (из каталога `backend/`):

```bash
dotnet ef database update \
  --project src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj \
  --startup-project src/Dormitory.Api/Dormitory.Api.csproj

dotnet ef migrations script \
  --project src/Dormitory.Infrastructure/Dormitory.Infrastructure.csproj \
  --startup-project src/Dormitory.Api/Dormitory.Api.csproj
```

---

## 8. Авторизация и разграничение доступа

- **Вход только по существующей учётной записи:** самостоятельная регистрация на экране входа отключена; новые аккаунты создаёт только администратор в разделе *Управление пользователями* (`POST /api/users`).
- **Cookie-аутентификация (без JWT):**
  - Cookie `Dormitory.Auth`: `HttpOnly = true`, `SameSite = Lax`, скользящая сессия (`SlidingExpiration = true`, `ExpireTimeSpan = 8 ч`);
  - `SecurePolicy`: `SameAsRequest` в `Development`, `Always` в остальных средах;
  - `SecurityStampValidator`: интервал проверки `15 секунд`.
- **Защита от CSRF (Antiforgery):**
  - Cookie `Dormitory.XSRF` + заголовок `X-XSRF-TOKEN`;
  - токен выдаётся на `GET /api/antiforgery/token`;
  - глобальный фильтр `AutoValidateAntiforgeryFilter` проверяет все изменяющие запросы, **включая `POST /api/auth/login`** (у `Login` отсутствует `[IgnoreAntiforgeryToken]`, поэтому перед входом нужно получить токен на `GET /api/antiforgery/token` и передать его в `X-XSRF-TOKEN`).
- **Глобальная `FallbackPolicy`:** все маршруты по умолчанию требуют аутентифицированного пользователя. Публично (`[AllowAnonymous]`) открыты только:
  - `GET /api/health`
  - `GET /api/health/db`
  - `GET /api/antiforgery/token`
  - `POST /api/auth/login` (без cookie сессии, но с обязательной CSRF-проверкой `X-XSRF-TOKEN`)
  - OpenAPI и Swagger UI (только в среде `Development`).
- **Политики авторизации:**
  - `RequireAdmin` — `Admin` (`/api/users`)
  - `RequireStaff` — `Admin` или `Commandant` (изменяющие операции `/api/blocks`, `/api/rooms`)
  - `RequireStudent` — `Student`
- **Ошибки доступа:** вместо HTML-редиректов возвращаются ответы `401 Unauthorized` и `403 Forbidden` в формате `application/problem+json`.
- **CORS:** политика `FrontendPolicy` разрешает только явные origins из `Cors:AllowedOrigins` с `AllowCredentials()`; wildcard `*` игнорируется.

### Основные эндпоинты API

| Группа | Маршрут | Доступ |
| --- | --- | --- |
| Состояние сервиса | `GET /api/health`, `GET /api/health/db` | Анонимный |
| CSRF-токен | `GET /api/antiforgery/token` | Анонимный |
| Аутентификация | `POST /api/auth/login` | Анонимный (с заголовком `X-XSRF-TOKEN`) |
| Сессия | `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/student-profile` | Авторизованный |
| Корпуса | `GET /api/blocks`, `GET /api/blocks/{id}` | Авторизованный |
| Управление корпусами | `POST /api/blocks`, `PUT /api/blocks/{id}`, `PATCH /api/blocks/{id}/archive`, `PATCH /api/blocks/{id}/restore` | `RequireStaff` |
| Типы служебных зон | `GET /api/room-service-types` | Авторизованный |
| Помещения | `GET /api/rooms`, `GET /api/rooms/{id}` | Авторизованный |
| Управление помещениями | `POST /api/rooms`, `PUT /api/rooms/{id}`, `PATCH /api/rooms/{id}/archive`, `PATCH /api/rooms/{id}/restore` | `RequireStaff` |
| Пользователи и роли | `GET /api/users`, `GET /api/users/available-students`, `POST /api/users`, `PATCH /api/users/{id}/role` | `RequireAdmin` |

---

## 9. Поддержка русского и таджикского языков

- Реализовано двуязычие: **русский (`ru`)** и **таджикский, кириллица (`tj`)**.
- Словари находятся в `src/i18n/translations/ru.ts` и `src/i18n/translations/tj.ts` (`tj.ts` типизирован через `TranslationDict` из `ru.ts`).
- Контекст `src/i18n/LanguageContext.tsx` предоставляет функции перевода, форматирования дат и маппинга доменных значений (роли, статусы студентов/заявок/платежей, способы оплаты, типы комнат, категории объявлений и аудита, зоны дежурств, дни недели).
- Переключатель **`RU | TJ`** (`src/components/LanguageSwitcher.tsx`) размещён на экране входа и в верхней панели.
- Выбранный язык сохраняется в `localStorage` под ключом `dormitory_app_language_v1` (по умолчанию `ru`), атрибут `document.documentElement.lang` синхронизируется как `ru` или `tg`.
- **Известные ограничения локализации:** 5 сообщений клиентской валидации в `handleCreatePayment` (`src/components/BillingManager.tsx`), тексты ошибок от сервера и данные, введённые пользователями, отображаются на русском языке / языке ввода.

---

## 10. Валюта и расчёты (TJS)

- Во всём интерфейсе (KPI, графики, таблица платежей, массовое начисление, личный кабинет студента, квитанции, печатные отчёты и экспорт CSV) используется таджикский сомони (**`TJS`**).
- Логика вынесена в `src/utils/currency.ts`:
  - `CURRENCY_CODE = 'TJS'`
  - `DEFAULT_MONTHLY_TARIFF_TJS = 3500`
  - `formatAmountNumber(amount, locale)` — форматирование числа с учётом локали (`ru-RU` / `tg-TJ`)
  - `formatCurrencyTJS(amount, locale)` — отображение сумм (например, `3 500 TJS`)
  - `formatCurrencyReceiptTJS(amount, locale)` — отображение итогов в квитанциях с двумя знаками после запятой (например, `3 500,00 TJS`)
- На квитанциях статус оплаты отображается условно (отметка «оплачено» выводится только для оплаченных записей).

---

## 11. Локальный запуск (Frontend и Backend)

### Требования
- **Node.js** (LTS) и **npm**
- **.NET SDK 10.0 LTS**
- **PostgreSQL 16+** (проверена совместимость вплоть до PostgreSQL 18)

### 1. Запуск Backend

Из каталога `backend/`:

```bash
# Настроить строку подключения в User Secrets (рекомендуется для разработки;
# UserSecretsId 8057b67c-2afb-4f1f-843b-f068187fb39d уже задан в Dormitory.Api.csproj)
dotnet user-secrets set "ConnectionStrings:DefaultConnection" \
  "Host=localhost;Port=5432;Database=dormitory_db;Username=dormitory_app;Password=ВАШ_ПАРОЛЬ" \
  --project src/Dormitory.Api/Dormitory.Api.csproj

# Восстановить зависимости и применить миграции
dotnet restore Dormitory.sln
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --migrate

# Идемпотентно инициализировать роли (при необходимости)
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj -- --init-roles

# Запустить API (по умолчанию http://localhost:5193)
dotnet run --project src/Dormitory.Api/Dormitory.Api.csproj
```

В среде `Development` доступны:
- `http://localhost:5193/api/health`
- `http://localhost:5193/api/health/db`
- `http://localhost:5193/api/antiforgery/token`
- `http://localhost:5193/swagger`
- `http://localhost:5193/openapi/v1.json`

### 2. Запуск Frontend

Из корня репозитория:

```bash
npm install
npm run dev
```

Приложение запускается на **`http://localhost:3000`** (`vite --port=3000 --host=0.0.0.0`). Встроенный Vite dev-proxy перенаправляет запросы `/api/*` на адрес из `VITE_API_TARGET` (или `BACKEND_API_URL`, по умолчанию `http://localhost:5193`). Если backend не запущен, proxy возвращает `503 Service Unavailable` в формате `application/problem+json` с `errorCode: "API_UNAVAILABLE"`.

Сборка production-версии frontend:

```bash
npm run build
npm run preview
```

---

## 12. Переменные окружения

Реальные пароли и строки подключения **нельзя** коммитить в Git.

### Frontend (корень репозитория)

| Переменная | Назначение | Значение по умолчанию |
| --- | --- | --- |
| `VITE_API_TARGET` | Целевой URL backend API для Vite dev-proxy (`/api/*`) | `http://localhost:5193` |
| `BACKEND_API_URL` | Резервная переменная для dev-proxy, если `VITE_API_TARGET` не задан | `http://localhost:5193` |

### Backend (`backend/.env.example`)

| Переменная | Назначение |
| --- | --- |
| `ASPNETCORE_ENVIRONMENT` | Среда выполнения (`Development` / `Production`) |
| `ASPNETCORE_URLS` | Адрес прослушивания при локальном запуске (например, `http://localhost:5193`) |
| `PORT` | Порт HTTP-сервера в Docker/Render (по умолчанию `8080`) |
| `ConnectionStrings__DefaultConnection` | Строка подключения PostgreSQL (формат Npgsql или URL `postgres://` / `postgresql://`) |
| `Database__ApplyMigrationsOnStartup` | Автоматически вызывать `MigrateAsync()` на старте (`false` по умолчанию) |
| `Identity__InitializeRolesOnStartup` | Идемпотентно создавать роли `Admin`/`Commandant`/`Student` на старте (`false` по умолчанию) |
| `SeedData__InitializeDormitoryOnStartup` | Запускать сидеры общежития и демо-студента на старте (`false` по умолчанию) |
| `SeedData__SeedDemoStudentOnStartup` | Запускать только сидер демо-студента на старте (`false` по умолчанию) |
| `Cors__AllowedOrigins__0`, `__1`, ... | Разрешённые origins фронтенда (без завершающего `/` и без `*`). Также поддерживается одна строка через `,` или `;` |
| `ForwardedHeaders__ForwardLimit` | Лимит прокси-переходов (`2` по умолчанию) |
| `ForwardedHeaders__KnownNetworks` | Дополнительные доверенные CIDR-сети reverse proxy |
| `ForwardedHeaders__TrustAllProxies` | Доверять всем прокси (`false` по умолчанию) |
| `HttpsRedirection__Enabled` | Включить HTTPS-редирект вне `Development` (`false` по умолчанию; `/api/health*` и `OPTIONS` всегда исключены) |
| `BootstrapAdmin__Enabled` | Разовое создание первого администратора на старте (`false` по умолчанию) |
| `BootstrapAdmin__Email` | Email первого администратора |
| `BootstrapAdmin__Password` | Надёжный пароль первого администратора (удалить после первого входа) |
| `BootstrapAdmin__FullName` | ФИО первого администратора |
| `BootstrapAdmin__UserName` | Логин первого администратора |

> **Безопасность `BootstrapAdmin`:** включайте `BootstrapAdmin__Enabled=true` только для первичного создания администратора на пустой базе; после успешного входа установите `BootstrapAdmin__Enabled=false` и удалите `BootstrapAdmin__Password` из переменных окружения.

---

## 13. Развёртывание на Vercel и Render

### Backend на Render (Docker)
- Используется корневой `Dockerfile` (multi-stage сборка: `mcr.microsoft.com/dotnet/sdk:10.0` → `mcr.microsoft.com/dotnet/aspnet:10.0`).
- **Docker Build Context:** корень репозитория (`.`); `.dockerignore` исключает frontend-файлы, артефакты сборки и секреты.
- **Безопасность контейнера:** запуск выполняется от непривилегированного пользователя `USER $APP_UID`.
- **Порт:** `ASPNETCORE_HTTP_PORTS=""`, процесс стартует на `http://0.0.0.0:${PORT:-8080}` с использованием переменной `PORT` от Render.
- **Reverse Proxy:** настроены `ForwardedHeaders` (`X-Forwarded-For`, `X-Forwarded-Proto`) с доверенными внутренними сетями (loopback, RFC1918, CGNAT `100.64.0.0/10`, IPv6 ULA). Запросы `OPTIONS` и `/api/health*` не подвергаются HTTPS-редиректу.
- **Переменные в Render:** задайте `ASPNETCORE_ENVIRONMENT=Production`, `ConnectionStrings__DefaultConnection` и `Cors__AllowedOrigins__0=https://dormitory-management-system-k-03.vercel.app`. При первом запуске на пустой базе при необходимости разово включите `Database__ApplyMigrationsOnStartup`, `Identity__InitializeRolesOnStartup` и `BootstrapAdmin__*`.

### Frontend на Vercel
- В корне репозитория настроен `vercel.json`:
  - `/api/(.*)` проксируется на `https://dormitory-management-system-k-03.onrender.com/api/$1`;
  - все остальные маршруты `/((?!api/).*)` направляются на `/index.html` для корректной работы SPA.
- Команда сборки: `npm run build`, выходной каталог: `dist`.

---

## 14. Проверка состояния API и тестирование

### Проверка состояния API (curl)

```bash
# Проверка доступности API (не требует БД)
curl -i https://dormitory-management-system-k-03.onrender.com/api/health

# Проверка подключения к PostgreSQL (возвращает 503 при недоступной БД)
curl -i https://dormitory-management-system-k-03.onrender.com/api/health/db

# Проверка проксирования через Vercel
curl -i https://dormitory-management-system-k-03.vercel.app/api/health
```

### Тестирование Backend (`xUnit`)

Из каталога `backend/`:

```bash
dotnet test Dormitory.sln
```

Проект `backend/tests/Dormitory.Tests` содержит `96` тестов (`[Fact]`/`[Theory]`) и включает:
- **Интеграционные тесты (`Integration/`):** `AuthEndpointsTests`, `BlocksAndRoomsEndpointsTests`, `FallbackAuthorizationTests`, `HealthAndSecurityEndpointsTests`, `ProductionDeploymentPipelineTests`, `UsersEndpointsTests`.
- **Модульные тесты (`Unit/`):** `AutoValidateAntiforgeryFilterTests`, `DemoStudentSeederTests`, `DevelopmentAdminBootstrapperTests`, `DormitoryDataSeederTests`, `DormitoryDbContextModelTests`, `DomainEntityModelConfigurationTests`, `GlobalExceptionHandlerTests`, `InitialAdminBootstrapperTests`, `PostgresConnectionStringResolverTests`, `SystemRoleInitializerTests`, `SystemRolesTests`, а также тесты доменных сущностей в `Unit/Domain/`.

### Проверка Frontend

Из корня репозитория:

```bash
# Проверка типов TypeScript
npm run lint

# Проверка production-сборки Vite
npm run build
```

В `src/context/DormitoryContext.studentProfile.test.ts` также находится модульная проверка функций сопоставления и объединения профиля студента (`node:assert/strict`). Отдельный скрипт `npm test` в `package.json` не настроен.
