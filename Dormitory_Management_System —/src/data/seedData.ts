/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Student, Room, ServiceRequest, Payment, AuditLog, User, Announcement, DutySchedule, RequestType, RequestPriority, RequestStatus, PaymentStatus } from '../types/dormitory';

export const INITIAL_USERS: User[] = [
  {
    id: 1,
    username: 'admin',
    fullName: 'Системный администратор',
    role: 'Администратор',
    email: 'admin@dorm.univ.ru',
    phone: '+992 (92) 888-44-22',
    office: 'Ректорат / IT-отдел, каб. 305',
    officeHours: 'Пн–Пт: 09:00 – 18:00',
    statusNotice: 'Администратор информационной системы',
    createdAt: '2026-09-01',
  },
  {
    id: 2,
    username: 'komendant',
    fullName: 'Анна Васильевна Соколова',
    role: 'Комендант',
    email: 'komendant@dorm.univ.ru',
    phone: '+992 (92) 777-12-34',
    office: 'Кабинет коменданта № 100 (1 этаж, Корпус А)',
    officeHours: 'Пн–Пт: 08:30 – 17:30 (Обед: 13:00 – 14:00)',
    statusNotice: 'На рабочем месте (приём студентов)',
    createdAt: '2026-09-01',
  },
  {
    id: 3,
    username: 'alisher',
    fullName: 'Алишер Каримов',
    role: 'Студент',
    email: 'alisher.karimov@student.univ.ru',
    phone: '+992 (918) 43-21-00',
    studentId: 101,
    createdAt: '2026-09-01',
  },
  {
    id: 4,
    username: 'sofia',
    fullName: 'София Дмитриева',
    role: 'Студент',
    email: 'sofia.dmitrieva@student.univ.ru',
    phone: '+992 (92) 555-99-88',
    studentId: 106,
    createdAt: '2026-09-01',
  },
];

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 1,
    title: 'Санитарный день и генеральная уборка кухонь',
    content: 'Внимание всем жильцам! В эту пятницу с 14:00 до 18:00 проводится санитарная обработка кухонных блоков 1–4 этажей обоих корпусов. Просьба убрать личную посуду из шкафов и освободить рабочие столы.',
    category: 'Санитарный день',
    date: '2026-10-25',
    author: 'Комендант Соколова А.В.',
    isPinned: true,
  },
  {
    id: 2,
    title: 'График выдачи и смены постельного белья',
    content: 'Смена постельного белья производится каждые 10 дней. Прием грязного и выдача чистого белья в прачечной 1 этажа по вторникам и четвергам с 15:00 до 17:30. При себе иметь пропуск.',
    category: 'Важное',
    date: '2026-10-22',
    author: 'Комендант Соколова А.В.',
    isPinned: true,
  },
  {
    id: 3,
    title: 'Плановые работы по регулировке отопления',
    content: 'В связи с похолоданием в среду с 10:00 до 12:00 сантехники будут производить стравливание воздуха из радиаторов отопления в комнатах 3 и 4 этажей. Обеспечьте доступ в комнаты.',
    category: 'Ремонт',
    date: '2026-10-20',
    author: 'Главный инженер общежития',
    isPinned: false,
  },
  {
    id: 4,
    title: 'Собрание студенческого совета общежития',
    content: 'В читальном зале 2 этажа (Корпус А) в четверг в 19:00 состоится открытое собрание старост этажей. На повестке: организация турнира по настольному теннису и контроль тихого часа.',
    category: 'Событие',
    date: '2026-10-18',
    author: 'Студсовет общежития',
    isPinned: false,
  },
];

// =========================================================================
// ДЕТЕРМИНИРОВАННЫЙ ГЕНЕРАТОР НОМЕРНОГО ФОНДА (~248 МЕСТ НА 4 ЭТАЖАХ А и Б)
// =========================================================================

const FACULTIES = [
  'Программная инженерия',
  'Информационная безопасность',
  'Прикладная информатика',
  'Информационные системы и технологии',
  'Радиоэлектроника',
  'Экономика и менеджмент',
];

const MALE_SURNAMES = [
  'Рахимов', 'Назаров', 'Мирзоев', 'Холов', 'Сафаров', 'Шарипов', 'Каримов', 'Азимов',
  'Усмонов', 'Бобоев', 'Турсунов', 'Махмудов', 'Юсупов', 'Исмоилов', 'Нозимов', 'Давлатов',
  'Соловьев', 'Морозов', 'Ковалев', 'Волков', 'Смирнов', 'Петров', 'Кузнецов', 'Попов',
  'Федоров', 'Новиков', 'Орлов', 'Семенов', 'Егоров', 'Николаев', 'Степанов', 'Макаров',
  'Захаров', 'Зайцев', 'Борисов', 'Яковлев', 'Григорьев', 'Романов', 'Фролов', 'Михайлов'
];

