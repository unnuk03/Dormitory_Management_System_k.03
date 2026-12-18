using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dormitory.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RoomIntegrityAndArchivalConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Синхронизация денормализованного поля rooms.block с актуальным именем корпуса перед переключением индекса
            migrationBuilder.Sql(
                """
                UPDATE rooms r
                SET block = b.name
                FROM dormitory_blocks b
                WHERE r.block_id = b.id
                  AND r.block IS DISTINCT FROM b.name;
                """);

            migrationBuilder.DropIndex(
                name: "ux_rooms_block_room_number",
                table: "rooms");

            migrationBuilder.CreateIndex(
                name: "ux_rooms_block_id_room_number_active",
                table: "rooms",
                columns: new[] { "block_id", "room_number" },
                unique: true,
                filter: "is_archived = false");

            migrationBuilder.AddCheckConstraint(
                name: "ck_rooms_capacity_consistency",
                table: "rooms",
                sql: "(is_service_room = false AND capacity >= 1) OR (is_service_room = true AND capacity = 0)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_room_equipment_quantity_positive",
                table: "room_equipment",
                sql: "quantity > 0");

            // Триггерная защита целостности при переименовании корпуса, изменении этажности,
            // архивации и проверке 1-го этажа для кабинета коменданта
            migrationBuilder.Sql(
                """
                CREATE OR REPLACE FUNCTION fn_sync_rooms_block_on_block_rename()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                BEGIN
                    IF NEW.name IS DISTINCT FROM OLD.name THEN
                        UPDATE rooms
                        SET block = NEW.name
                        WHERE block_id = NEW.id
                          AND block IS DISTINCT FROM NEW.name;
                    END IF;

                    RETURN NEW;
                END;
                $$;

                DROP TRIGGER IF EXISTS trg_dormitory_blocks_sync_room_block ON dormitory_blocks;
                CREATE TRIGGER trg_dormitory_blocks_sync_room_block
                AFTER UPDATE OF name ON dormitory_blocks
                FOR EACH ROW
                EXECUTE FUNCTION fn_sync_rooms_block_on_block_rename();

                CREATE OR REPLACE FUNCTION fn_sync_room_block_name_from_block_id()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                DECLARE
                    v_block_name varchar(100);
                BEGIN
                    SELECT name INTO v_block_name
                    FROM dormitory_blocks
                    WHERE id = NEW.block_id;

                    IF v_block_name IS NOT NULL THEN
                        NEW.block := v_block_name;
                    END IF;

                    RETURN NEW;
                END;
                $$;

                DROP TRIGGER IF EXISTS trg_rooms_sync_block_name ON rooms;
                CREATE TRIGGER trg_rooms_sync_block_name
                BEFORE INSERT OR UPDATE OF block_id, block ON rooms
                FOR EACH ROW
                EXECUTE FUNCTION fn_sync_room_block_name_from_block_id();

                CREATE OR REPLACE FUNCTION fn_enforce_room_block_and_floor_integrity()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                DECLARE
                    v_floors_count smallint;
                    v_service_code varchar(30);
                BEGIN
                    IF NEW.is_archived = false THEN
                        SELECT floors_count INTO v_floors_count
                        FROM dormitory_blocks
                        WHERE id = NEW.block_id;

                        IF v_floors_count IS NOT NULL AND NEW.floor > v_floors_count THEN
                            RAISE EXCEPTION 'Этаж % помещения % превышает настроенную этажность корпуса (% эт.).',
                                NEW.floor, NEW.room_number, v_floors_count;
                        END IF;
                    END IF;

                    IF NEW.is_service_room = true AND NEW.service_type_id IS NOT NULL THEN
                        SELECT code INTO v_service_code
                        FROM room_service_types
                        WHERE id = NEW.service_type_id;

                        IF v_service_code = 'commandant_office' AND NEW.floor <> 1 THEN
                            RAISE EXCEPTION 'Кабинет коменданта должен располагаться только на 1-м служебном этаже.';
                        END IF;
                    END IF;

                    IF NEW.is_archived = true OR NEW.is_service_room = true THEN
                        IF EXISTS (
                            SELECT 1
                            FROM accommodation_history ah
                            WHERE ah.room_id = NEW.id
                              AND ah.evicted_at IS NULL
                        ) THEN
                            RAISE EXCEPTION 'Нельзя архивировать или переводить в служебный режим комнату %, пока в ней числятся проживающие студенты.',
                                NEW.room_number;
                        END IF;
                    END IF;

                    RETURN NULL;
                END;
                $$;

                DROP TRIGGER IF EXISTS trg_rooms_enforce_floor_and_occupancy_integrity ON rooms;
                CREATE CONSTRAINT TRIGGER trg_rooms_enforce_floor_and_occupancy_integrity
                AFTER INSERT OR UPDATE OF block_id, floor, is_archived, is_service_room, service_type_id ON rooms
                DEFERRABLE INITIALLY DEFERRED
                FOR EACH ROW
                EXECUTE FUNCTION fn_enforce_room_block_and_floor_integrity();

                CREATE OR REPLACE FUNCTION fn_enforce_block_floors_count_against_rooms()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $$
                DECLARE
                    v_max_active_floor smallint;
                BEGIN
                    IF NEW.floors_count < OLD.floors_count THEN
                        SELECT MAX(r.floor) INTO v_max_active_floor
                        FROM rooms r
                        WHERE r.block_id = NEW.id
                          AND r.is_archived = false
                          AND r.floor > NEW.floors_count;

                        IF v_max_active_floor IS NOT NULL THEN
                            RAISE EXCEPTION 'Нельзя сократить этажность корпуса "%" до %: на %-м этаже остаются активные помещения.',
                                NEW.name, NEW.floors_count, v_max_active_floor;
                        END IF;
                    END IF;

                    RETURN NULL;
                END;
                $$;

                DROP TRIGGER IF EXISTS trg_dormitory_blocks_enforce_floors_count ON dormitory_blocks;
                CREATE CONSTRAINT TRIGGER trg_dormitory_blocks_enforce_floors_count
                AFTER UPDATE OF floors_count ON dormitory_blocks
                DEFERRABLE INITIALLY DEFERRED
                FOR EACH ROW
                EXECUTE FUNCTION fn_enforce_block_floors_count_against_rooms();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                DROP TRIGGER IF EXISTS trg_dormitory_blocks_enforce_floors_count ON dormitory_blocks;
                DROP FUNCTION IF EXISTS fn_enforce_block_floors_count_against_rooms();

                DROP TRIGGER IF EXISTS trg_rooms_enforce_floor_and_occupancy_integrity ON rooms;
                DROP FUNCTION IF EXISTS fn_enforce_room_block_and_floor_integrity();

                DROP TRIGGER IF EXISTS trg_rooms_sync_block_name ON rooms;
                DROP FUNCTION IF EXISTS fn_sync_room_block_name_from_block_id();

                DROP TRIGGER IF EXISTS trg_dormitory_blocks_sync_room_block ON dormitory_blocks;
                DROP FUNCTION IF EXISTS fn_sync_rooms_block_on_block_rename();
                """);

            migrationBuilder.DropIndex(
                name: "ux_rooms_block_id_room_number_active",
                table: "rooms");

            migrationBuilder.DropCheckConstraint(
                name: "ck_rooms_capacity_consistency",
                table: "rooms");

            migrationBuilder.DropCheckConstraint(
                name: "ck_room_equipment_quantity_positive",
                table: "room_equipment");

            migrationBuilder.CreateIndex(
                name: "ux_rooms_block_room_number",
                table: "rooms",
                columns: new[] { "block", "room_number" },
                unique: true);
        }
    }
}
