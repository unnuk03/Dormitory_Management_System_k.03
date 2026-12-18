using System;
using Dormitory.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Dormitory.Infrastructure.Persistence.Migrations;

[DbContext(typeof(DormitoryDbContext))]
[Migration("20261216000002_FlexibleFloorsAndServiceFirstFloor")]
public partial class FlexibleFloorsAndServiceFirstFloor : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // 1. Создание справочника корпусов с независимой этажностью
        migrationBuilder.CreateTable(
            name: "dormitory_blocks",
            columns: table => new
            {
                id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                code = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false),
                name = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false),
                room_suffix = table.Column<string>(type: "varchar(10)", maxLength: 10, nullable: false),
                floors_count = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)4),
                living_rooms_per_floor = table.Column<short>(type: "smallint", nullable: false, defaultValue: (short)10),
                has_elevator = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                created_at = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false, defaultValueSql: "now()")
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_dormitory_blocks", x => x.id);
                table.CheckConstraint("ck_dormitory_blocks_floors_count", "floors_count >= 2");
                table.CheckConstraint("ck_dormitory_blocks_living_rooms_per_floor", "living_rooms_per_floor >= 1");
            });

        migrationBuilder.CreateIndex(
            name: "ux_dormitory_blocks_code",
            table: "dormitory_blocks",
            column: "code",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "ux_dormitory_blocks_name",
            table: "dormitory_blocks",
            column: "name",
            unique: true);

        // 2. Уточнение длин столбцов room_service_types и добавление block_id (пока nullable для безопасного backfill)
        migrationBuilder.AlterColumn<string>(
            name: "code",
            table: "room_service_types",
            type: "varchar(30)",
            maxLength: 30,
            nullable: false,
            oldClrType: typeof(string),
            oldType: "varchar");

        migrationBuilder.AlterColumn<string>(
            name: "name",
            table: "room_service_types",
            type: "varchar(100)",
            maxLength: 100,
            nullable: false,
            oldClrType: typeof(string),
            oldType: "varchar");

        migrationBuilder.AddColumn<int>(
            name: "block_id",
            table: "rooms",
            type: "integer",
            nullable: true);

        // 3. Неразрушающая миграция существующих данных:
        //    - засев корпусов и справочника типов служебных помещений;
        //    - привязка rooms.block_id;
        //    - переселение открытых записей accommodation_history с 1-го этажа на этажи 2..N без удаления истории;
        //    - архивация legacy жилых комнат 1-го этажа и устаревших записей лифтового холла;
        //    - создание недостающих служебных помещений 1-го этажа (включая кабинет коменданта и тех. помещение).
        migrationBuilder.Sql(
            """
            INSERT INTO dormitory_blocks (code, name, room_suffix, floors_count, living_rooms_per_floor, has_elevator, is_active)
            VALUES
                ('A', 'Корпус А', 'А', 5, 10, true, true),
                ('B', 'Корпус Б', 'Б', 4, 10, true, true)
            ON CONFLICT (name) DO NOTHING;

            INSERT INTO dormitory_blocks (code, name, room_suffix, floors_count, living_rooms_per_floor, has_elevator, is_active)
            SELECT DISTINCT
                'BLK_' || substr(md5(r.block), 1, 8),
                r.block,
                COALESCE(NULLIF(upper(right(regexp_replace(r.block, '\s+', '', 'g'), 1)), ''), 'X'),
                GREATEST(COALESCE((SELECT MAX(r2.floor) FROM rooms r2 WHERE r2.block = r.block), 4), 2)::smallint,
                10::smallint,
                true,
                true
            FROM rooms r
            WHERE NOT EXISTS (SELECT 1 FROM dormitory_blocks b WHERE b.name = r.block)
            ON CONFLICT (name) DO NOTHING;

            UPDATE rooms r
            SET block_id = b.id
            FROM dormitory_blocks b
            WHERE b.name = r.block
              AND r.block_id IS NULL;

            UPDATE dormitory_blocks b
            SET floors_count = GREATEST(
                b.floors_count,
                COALESCE((SELECT MAX(r.floor) FROM rooms r WHERE r.block_id = b.id AND r.is_archived = false), 2)
            )::smallint;

            ALTER TABLE room_service_types
                DROP CONSTRAINT IF EXISTS ck_room_service_types_code_allowed;

            INSERT INTO room_service_types (code, name)
            VALUES
                ('study', 'Читальный зал'),
                ('laundry', 'Прачечная'),
                ('kitchen', 'Кухня'),
                ('restroom', 'Санузлы'),
                ('technical', 'Техническое помещение'),
                ('commandant_office', 'Кабинет коменданта'),
                ('elevator', 'Лифт / лестница (устар.)')
            ON CONFLICT (code) DO NOTHING;

            DO $$
            DECLARE
                v_active RECORD;
                v_target_room_id integer;
                v_target_room_number varchar(30);
                v_has_living_on_upper boolean;
            BEGIN
                FOR v_active IN
                    SELECT
                        ah.id AS history_id,
                        ah.student_id,
                        ah.room_id AS old_room_id,
                        ah.settled_by_user_id,
                        s.gender,
                        r.block_id,
                        r.block
                    FROM accommodation_history ah
                    JOIN rooms r ON r.id = ah.room_id
                    JOIN students s ON s.id = ah.student_id
                    WHERE ah.evicted_at IS NULL
                      AND r.floor = 1
                    ORDER BY ah.id
                LOOP
                    SELECT EXISTS (
                        SELECT 1
                        FROM rooms r2
                        WHERE r2.block_id = v_active.block_id
                          AND r2.is_service_room = false
                          AND r2.is_archived = false
                          AND r2.floor >= 2
                    ) INTO v_has_living_on_upper;

                    IF NOT v_has_living_on_upper THEN
                        RAISE EXCEPTION 'Невозможно перенести проживающего студента id=% с 1-го этажа (%): отсутствуют активные жилые комнаты на 2+ этажах.',
                            v_active.student_id, v_active.block;
                    END IF;

                    SELECT r2.id, r2.room_number
                    INTO v_target_room_id, v_target_room_number
                    FROM rooms r2
                    WHERE r2.block_id = v_active.block_id
                      AND r2.is_service_room = false
                      AND r2.is_archived = false
                      AND r2.floor >= 2
                      AND (r2.gender_preference IS NULL OR r2.gender_preference IN ('любой', v_active.gender))
                      AND (
                          SELECT COUNT(*)
                          FROM accommodation_history ah2
                          WHERE ah2.room_id = r2.id
                            AND ah2.evicted_at IS NULL
                      ) < r2.capacity
                    ORDER BY r2.floor, r2.room_number
                    LIMIT 1;

                    IF v_target_room_id IS NULL THEN
                        RAISE EXCEPTION 'Недостаточно свободных мест на 2+ этажах корпуса % для автоматического переноса студента id=%.',
                            v_active.block, v_active.student_id;
                    END IF;

                    UPDATE accommodation_history
                    SET evicted_at = CURRENT_DATE,
                        eviction_reason = 'Автоматическое переселение в комнату ' || v_target_room_number || ' при переводе 1-го этажа в служебный режим'
                    WHERE id = v_active.history_id
                      AND evicted_at IS NULL;

                    INSERT INTO accommodation_history (
                        student_id,
                        room_id,
                        room_is_service,
                        settled_at,
                        settled_by_user_id,
                        created_at
                    )
                    VALUES (
                        v_active.student_id,
                        v_target_room_id,
                        false,
                        CURRENT_DATE,
                        v_active.settled_by_user_id,
                        now()
                    );
                END LOOP;
            END $$;

            UPDATE rooms
            SET is_archived = true,
                notes = COALESCE(notes || E'\n', '') || '[Архив миграции 2.7-F1: 1-й этаж переведён в служебный режим]'
            WHERE is_service_room = false
              AND floor = 1
              AND is_archived = false;

            UPDATE rooms r
            SET is_archived = true,
                status_notes = COALESCE(r.status_notes || '; ', '') || 'Архивировано: лестницы и лифт отображаются как элементы плана этажа'
            FROM room_service_types rst
            WHERE r.service_type_id = rst.id
              AND rst.code = 'elevator'
              AND r.is_archived = false;

            INSERT INTO rooms (
                block_id,
                room_number,
                block,
                floor,
                is_service_room,
                capacity,
                has_balcony,
                service_type_id,
                operating_hours,
                status_notes,
                notes,
                is_archived
            )
            SELECT
                b.id,
                spec.room_label || ' (' || b.room_suffix || ')',
                b.name,
                1::smallint,
                true,
                0::smallint,
                false,
                rst.id,
                spec.hours,
                spec.status_note,
                spec.note,
                false
            FROM dormitory_blocks b
            CROSS JOIN (
                VALUES
                    ('study', 'Читальный зал 1Э', '08:00 – 23:00', 'Открыто (тихая зона)', 'Помещение для самостоятельной подготовки на 1-м этаже'),
                    ('laundry', 'Прачечная 1Э', '07:00 – 22:00', 'Исправна (4 стиральные машины)', 'Общая прачечная 1-го этажа'),
                    ('kitchen', 'Общая кухня 1Э', '06:00 – 23:30', 'Исправна (индукционные плиты)', 'Центральная кухня 1-го этажа'),
                    ('restroom', 'Санузлы 1Э', 'Круглосуточно', 'Санитарное состояние в норме', 'Общественные санузлы 1-го этажа'),
                    ('technical', 'Техническое помещение 1Э', 'Доступ персонала', 'Штатный режим', 'Узел инженерных коммуникаций 1-го этажа'),
                    ('commandant_office', 'Кабинет коменданта', 'Пн–Сб 09:00 – 18:00', 'Дежурный приём у главного входа', 'Отдельный кабинет коменданта рядом с главным входом')
            ) AS spec(code, room_label, hours, status_note, note)
            JOIN room_service_types rst ON rst.code = spec.code
            WHERE b.is_active = true
              AND NOT EXISTS (
                  SELECT 1
                  FROM rooms existing
                  WHERE existing.block_id = b.id
                    AND existing.floor = 1
                    AND existing.service_type_id = rst.id
                    AND existing.is_archived = false
              )
            ON CONFLICT (block, room_number) DO NOTHING;
            """);

        // 4. Завершение схемы: NOT NULL для rooms.block_id, FK на dormitory_blocks и обновлённые CHECK
        migrationBuilder.AlterColumn<int>(
            name: "block_id",
            table: "rooms",
            type: "integer",
            nullable: false,
            oldClrType: typeof(int),
            oldType: "integer",
            oldNullable: true);

        migrationBuilder.CreateIndex(
            name: "ix_rooms_block_id",
            table: "rooms",
            column: "block_id");

        migrationBuilder.AddForeignKey(
            name: "FK_rooms_dormitory_blocks_block_id",
            table: "rooms",
            column: "block_id",
            principalTable: "dormitory_blocks",
            principalColumn: "id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.Sql(
            """
            ALTER TABLE rooms DROP CONSTRAINT IF EXISTS ck_rooms_block_allowed;
            ALTER TABLE rooms DROP CONSTRAINT IF EXISTS ck_rooms_floor_range;
            """);

        migrationBuilder.AddCheckConstraint(
            name: "ck_rooms_floor_positive",
            table: "rooms",
            sql: "floor >= 1");

        migrationBuilder.AddCheckConstraint(
            name: "ck_rooms_floor_purpose_consistency",
            table: "rooms",
            sql: "(is_service_room = false AND floor >= 2) OR (is_service_room = true)");

        migrationBuilder.AddCheckConstraint(
            name: "ck_room_service_types_code_allowed",
            table: "room_service_types",
            sql: "code IN ('kitchen', 'laundry', 'study', 'restroom', 'commandant_office', 'technical', 'elevator')");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropCheckConstraint(
            name: "ck_room_service_types_code_allowed",
            table: "room_service_types");

        migrationBuilder.DropCheckConstraint(
            name: "ck_rooms_floor_purpose_consistency",
            table: "rooms");

        migrationBuilder.DropCheckConstraint(
            name: "ck_rooms_floor_positive",
            table: "rooms");

        migrationBuilder.DropForeignKey(
            name: "FK_rooms_dormitory_blocks_block_id",
            table: "rooms");

        migrationBuilder.DropIndex(
            name: "ix_rooms_block_id",
            table: "rooms");

        migrationBuilder.DropColumn(
            name: "block_id",
            table: "rooms");

        migrationBuilder.DropTable(
            name: "dormitory_blocks");

        migrationBuilder.AlterColumn<string>(
            name: "name",
            table: "room_service_types",
            type: "varchar",
            nullable: false,
            oldClrType: typeof(string),
            oldType: "varchar(100)",
            oldMaxLength: 100);

        migrationBuilder.AlterColumn<string>(
            name: "code",
            table: "room_service_types",
            type: "varchar",
            nullable: false,
            oldClrType: typeof(string),
            oldType: "varchar(30)",
            oldMaxLength: 30);

        migrationBuilder.Sql(
            """
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM rooms WHERE block NOT IN ('Корпус А', 'Корпус Б')
                ) THEN
                    ALTER TABLE rooms
                        ADD CONSTRAINT ck_rooms_block_allowed CHECK (block IN ('Корпус А', 'Корпус Б'));
                END IF;
            END $$;
            """);
    }
}