const MALE_FIRST_NAMES = [
  'Фирдавс', 'Сомон', 'Бехруз', 'Фарход', 'Далер', 'Амир', 'Тимур', 'Шерзод',
  'Мухаммад', 'Ибрагим', 'Рустам', 'Джамшед', 'Саид', 'Сухроб', 'Бахтиёр', 'Хусрав',
  'Арсений', 'Никита', 'Кирилл', 'Дмитрий', 'Егор', 'Максим', 'Артём', 'Иван',
  'Даниил', 'Роман', 'Алексей', 'Андрей', 'Илья', 'Матвей', 'Владислав', 'Сергей'
];

const MALE_PATRONYMICS = [
  'Шавкатович', 'Давронович', 'Бахромович', 'Рустамович', 'Акмалович', 'Зафарович', 'Исломович', 'Фаррухович',
  'Андреевич', 'Владимирович', 'Сергеевич', 'Александрович', 'Дмитриевич', 'Игоревич', 'Павлович', 'Николаевич'
];

const FEMALE_SURNAMES = [
  'Саидова', 'Юсупова', 'Шарипова', 'Рахмонова', 'Назирова', 'Мирзоева', 'Холова', 'Каримова',
  'Усмонова', 'Сафарова', 'Махмудова', 'Азизова', 'Давлатова', 'Турсунова', 'Исмоилова', 'Бобоева',
  'Волкова', 'Ермакова', 'Белова', 'Соколова', 'Кузнецова', 'Попова', 'Морозова', 'Новикова',
  'Павлова', 'Дмитриева', 'Орлова', 'Зайцева', 'Андреева', 'Романова', 'Никитина', 'Козлова'
];

const FEMALE_FIRST_NAMES = [
  'Мадина', 'Нигора', 'Зарина', 'Ситора', 'Малика', 'Дилноза', 'Тахмина', 'Парвина',
  'Фарзона', 'Шахло', 'Гулноза', 'Манижа', 'Сабрина', 'Амина', 'Лайло', 'Нодира',
  'Дарья', 'Виктория', 'Алина', 'София', 'Анастасия', 'Елена', 'Ольга', 'Мария',
  'Екатерина', 'Анна', 'Полина', 'Ксения', 'Валерия', 'Татьяна', 'Арина', 'Юлия'
];

const FEMALE_PATRONYMICS = [
  'Акмаловна', 'Зафаровна', 'Исломовна', 'Бахтиёровна', 'Рустамовна', 'Шавкатовна', 'Давроновна', 'Фарходовна',
  'Алексеевна', 'Игоревна', 'Олеговна', 'Романовна', 'Викторовна', 'Александровна', 'Сергеевна', 'Дмитриевна'
];

