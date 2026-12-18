using System;
using Dormitory.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Dormitory.Infrastructure.Persistence.Migrations;

[DbContext(typeof(DormitoryDbContext))]
[Migration("20261001000001_InitialBaselineSchema")]
public partial class InitialBaselineSchema : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "asp_net_roles",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                normalized_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                concurrency_stamp = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_roles", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_users",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                full_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                office = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                office_hours = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                status_notice = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                avatar_url = table.Column<string>(type: "text", nullable: true),
                is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                normalized_user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                normalized_email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                email_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                password_hash = table.Column<string>(type: "text", nullable: true),
                security_stamp = table.Column<string>(type: "text", nullable: false),
                concurrency_stamp = table.Column<string>(type: "text", nullable: true),
                phone_number = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                phone_number_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                two_factor_enabled = table.Column<bool>(type: "boolean", nullable: false),
                lockout_end = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                lockout_enabled = table.Column<bool>(type: "boolean", nullable: false),
                access_failed_count = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_users", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "faculties",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                code = table.Column<string>(type: "varchar", nullable: false),
                name = table.Column<string>(type: "varchar", nullable: false),
                is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_faculties", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "room_service_types",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                code = table.Column<string>(type: "varchar", nullable: false),
                name = table.Column<string>(type: "varchar", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_room_service_types", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_role_claims",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                role_id = table.Column<Guid>(type: "uuid", nullable: false),
                claim_type = table.Column<string>(type: "text", nullable: true),
                claim_value = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_role_claims", x => x.id);
                table.ForeignKey(
                    name: "FK_asp_net_role_claims_asp_net_roles_role_id",
                    column: x => x.role_id,
                    principalTable: "asp_net_roles",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_user_claims",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                user_id = table.Column<Guid>(type: "uuid", nullable: false),
                claim_type = table.Column<string>(type: "text", nullable: true),
                claim_value = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_user_claims", x => x.id);
                table.ForeignKey(
                    name: "FK_asp_net_user_claims_asp_net_users_user_id",
                    column: x => x.user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_user_logins",
            columns: table => new
            {
                login_provider = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                provider_key = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                provider_display_name = table.Column<string>(type: "text", nullable: true),
                user_id = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_user_logins", x => new { x.login_provider, x.provider_key });
                table.ForeignKey(
                    name: "FK_asp_net_user_logins_asp_net_users_user_id",
                    column: x => x.user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_user_roles",
            columns: table => new
            {
                user_id = table.Column<Guid>(type: "uuid", nullable: false),
                role_id = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_user_roles", x => new { x.user_id, x.role_id });
                table.ForeignKey(
                    name: "FK_asp_net_user_roles_asp_net_roles_role_id",
                    column: x => x.role_id,
                    principalTable: "asp_net_roles",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_asp_net_user_roles_asp_net_users_user_id",
                    column: x => x.user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "asp_net_user_tokens",
            columns: table => new
            {
                user_id = table.Column<Guid>(type: "uuid", nullable: false),
                login_provider = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                value = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_asp_net_user_tokens", x => new { x.user_id, x.login_provider, x.name });
                table.ForeignKey(
                    name: "FK_asp_net_user_tokens_asp_net_users_user_id",
                    column: x => x.user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "students",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                user_id = table.Column<Guid>(type: "uuid", nullable: true),
                full_name = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false),
                faculty_id = table.Column<int>(type: "integer", nullable: false),
                course = table.Column<short>(type: "smallint", nullable: false),
                passport_data = table.Column<string>(type: "text", nullable: false),
                passport_hash = table.Column<string>(type: "varchar(128)", maxLength: 128, nullable: false),
                phone = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false),
                status = table.Column<string>(type: "varchar", nullable: false),
                gender = table.Column<string>(type: "varchar", nullable: false),
                avatar_url = table.Column<string>(type: "text", nullable: true),
                is_archived = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false, defaultValueSql: "now()"),
                updated_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false, defaultValueSql: "now()")
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_students", x => x.id);
                table.ForeignKey(
                    name: "FK_students_asp_net_users_user_id",
                    column: x => x.user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_students_faculties_faculty_id",
                    column: x => x.faculty_id,
                    principalTable: "faculties",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "rooms",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                room_number = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false),
                block = table.Column<string>(type: "varchar", nullable: false),
                floor = table.Column<short>(type: "smallint", nullable: false),
                is_service_room = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                capacity = table.Column<short>(type: "smallint", nullable: false),
                gender_preference = table.Column<string>(type: "varchar", nullable: true),
                room_type = table.Column<string>(type: "varchar", nullable: true),
                has_balcony = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                notes = table.Column<string>(type: "text", nullable: true),
                service_type_id = table.Column<int>(type: "integer", nullable: true),
                operating_hours = table.Column<string>(type: "varchar", nullable: true),
                status_notes = table.Column<string>(type: "text", nullable: true),
                is_archived = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_rooms", x => x.id);
                table.UniqueConstraint("ak_rooms_id_is_service_room", x => new { x.id, x.is_service_room });
                table.CheckConstraint("ck_rooms_block_allowed", "block IN ('Корпус А', 'Корпус Б')");
                table.CheckConstraint("ck_rooms_service_type_consistency", "(is_service_room = false AND service_type_id IS NULL) OR (is_service_room = true AND service_type_id IS NOT NULL)");
                table.ForeignKey(
                    name: "FK_rooms_room_service_types_service_type_id",
                    column: x => x.service_type_id,
                    principalTable: "room_service_types",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "student_account_invitations",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                student_id = table.Column<int>(type: "integer", nullable: false),
                token_hash = table.Column<string>(type: "varchar(128)", maxLength: 128, nullable: false),
                failed_attempts = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)0),
                max_attempts = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)5),
                last_failed_attempt_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                expires_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                used_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                revoked_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: true),
                revoked_reason = table.Column<string>(type: "varchar", nullable: true),
                created_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false, defaultValueSql: "now()")
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_student_account_invitations", x => x.id);
                table.ForeignKey(
                    name: "FK_student_account_invitations_asp_net_users_created_by_user_id",
                    column: x => x.created_by_user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_student_account_invitations_students_student_id",
                    column: x => x.student_id,
                    principalTable: "students",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "accommodation_history",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                student_id = table.Column<int>(type: "integer", nullable: false),
                room_id = table.Column<int>(type: "integer", nullable: false),
                room_is_service = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                settled_at = table.Column<DateOnly>(type: "date", nullable: false),
                evicted_at = table.Column<DateOnly>(type: "date", nullable: true),
                eviction_reason = table.Column<string>(type: "text", nullable: true),
                settled_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                evicted_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false, defaultValueSql: "now()")
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_accommodation_history", x => x.id);
                table.CheckConstraint("ck_accommodation_history_room_is_service_false", "room_is_service = false");
                table.ForeignKey(
                    name: "FK_accommodation_history_asp_net_users_evicted_by_user_id",
                    column: x => x.evicted_by_user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_accommodation_history_asp_net_users_settled_by_user_id",
                    column: x => x.settled_by_user_id,
                    principalTable: "asp_net_users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_accommodation_history_rooms_room_id_room_is_service",
                    columns: x => new { x.room_id, x.room_is_service },
                    principalTable: "rooms",
                    principalColumns: new[] { "id", "is_service_room" },
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_accommodation_history_students_student_id",
                    column: x => x.student_id,
                    principalTable: "students",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "room_equipment",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                room_id = table.Column<int>(type: "integer", nullable: false),
                item_name = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false),
                quantity = table.Column<short>(type: "smallint", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_room_equipment", x => x.id);
                table.ForeignKey(
                    name: "FK_room_equipment_rooms_room_id",
                    column: x => x.room_id,
                    principalTable: "rooms",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "ix_accommodation_history_evicted_by_user_id",
            table: "accommodation_history",
            column: "evicted_by_user_id");

        migrationBuilder.CreateIndex(
            name: "ix_accommodation_history_room_id_room_is_service",
            table: "accommodation_history",
            columns: new[] { "room_id", "room_is_service" });

        migrationBuilder.CreateIndex(
            name: "ix_accommodation_history_settled_by_user_id",
            table: "accommodation_history",
            column: "settled_by_user_id");

        migrationBuilder.CreateIndex(
            name: "ix_accommodation_history_student_id",
            table: "accommodation_history",
            column: "student_id");

        migrationBuilder.CreateIndex(
            name: "ux_active_accommodation_per_student",
            table: "accommodation_history",
            column: "student_id",
            unique: true,
            filter: "evicted_at IS NULL");

        migrationBuilder.CreateIndex(
            name: "RoleNameIndex",
            table: "asp_net_roles",
            column: "normalized_name",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_asp_net_role_claims_role_id",
            table: "asp_net_role_claims",
            column: "role_id");

        migrationBuilder.CreateIndex(
            name: "IX_asp_net_user_claims_user_id",
            table: "asp_net_user_claims",
            column: "user_id");

        migrationBuilder.CreateIndex(
            name: "IX_asp_net_user_logins_user_id",
            table: "asp_net_user_logins",
            column: "user_id");

        migrationBuilder.CreateIndex(
            name: "IX_asp_net_user_roles_role_id",
            table: "asp_net_user_roles",
            column: "role_id");

        migrationBuilder.CreateIndex(
            name: "ux_user_single_role",
            table: "asp_net_user_roles",
            column: "user_id",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "EmailIndex",
            table: "asp_net_users",
            column: "normalized_email",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "UserNameIndex",
            table: "asp_net_users",
            column: "normalized_user_name",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_faculties_code",
            table: "faculties",
            column: "code",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_faculties_name",
            table: "faculties",
            column: "name",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_room_equipment_room_id_item_name",
            table: "room_equipment",
            columns: new[] { "room_id", "item_name" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_room_service_types_code",
            table: "room_service_types",
            column: "code",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_room_service_types_name",
            table: "room_service_types",
            column: "name",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_rooms_service_type_id",
            table: "rooms",
            column: "service_type_id");

        migrationBuilder.CreateIndex(
            name: "ux_rooms_block_room_number",
            table: "rooms",
            columns: new[] { "block", "room_number" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_student_account_invitations_created_by_user_id",
            table: "student_account_invitations",
            column: "created_by_user_id");

        migrationBuilder.CreateIndex(
            name: "ix_student_account_invitations_student_id",
            table: "student_account_invitations",
            column: "student_id");

        migrationBuilder.CreateIndex(
            name: "ux_active_invite_per_student",
            table: "student_account_invitations",
            column: "student_id",
            unique: true,
            filter: "used_at IS NULL AND revoked_at IS NULL");

        migrationBuilder.CreateIndex(
            name: "ux_student_account_invitations_token_hash",
            table: "student_account_invitations",
            column: "token_hash",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ix_students_faculty_id",
            table: "students",
            column: "faculty_id");

        migrationBuilder.CreateIndex(
            name: "ux_students_passport_hash",
            table: "students",
            column: "passport_hash",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_students_user_id",
            table: "students",
            column: "user_id",
            unique: true,
            filter: "user_id IS NOT NULL");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "accommodation_history");
        migrationBuilder.DropTable(name: "asp_net_role_claims");
        migrationBuilder.DropTable(name: "asp_net_user_claims");
        migrationBuilder.DropTable(name: "asp_net_user_logins");
        migrationBuilder.DropTable(name: "asp_net_user_roles");
        migrationBuilder.DropTable(name: "asp_net_user_tokens");
        migrationBuilder.DropTable(name: "room_equipment");
        migrationBuilder.DropTable(name: "student_account_invitations");
        migrationBuilder.DropTable(name: "asp_net_roles");
        migrationBuilder.DropTable(name: "rooms");
        migrationBuilder.DropTable(name: "students");
        migrationBuilder.DropTable(name: "asp_net_users");
        migrationBuilder.DropTable(name: "room_service_types");
        migrationBuilder.DropTable(name: "faculties");
    }
}