// Детерминированный псевдослучайный генератор (LCG)
function createRng(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function buildInitialData(): {
  rooms: Room[];
  students: Student[];
  requests: ServiceRequest[];
  payments: Payment[];
  duties: DutySchedule[];
  logs: AuditLog[];
} {
  const rand = createRng(20261204);
  const rooms: Room[] = [];
  let nextRoomId = 1;
  let nextServiceRoomId = 500;

  // Конфигурация 10 жилых комнат на каждом этаже (суммарно 31 койко-место на этаж => 248 мест в 80 комнатах)
  // x01-x05 (северное крыло), x06-x10 (южное крыло)
  const floorTemplates: Array<{
    suffix: string;
    capacity: number;
    type: Room['type'];
    gender: 'мужской' | 'женский';
    hasBalcony?: boolean;
    notes?: string;
  }> = [
    { suffix: '01', capacity: 3, type: 'Стандарт', gender: 'мужской', notes: 'Окна в парк' },
    { suffix: '02', capacity: 3, type: 'Стандарт', gender: 'женский' },
    { suffix: '03', capacity: 2, type: 'Комфорт', gender: 'мужской', hasBalcony: true },
    { suffix: '04', capacity: 2, type: 'Комфорт', gender: 'мужской', hasBalcony: true },
    { suffix: '05', capacity: 4, type: 'Блочный', gender: 'мужской', notes: 'Блочный санузел' },
    { suffix: '06', capacity: 4, type: 'Блочный', gender: 'женский', notes: 'Блочный санузел' },
    { suffix: '07', capacity: 3, type: 'Стандарт', gender: 'мужской' },
    { suffix: '08', capacity: 3, type: 'Стандарт', gender: 'женский' },
    { suffix: '09', capacity: 3, type: 'Стандарт', gender: 'мужской' },
    { suffix: '10', capacity: 4, type: 'Блочный', gender: 'женский', notes: 'Угловая светлая' },
  ];

  const blocks = ['Корпус А', 'Корпус Б'];
  const floors = [1, 2, 3, 4];

  for (const block of blocks) {
    const suffixChar = block === 'Корпус А' ? 'А' : 'Б';
    for (const floor of floors) {
      // 10 жилых комнат
      for (const tpl of floorTemplates) {
        const roomNumber = `${floor}${tpl.suffix}${suffixChar}`;
        let gender = tpl.gender;
        let capacity = tpl.capacity;
        let type = tpl.type;
        let notes = tpl.notes;

        // Сохраняем точные параметры ключевых комнат для демо-аккаунтов
        if (roomNumber === '302А') {
          gender = 'женский';
          capacity = 3;
          type = 'Стандарт';
          notes = 'Комната Софии Дмитриевой';
        }
        if (roomNumber === '204Б') {
          gender = 'мужской';
          capacity = 2;
          type = 'Комфорт';
          notes = 'Комната Алишера Каримова';
        }

        rooms.push({
          id: nextRoomId++,
          roomNumber,
          block,
          floor,
          capacity,
          freeSpaces: capacity, // будет пересчитано после заселения
          genderPreference: gender,
          type,
          hasBalcony: tpl.hasBalcony,
          notes,
        });
      }

      // 4 полноценные служебные комнаты на каждом этаже каждого корпуса
      rooms.push(
        {
          id: nextServiceRoomId++,
          roomNumber: `Кухня ${floor}Э (${suffixChar})`,
          block,
          floor,
          capacity: 0,
          freeSpaces: 0,
          genderPreference: 'любой',
          type: 'Блочный',
          isServiceRoom: true,
          serviceType: 'kitchen',
          operatingHours: '06:00 – 23:30',
          equipment: [
            '2 четырёхконфорочные электроплиты',
            'Микроволновая печь',
            '2 мойки с горячей водой',
            'Разделочные столы',
          ],
          statusNotes: 'Открыта для жильцов этажа',
        },
        {
          id: nextServiceRoomId++,
          roomNumber: `Лифтовой холл ${floor}Э (${suffixChar})`,
          block,
          floor,
          capacity: 0,
          freeSpaces: 0,
          genderPreference: 'любой',
          type: 'Блочный',
          isServiceRoom: true,
          serviceType: 'elevator',
          operatingHours: 'Круглосуточно',
          equipment: [
            '2 скоростных пассажирских лифта (г/п 630 кг)',
            'Пожарная лестничная клетка и гидрант',
            'План эвакуации этажа',
          ],
          statusNotes: 'Лифты исправны',
        },
        {
          id: nextServiceRoomId++,
          roomNumber: `Прачечная ${floor}Э (${suffixChar})`,
          block,
          floor,
          capacity: 0,
          freeSpaces: 0,
          genderPreference: 'любой',
          type: 'Комфорт',
          isServiceRoom: true,
          serviceType: 'laundry',
          operatingHours: '08:00 – 22:00',
          equipment: [
            '3 автоматические стиральные машины (7 кг)',
            'Сушильный барабан',
            'Гладильная доска и утюг',
          ],
          statusNotes: 'Запись через дежурного',
        },
        {
          id: nextServiceRoomId++,
          roomNumber: `Читальный зал ${floor}Э (${suffixChar})`,
          block,
          floor,
          capacity: 0,
          freeSpaces: 0,
          genderPreference: 'любой',
          type: 'Комфорт',
          isServiceRoom: true,
          serviceType: 'study',
          operatingHours: '07:00 – 24:00',
          equipment: [
            '12 индивидуальных рабочих мест',
            'Бесплатный Wi-Fi (EDUROAM)',
            'Розетки 220V и USB-порты',
            'Маркерная доска',
          ],
          statusNotes: 'Зона тишины и самоподготовки',
        }
      );
    }
  }

  const residentialRooms = rooms.filter(r => !r.isServiceRoom);
  const findRoomByNumber = (num: string) => residentialRooms.find(r => r.roomNumber === num)!;

  const room204B = findRoomByNumber('204Б');
  const room201A = findRoomByNumber('201А');
  const room302A = findRoomByNumber('302А');

  // Фиксированные ключевые студенты для входа под ролями
  const students: Student[] = [
    {
      id: 101,
      fullName: 'Каримов Алишер Рустамович',
      faculty: 'Программная инженерия',
      course: 3,
      passportData: '4518 789123',
      contacts: '+992 (918) 43-21-00',
      status: 'Проживает',
      settlementDate: '2024-09-01',
      roomId: room204B.id,
      gender: 'мужской',
    },
    {
      id: 102,
      fullName: 'Васильев Максим Игоревич',
      faculty: 'Программная инженерия',
      course: 3,
      passportData: '4519 456789',
      contacts: '+992 (92) 555-43-21',
      status: 'Проживает',
      settlementDate: '2024-09-01',
      roomId: room204B.id,
      gender: 'мужской',
    },
    {
      id: 103,
      fullName: 'Алексеев Роман Денисович',
      faculty: 'Радиоэлектроника',
      course: 3,
      passportData: '4518 123456',
      contacts: '+992 (903) 222-33-44',
      status: 'Проживает',
      settlementDate: '2024-09-01',
      roomId: room201A.id,
      gender: 'мужской',
    },
    {
      id: 104,
      fullName: 'Лебедев Артем Павлович',
      faculty: 'Радиоэлектроника',
      course: 3,
      passportData: '4518 654321',
      contacts: '+992 (915) 333-44-55',
      status: 'Проживает',
      settlementDate: '2024-09-01',
      roomId: room201A.id,
      gender: 'мужской',
    },
    {
      id: 105,
      fullName: 'Козлов Иван Михайлович',
      faculty: 'Радиоэлектроника',
      course: 3,
      passportData: '4518 778899',
      contacts: '+992 (925) 444-55-66',
      status: 'Проживает',
      settlementDate: '2024-09-01',
      roomId: room201A.id,
      gender: 'мужской',
    },
    {
      id: 106,
      fullName: 'Дмитриева София Романовна',
      faculty: 'Информационные системы и технологии',
      course: 2,
      passportData: '4521 334455',
      contacts: '+992 (92) 555-99-88',
      status: 'Проживает',
      settlementDate: '2025-09-01',
      roomId: room302A.id,
      gender: 'женский',
    },
    {
      id: 107,
      fullName: 'Павлова Анастасия Викторовна',
      faculty: 'Информационные системы и технологии',
      course: 2,
      passportData: '4521 776655',
      contacts: '+992 (999) 321-45-67',
      status: 'Проживает',
      settlementDate: '2025-09-01',
      roomId: room302A.id,
      gender: 'женский',
    },
  ];

  // Отслеживаем текущую занятость каждой комнаты
  const roomOccupancy = new Map<number, number>();
  for (const r of residentialRooms) roomOccupancy.set(r.id, 0);
  for (const s of students) {
    if (s.roomId && s.status === 'Проживает') {
      roomOccupancy.set(s.roomId, (roomOccupancy.get(s.roomId) || 0) + 1);
    }
  }

  let nextStudentId = 108;
  const phoneOperators = ['92', '918', '900', '93', '98', '55', '88', '77'];
  const usedNames = new Set(students.map(s => s.fullName));

  const generateName = (gender: 'мужской' | 'женский'): string => {
    for (let attempt = 0; attempt < 50; attempt++) {
      if (gender === 'мужской') {
        const s = MALE_SURNAMES[Math.floor(rand() * MALE_SURNAMES.length)];
        const f = MALE_FIRST_NAMES[Math.floor(rand() * MALE_FIRST_NAMES.length)];
        const p = MALE_PATRONYMICS[Math.floor(rand() * MALE_PATRONYMICS.length)];
        const full = `${s} ${f} ${p}`;
        if (!usedNames.has(full)) {
          usedNames.add(full);
          return full;
        }
      } else {
        const s = FEMALE_SURNAMES[Math.floor(rand() * FEMALE_SURNAMES.length)];
        const f = FEMALE_FIRST_NAMES[Math.floor(rand() * FEMALE_FIRST_NAMES.length)];
        const p = FEMALE_PATRONYMICS[Math.floor(rand() * FEMALE_PATRONYMICS.length)];
        const full = `${s} ${f} ${p}`;
        if (!usedNames.has(full)) {
          usedNames.add(full);
          return full;
        }
      }
    }
    const fallback = `${gender === 'мужской' ? 'Каримов' : 'Саидова'} ${gender === 'мужской' ? 'Далер' : 'Мадина'} №${nextStudentId}`;
    return fallback;
  };

  const generatePhone = () => {
    const op = phoneOperators[Math.floor(rand() * phoneOperators.length)];
    const p1 = String(100 + Math.floor(rand() * 900));
    const p2 = String(10 + Math.floor(rand() * 90));
    const p3 = String(10 + Math.floor(rand() * 90));
    return `+992 (${op}) ${p1}-${p2}-${p3}`;
  };

  const generatePassport = (course: number) => {
    const series = 4517 + (4 - course);
    const num = String(100000 + Math.floor(rand() * 899999));
    return `${series} ${num}`;
  };

  // Заселяем все 80 комнат реалистично (~78% заполненности, ~193 проживающих студента, ~55 свободных мест)
  for (const room of residentialRooms) {
    const currentCount = roomOccupancy.get(room.id) || 0;
    // Для комнаты 302А оставляем 1 свободное место (как было задумано)
    if (room.id === room302A.id) continue;

    // Целевая заполненность комнаты: иногда полностью занята, иногда 1-2 свободных места, пару комнат полностью свободны
    let targetCount = room.capacity;
    const roll = rand();
    if (room.roomNumber.endsWith('09А') || room.roomNumber.endsWith('10Б')) {
      // Оставим немного полностью свободных или малозаселенных комнат для резерва
      targetCount = roll < 0.35 ? 0 : Math.max(1, room.capacity - 2);
    } else if (roll < 0.52) {
      targetCount = room.capacity; // 100% заполнена
    } else if (roll < 0.85) {
      targetCount = Math.max(1, room.capacity - 1); // 1 свободное место
    } else {
      targetCount = Math.max(0, room.capacity - 2); // 2 свободных или пустая
    }

    const toAdd = Math.max(0, targetCount - currentCount);
    const gender: 'мужской' | 'женский' =
      room.genderPreference === 'любой'
        ? rand() < 0.5
          ? 'мужской'
          : 'женский'
        : room.genderPreference;

    for (let i = 0; i < toAdd; i++) {
      const course = 1 + Math.floor(rand() * 4);
      const settleYear = 2027 - course;
      const settleDay = String(1 + Math.floor(rand() * 14)).padStart(2, '0');
      students.push({
        id: nextStudentId++,
        fullName: generateName(gender),
        faculty: FACULTIES[Math.floor(rand() * FACULTIES.length)],
        course,
        passportData: generatePassport(course),
        contacts: generatePhone(),
        status: 'Проживает',
        settlementDate: `${Math.min(2026, settleYear)}-09-${settleDay}`,
        roomId: room.id,
        gender,
      });
      roomOccupancy.set(room.id, (roomOccupancy.get(room.id) || 0) + 1);
    }
  }

  // Добьем до ~193 проживающих если нужно, заселяя в комнаты со свободными местами
  while (students.length < 193) {
    const availableRooms = residentialRooms.filter(
      r => (roomOccupancy.get(r.id) || 0) < r.capacity && r.id !== room302A.id
    );
    if (availableRooms.length === 0) break;
    const room = availableRooms[Math.floor(rand() * availableRooms.length)];
    const gender: 'мужской' | 'женский' =
      room.genderPreference === 'любой' ? 'мужской' : room.genderPreference;
    const course = 1 + Math.floor(rand() * 4);
    students.push({
      id: nextStudentId++,
      fullName: generateName(gender),
      faculty: FACULTIES[Math.floor(rand() * FACULTIES.length)],
      course,
      passportData: generatePassport(course),
      contacts: generatePhone(),
      status: 'Проживает',
      settlementDate: `${Math.min(2026, 2027 - course)}-09-03`,
      roomId: room.id,
      gender,
    });
    roomOccupancy.set(room.id, (roomOccupancy.get(room.id) || 0) + 1);
  }

  // Добавляем 15 студентов в очередь «Ожидает заселения» (до 208)
  for (let i = 0; i < 15; i++) {
    const gender: 'мужской' | 'женский' = i % 2 === 0 ? 'мужской' : 'женский';
    const course = i < 9 ? 1 : 2;
    students.push({
      id: nextStudentId++,
      fullName: generateName(gender),
      faculty: FACULTIES[Math.floor(rand() * FACULTIES.length)],
      course,
      passportData: generatePassport(course),
      contacts: generatePhone(),
      status: 'Ожидает заселения',
      roomId: null,
      settlementDate: null,
      gender,
    });
  }

  // Добавляем 7 выселенных студентов (итого ровно 215 студентов!)
  for (let i = 0; i < 7; i++) {
    const gender: 'мужской' | 'женский' = i % 2 === 0 ? 'мужской' : 'женский';
    const course = 4;
    students.push({
      id: nextStudentId++,
      fullName: generateName(gender),
      faculty: FACULTIES[Math.floor(rand() * FACULTIES.length)],
      course,
      passportData: generatePassport(course),
      contacts: generatePhone(),
      status: 'Выселен',
      roomId: null,
      settlementDate: '2023-09-01',
      gender,
    });
  }

  // Точный пересчет freeSpaces на основе фактически заселенных студентов
  for (const room of rooms) {
    if (room.isServiceRoom) {
      room.freeSpaces = 0;
    } else {
      room.freeSpaces = Math.max(0, room.capacity - (roomOccupancy.get(room.id) || 0));
    }
  }

  // =========================================================================
  // ГЕНЕРАЦИЯ ПЛАТЕЖЕЙ И КВИТАНЦИЙ (Сентябрь и Октябрь 2026, тариф 3 500 ₽)
  // =========================================================================
  const payments: Payment[] = [
    {
      id: 1,
      receiptNumber: 'КВ-2026-1042',
      studentId: 101,
      studentName: 'Каримов Алишер Рустамович',
      roomNumber: '204Б',
      amount: 3500,
      period: 'Октябрь 2026',
      date: '2026-10-05',
      status: 'Оплачено',
      paymentMethod: 'Онлайн',
    },
    {
      id: 2,
      receiptNumber: 'КВ-2026-0941',
      studentId: 101,
      studentName: 'Каримов Алишер Рустамович',
      roomNumber: '204Б',
      amount: 3500,
      period: 'Сентябрь 2026',
      date: '2026-09-04',
      status: 'Оплачено',
      paymentMethod: 'Онлайн',
    },
    {
      id: 3,
      receiptNumber: 'КВ-2026-1043',
      studentId: 106,
      studentName: 'Дмитриева София Романовна',
      roomNumber: '302А',
      amount: 3500,
      period: 'Октябрь 2026',
      date: '2026-10-10',
      status: 'Оплачено',
      paymentMethod: 'Банковский перевод',
    },
  ];

  let nextPaymentId = 4;
  let receiptSeq = 1100;
  const paymentMethods: Payment['paymentMethod'][] = ['Онлайн', 'Банковский перевод', 'Касса вуза'];

  for (const s of students) {
    if (s.status !== 'Проживает' || !s.roomId) continue;
    const room = residentialRooms.find(r => r.id === s.roomId);
    const roomNum = room ? room.roomNumber : '—';

    // Пропускаем уже добавленные вручную
    if (s.id !== 101) {
      // Сентябрь 2026 (почти у всех оплачен, у небольшого % задолженность)
      const sepRoll = rand();
      const sepStatus: PaymentStatus = sepRoll < 0.94 ? 'Оплачено' : 'Задолженность';
      payments.push({
        id: nextPaymentId++,
        receiptNumber: `КВ-2026-0${receiptSeq++}`,
        studentId: s.id,
        studentName: s.fullName,
        roomNumber: roomNum,
        amount: 3500,
        period: 'Сентябрь 2026',
        date: `2026-09-${String(2 + Math.floor(rand() * 18)).padStart(2, '0')}`,
        status: sepStatus,
        paymentMethod: sepStatus === 'Оплачено' ? paymentMethods[Math.floor(rand() * paymentMethods.length)] : undefined,
      });
    }

    if (s.id !== 101 && s.id !== 106) {
      // Октябрь 2026 (около 78% оплачено, 14% ожидает оплаты, 8% задолженность)
      const octRoll = rand();
      const octStatus: PaymentStatus =
        octRoll < 0.78 ? 'Оплачено' : octRoll < 0.92 ? 'Ожидает оплаты' : 'Задолженность';
      payments.push({
        id: nextPaymentId++,
        receiptNumber: `КВ-2026-${receiptSeq++}`,
        studentId: s.id,
        studentName: s.fullName,
        roomNumber: roomNum,
        amount: 3500,
        period: 'Октябрь 2026',
        date: `2026-10-${String(1 + Math.floor(rand() * 24)).padStart(2, '0')}`,
        status: octStatus,
        paymentMethod: octStatus === 'Оплачено' ? paymentMethods[Math.floor(rand() * paymentMethods.length)] : undefined,
      });
    }
  }

  // =========================================================================
  // ГЕНЕРАЦИЯ СЕРВИСНЫХ ЗАЯВОК (28 заявок по этажам и категориям)
  // =========================================================================
  const requests: ServiceRequest[] = [
    {
      id: 1,
      requestType: 'Сантехника',
      description: 'Капает кран в умывальнике, требуется замена прокладки смесителя.',
      status: 'В работе',
      priority: 'Обычный',
      assignedUser: 'Сергеев А.П. (Сантехник)',
      studentId: 101,
      studentName: 'Каримов Алишер Рустамович',
      roomNumber: '204Б',
      createdAt: '2026-10-18 10:30',
    },
    {
      id: 2,
      requestType: 'Электрика',
      description: 'Не работает двойная розетка у письменного стола и мигает потолочный светильник.',
      status: 'Новая',
      priority: 'Срочный',
      assignedUser: 'Не назначен',
      studentId: 106,
      studentName: 'Дмитриева София Романовна',
      roomNumber: '302А',
      createdAt: '2026-10-21 16:45',
    },
    {
      id: 3,
      requestType: 'Мебель',
      description: 'Расшаталась спинка учебного стула, сорваны болты.',
      status: 'Выполнена',
      priority: 'Обычный',
      assignedUser: 'Кузнецов В.М. (Плотник)',
      studentId: 101,
      studentName: 'Каримов Алишер Рустамович',
      roomNumber: '204Б',
      createdAt: '2026-10-15 09:15',
      completedAt: '2026-10-16 14:20',
      resolutionNote: 'Стул заменен на исправный со склада.',
    },
  ];

  const reqTemplates: Array<{ type: RequestType; desc: string; staff: string; priority: RequestPriority }> = [
    { type: 'Сантехника', desc: 'Слабый напор горячей воды в душевой кабине блока.', staff: 'Сергеев А.П. (Сантехник)', priority: 'Обычный' },
    { type: 'Сантехника', desc: 'Засорился сифон под раковиной, вода плохо уходит.', staff: 'Сергеев А.П. (Сантехник)', priority: 'Срочный' },
    { type: 'Электрика', desc: 'Перегорела светодиодная лампа над входом, требуется замена.', staff: 'Иванов И.И. (Электрик)', priority: 'Обычный' },
    { type: 'Электрика', desc: 'Искрит выключатель света при нажатии.', staff: 'Иванов И.И. (Электрик)', priority: 'Аварийный' },
    { type: 'Мебель', desc: 'Сломалась петля дверцы платяного шкафа.', staff: 'Кузнецов В.М. (Плотник)', priority: 'Обычный' },
    { type: 'Мебель', desc: 'Требуется подтянуть крепления двухъярусной кровати.', staff: 'Кузнецов В.М. (Плотник)', priority: 'Срочный' },
    { type: 'Интернет / Сеть', desc: 'Не работает настенный порт RJ-45 для проводного интернета.', staff: 'Сидоров Е.К. (Сисадмин)', priority: 'Обычный' },
    { type: 'Интернет / Сеть', desc: 'Низкий уровень сигнала Wi-Fi в конце коридора 4 этажа.', staff: 'Сидоров Е.К. (Сисадмин)', priority: 'Обычный' },
    { type: 'Бытовые вопросы', desc: 'Неплотно закрывается створка пластикового окна, дует.', staff: 'Кузнецов В.М. (Плотник)', priority: 'Срочный' },
    { type: 'Бытовые вопросы', desc: 'Требуется дополнительный ключ-карта от блока.', staff: 'Комендант Соколова А.В.', priority: 'Обычный' },
  ];

  const settledStudentsList = students.filter(s => s.status === 'Проживает' && s.roomId && s.id > 107);
  const reqStatuses: RequestStatus[] = ['Новая', 'В работе', 'Выполнена', 'Выполнена', 'Отклонена'];

  for (let i = 0; i < 25; i++) {
    const tpl = reqTemplates[i % reqTemplates.length];
    const st = settledStudentsList[(i * 7) % settledStudentsList.length];
    const r = residentialRooms.find(rm => rm.id === st.roomId);
    const status = reqStatuses[i % reqStatuses.length];
    const day = String(5 + (i % 21)).padStart(2, '0');

    requests.push({
      id: 4 + i,
      requestType: tpl.type,
      description: tpl.desc,
      status,
      priority: tpl.priority,
      assignedUser: status === 'Новая' ? 'Не назначен' : tpl.staff,
      studentId: st.id,
      studentName: st.fullName,
      roomNumber: r ? r.roomNumber : '—',
      createdAt: `2026-10-${day} ${String(9 + (i % 9)).padStart(2, '0')}:${String((i * 15) % 60).padStart(2, '0')}`,
      completedAt: status === 'Выполнена' ? `2026-10-${String(Math.min(26, Number(day) + 1)).padStart(2, '0')} 15:00` : undefined,
      resolutionNote: status === 'Выполнена' ? 'Работы выполнены в полном объеме, замечаний от жильцов нет.' : undefined,
    });
  }

  // =========================================================================
  // ГРАФИК ДЕЖУРСТВ ПО ВСЕМ 4 ЭТАЖАМ ОБОИХ КОРПУСОВ (24 смены)
  // =========================================================================
  const duties: DutySchedule[] = [];
  const daysOfWeek = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  const dutyAreas: DutySchedule['area'][] = ['Кухня этажа', 'Коридор и холл', 'Читальный зал'];
  let dutyId = 1;

  for (const block of blocks) {
    for (const floor of floors) {
      const floorRooms = residentialRooms.filter(r => r.block === block && r.floor === floor && (roomOccupancy.get(r.id) || 0) > 0);
      for (let shiftIdx = 0; shiftIdx < 3; shiftIdx++) {
        const chosenRoom = floorRooms[shiftIdx % Math.max(1, floorRooms.length)] || residentialRooms[0];
        const occupants = students
          .filter(s => s.roomId === chosenRoom.id && s.status === 'Проживает')
          .slice(0, 2)
          .map(s => {
            const parts = s.fullName.split(' ');
            return `${parts[0]} ${parts[1] || ''}`.trim();
          });

        const dayIdx = (floor + shiftIdx) % daysOfWeek.length;
        duties.push({
          id: dutyId++,
          date: `2026-10-${26 + dayIdx}`,
          dayOfWeek: daysOfWeek[dayIdx],
          roomNumber: chosenRoom.roomNumber,
          block,
          floor,
          area: dutyAreas[shiftIdx % dutyAreas.length],
          responsibleStudents: occupants.length > 0 ? occupants : ['Дежурная группа этажа'],
          isCompleted: shiftIdx === 0 || (floor <= 2 && shiftIdx === 1),
        });
      }
    }
  }

  // =========================================================================
  // ЖУРНАЛ СИСТЕМНОГО АУДИТА (18 записей)
  // =========================================================================
  const logs: AuditLog[] = [
    { id: 1, timestamp: '2026-10-26 09:10:00', username: 'admin', role: 'Администратор', action: 'Вход в панель управления общежитием института', category: 'system' },
    { id: 2, timestamp: '2026-10-25 14:30:15', username: 'komendant', role: 'Комендант', action: 'Опубликовано объявление: Санитарный день и генеральная уборка кухонь', category: 'system' },
    { id: 3, timestamp: '2026-10-25 11:20:40', username: 'komendant', role: 'Комендант', action: 'Сформировано массовое начисление оплаты за Октябрь 2026 (3 500 ₽/мес)', category: 'payments' },
    { id: 4, timestamp: '2026-10-24 17:05:12', username: 'komendant', role: 'Комендант', action: 'Принято дежурство по кухне 2 этажа (Корпус А, комн. 201А)', category: 'rooms' },
    { id: 5, timestamp: '2026-10-23 15:40:00', username: 'admin', role: 'Администратор', action: 'Обновлен номерной фонд: активированы все 80 жилых и 32 служебные комнаты (248 мест)', category: 'rooms' },
    { id: 6, timestamp: '2026-10-22 10:15:33', username: 'komendant', role: 'Комендант', action: 'Подтверждена оплата квитанции КВ-2026-1043 (Дмитриева С.Р., 3 500 ₽)', category: 'payments' },
    { id: 7, timestamp: '2026-10-21 16:45:00', username: 'sofia', role: 'Студент', action: 'Создана срочная заявка #2 на ремонт: Электрика (комната 302А)', category: 'requests' },
    { id: 8, timestamp: '2026-10-20 13:12:08', username: 'komendant', role: 'Комендант', action: 'Заселены первокурсники на 1 и 4 этажи Корпуса Б по ордерам деканата', category: 'students' },
    { id: 9, timestamp: '2026-10-18 10:30:00', username: 'alisher', role: 'Студент', action: 'Создана заявка #1 на ремонт: Сантехника (комната 204Б)', category: 'requests' },
    { id: 10, timestamp: '2026-10-16 14:20:00', username: 'komendant', role: 'Комендант', action: 'Заявка #3 (Мебель, комн. 204Б) переведена в статус «Выполнена»', category: 'requests' },
    { id: 11, timestamp: '2026-10-12 09:45:19', username: 'admin', role: 'Администратор', action: 'Выполнено резервное копирование базы данных общежития (JSON Snapshot)', category: 'system' },
    { id: 12, timestamp: '2026-10-05 12:18:55', username: 'alisher', role: 'Студент', action: 'Оплачена квитанция КВ-2026-1042 за проживание в Октябре 2026 (3 500 ₽)', category: 'payments' },
  ];

  return { rooms, students, requests, payments, duties, logs };
}

const GENERATED = buildInitialData();

export const INITIAL_ROOMS: Room[] = GENERATED.rooms;
export const INITIAL_STUDENTS: Student[] = GENERATED.students;
export const INITIAL_REQUESTS: ServiceRequest[] = GENERATED.requests;
export const INITIAL_PAYMENTS: Payment[] = GENERATED.payments;
export const INITIAL_DUTY_SCHEDULE: DutySchedule[] = GENERATED.duties;
export const INITIAL_LOGS: AuditLog[] = GENERATED.logs;
