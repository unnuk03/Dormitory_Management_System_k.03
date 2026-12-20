/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Student,
  Room,
  DormitoryBlock,
  ServiceRequest,
  Payment,
  AuditLog,
  User,
  Announcement,
  DutySchedule,
  RequestType,
  RequestPriority,
  RequestStatus,
  PaymentStatus,
} from '../types/dormitory';

export const INITIAL_BLOCKS: DormitoryBlock[] = [
  {
    id: 1,
    code: 'A',
    name: 'Корпус А',
    roomSuffix: 'А',
    floorsCount: 5, // 1-й этаж — служебный, этажи 2–5 — жилые
    livingRoomsPerFloor: 10,
    hasElevator: true,
    isActive: true,
    description: 'Главный корпус: 1 этаж служебный (без жилых комнат), этажи 2–5 жилые',
  },
  {
    id: 2,
    code: 'B',
    name: 'Корпус Б',
    roomSuffix: 'Б',
    floorsCount: 4, // 1-й этаж — служебный, этажи 2–4 — жилые
    livingRoomsPerFloor: 10,
    hasElevator: true,
    isActive: true,
    description: 'Второй корпус: 1 этаж служебный (без жилых комнат), этажи 2–4 жилые',
  },
];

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
    office: 'Кабинет коменданта (1 этаж, рядом с главным входом)',
    officeHours: 'Пн–Сб: 09:00 – 18:00 (Обед: 13:00 – 14:00)',
    statusNotice: 'На рабочем месте (приём у главного входа)',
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
    title: 'Санитарный день и генеральная уборка общей кухни',
    content: 'Внимание всем жильцам! В эту пятницу с 14:00 до 18:00 проводится санитарная обработка общих кухонь и санузлов на 1-м служебном этаже обоих корпусов. Просьба убрать личную посуду из шкафов и освободить рабочие столы.',
    category: 'Санитарный день',
    date: '2026-10-25',
    author: 'Комендант Соколова А.В.',
    isPinned: true,
  },
  {
    id: 2,
    title: 'График работы прачечной и смены белья (1 этаж)',
    content: 'Приём грязного и выдача чистого постельного белья в прачечной 1-го этажа производится по вторникам и четвергам с 15:00 до 17:30. Обратиться к дежурному коменданту можно в кабинете у главного входа.',
    category: 'Важное',
    date: '2026-10-22',
    author: 'Комендант Соколова А.В.',
    isPinned: true,
  },
  {
    id: 3,
    title: 'Плановые работы по регулировке отопления',
    content: 'В связи с похолоданием в среду с 10:00 до 12:00 сантехники будут производить проверку радиаторов отопления на жилых этажах (со 2-го по 5-й). Обеспечьте доступ в комнаты.',
    category: 'Ремонт',
    date: '2026-10-20',
    author: 'Главный инженер общежития',
    isPinned: false,
  },
  {
    id: 4,
    title: 'Собрание студенческого совета общежития',
    content: 'В читальном зале на 1-м этаже (Корпус А) в четверг в 19:00 состоится открытое собрание старост жилых этажей. На повестке: график дежурств и соблюдение тишины.',
    category: 'Событие',
    date: '2026-10-18',
    author: 'Студсовет общежития',
    isPinned: false,
  },
];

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

const FLOOR_TEMPLATES: Array<{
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

export function createFirstFloorServiceRoomsForBlock(
  block: DormitoryBlock,
  startId: number
): Room[] {
  const s = block.roomSuffix;
  return [
    {
      id: startId,
      roomNumber: `Читальный зал 1Э (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Комфорт',
      isServiceRoom: true,
      serviceType: 'study',
      operatingHours: '07:00 – 24:00',
      equipment: [
        '16 индивидуальных рабочих мест',
        'Бесплатный Wi-Fi (EDUROAM)',
        'Розетки 220V и USB-порты',
        'Маркерная доска',
      ],
      statusNotes: 'Зона тишины и самоподготовки (1 этаж)',
    },
    {
      id: startId + 1,
      roomNumber: `Прачечная 1Э (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Комфорт',
      isServiceRoom: true,
      serviceType: 'laundry',
      operatingHours: '07:00 – 22:00',
      equipment: [
        '4 автоматические стиральные машины (7 кг)',
        '2 сушильных барабана',
        'Гладильная доска и утюг',
      ],
      statusNotes: 'Работает в штатном режиме',
    },
    {
      id: startId + 2,
      roomNumber: `Общая кухня 1Э (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Блочный',
      isServiceRoom: true,
      serviceType: 'kitchen',
      operatingHours: '06:00 – 23:30',
      equipment: [
        '4 индукционные электроплиты',
        '2 духовых шкафа и микроволновые печи',
        '3 мойки с горячей водой',
        'Разделочные столы и вытяжка',
      ],
      statusNotes: 'Центральная кухня корпуса (1 этаж)',
    },
    {
      id: startId + 3,
      roomNumber: `Санузлы 1Э (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Блочный',
      isServiceRoom: true,
      serviceType: 'restroom',
      operatingHours: 'Круглосуточно',
      equipment: [
        '6 сантехнических кабин',
        '4 умывальные раковины',
        'Электросушилки для рук и дозаторы',
      ],
      statusNotes: 'Уборка каждые 4 часа',
    },
    {
      id: startId + 4,
      roomNumber: `Техническое помещение 1Э (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Стандарт',
      isServiceRoom: true,
      serviceType: 'technical',
      operatingHours: 'Доступ персонала',
      equipment: [
        'Главный электрощит и ИТП корпуса',
        'Узел водоснабжения и манометры',
        'Инвентарь дежурной службы эксплуатации',
      ],
      statusNotes: 'Доступ только инженерному персоналу',
    },
    {
      id: startId + 5,
      roomNumber: `Кабинет коменданта (${s})`,
      block: block.name,
      blockId: block.id,
      floor: 1,
      capacity: 0,
      freeSpaces: 0,
      genderPreference: 'любой',
      type: 'Комфорт',
      isServiceRoom: true,
      serviceType: 'commandant_office',
      operatingHours: 'Пн–Сб: 09:00 – 18:00',
      equipment: [
        'Рабочее место коменданта и ПК',
        'Сейф и архив ордеров заселения',
        'Система видеонаблюдения и СКУД входа',
      ],
      statusNotes: 'Расположен рядом с главным входом (дежурный приём)',
      notes: 'Отдельное служебное помещение администрации у главного входа; не входит в зону дежурств студентов',
    },
  ];
}

export function generateLivingRoomsForFloor(
  block: DormitoryBlock,
  floor: number,
  startId: number
): Room[] {
  if (floor < 2) return [];
  const count = Math.max(1, block.livingRoomsPerFloor || 10);
  const generated: Room[] = [];
  for (let idx = 0; idx < count; idx++) {
    const tpl = FLOOR_TEMPLATES[idx % FLOOR_TEMPLATES.length];
    const suffix = String(idx + 1).padStart(2, '0');
    const roomNumber = `${floor}${suffix}${block.roomSuffix}`;

    let gender = tpl.gender;
    let capacity = tpl.capacity;
    let type = tpl.type;
    let notes = tpl.notes;

    if (roomNumber === '302А') {
      gender = 'женский';
      capacity = 3;
      type = 'Стандарт';
      notes = 'Комната Софии Дмитриевой';
    } else if (roomNumber === '204Б') {
      gender = 'мужской';
      capacity = 2;
      type = 'Комфорт';
      notes = 'Комната Алишера Каримова';
    }

    generated.push({
      id: startId + idx,
      roomNumber,
      block: block.name,
      blockId: block.id,
      floor,
      capacity,
      freeSpaces: capacity,
      genderPreference: gender,
      type,
      hasBalcony: tpl.hasBalcony,
      notes,
    });
  }
  return generated;
}

function createRng(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function buildInitialData(): {
  blocks: DormitoryBlock[];
  rooms: Room[];
  students: Student[];
  requests: ServiceRequest[];
  payments: Payment[];
  duties: DutySchedule[];
  logs: AuditLog[];
} {
  const rand = createRng(20261204);
  const blocks: DormitoryBlock[] = INITIAL_BLOCKS.map(b => ({ ...b }));
  const rooms: Room[] = [];
  let nextRoomId = 1;
  let nextServiceRoomId = 500;

  for (const block of blocks) {
    // 1-й этаж: строго служебный (без жилых комнат)
    const serviceRooms = createFirstFloorServiceRoomsForBlock(block, nextServiceRoomId);
    rooms.push(...serviceRooms);
    nextServiceRoomId += serviceRooms.length;

    // Этажи 2..N: жилые комнаты
    for (let floor = 2; floor <= block.floorsCount; floor++) {
      const floorRooms = generateLivingRoomsForFloor(block, floor, nextRoomId);
      rooms.push(...floorRooms);
      nextRoomId += floorRooms.length;
    }
  }

  const residentialRooms = rooms.filter(r => !r.isServiceRoom && r.floor >= 2);
  const findRoomByNumber = (num: string) => residentialRooms.find(r => r.roomNumber === num)!;

  const room204B = findRoomByNumber('204Б');
  const room201A = findRoomByNumber('201А');
  const room302A = findRoomByNumber('302А');

  // Фиксированные ключевые студенты для входа под ролями (все на жилых этажах 2..N)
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
    return `${gender === 'мужской' ? 'Каримов' : 'Саидова'} ${gender === 'мужской' ? 'Далер' : 'Мадина'} №${nextStudentId}`;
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

  // Заселяем жилые комнаты этажей 2..N реалистично (~76% заполненности)
  for (const room of residentialRooms) {
    const currentCount = roomOccupancy.get(room.id) || 0;
    if (room.id === room302A.id) continue;

    let targetCount = room.capacity;
    const roll = rand();
    if (room.roomNumber.endsWith('09А') || room.roomNumber.endsWith('10Б')) {
      targetCount = roll < 0.35 ? 0 : Math.max(1, room.capacity - 2);
    } else if (roll < 0.5) {
      targetCount = room.capacity;
    } else if (roll < 0.84) {
      targetCount = Math.max(1, room.capacity - 1);
    } else {
      targetCount = Math.max(0, room.capacity - 2);
    }

    const toAdd = Math.max(0, targetCount - currentCount);
    const gender: 'мужской' | 'женский' =
      room.genderPreference === 'любой' || room.genderPreference === null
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

  for (const room of rooms) {
    if (room.isServiceRoom) {
      room.freeSpaces = 0;
    } else {
      room.freeSpaces = Math.max(0, room.capacity - (roomOccupancy.get(room.id) || 0));
    }
  }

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

    if (s.id !== 101) {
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
    { type: 'Интернет / Сеть', desc: 'Низкий уровень сигнала Wi-Fi в конце коридора жилого этажа.', staff: 'Сидоров Е.К. (Сисадмин)', priority: 'Обычный' },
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

  // Дежурства: проживающие этажей 2..N могут дежурить как на своём этаже (коридор), так и в служебных зонах 1 этажа.
  // Кабинет коменданта (commandant_office) исключён из списка зон дежурств студентов!
  const duties: DutySchedule[] = [];
  const daysOfWeek = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  let dutyId = 1;

  for (const block of blocks) {
    const kitchenRoom = rooms.find(r => r.block === block.name && r.floor === 1 && r.serviceType === 'kitchen');
    const studyRoom = rooms.find(r => r.block === block.name && r.floor === 1 && r.serviceType === 'study');
    const laundryRoom = rooms.find(r => r.block === block.name && r.floor === 1 && r.serviceType === 'laundry');
    const restroomRoom = rooms.find(r => r.block === block.name && r.floor === 1 && r.serviceType === 'restroom');

    for (let floor = 2; floor <= block.floorsCount; floor++) {
      const floorRooms = residentialRooms.filter(
        r => r.block === block.name && r.floor === floor && (roomOccupancy.get(r.id) || 0) > 0
      );

      const shiftSpecs: Array<{
        area: DutySchedule['area'];
        dutyFloor: number;
        dutyRoomId?: number;
      }> = [
        { area: 'Общая кухня (1 этаж)', dutyFloor: 1, dutyRoomId: kitchenRoom?.id },
        { area: 'Коридор и холл', dutyFloor: floor },
        floor % 2 === 0
          ? { area: 'Читальный зал (1 этаж)', dutyFloor: 1, dutyRoomId: studyRoom?.id }
          : floor === 3
            ? { area: 'Прачечная (1 этаж)', dutyFloor: 1, dutyRoomId: laundryRoom?.id }
            : { area: 'Санузлы (1 этаж)', dutyFloor: 1, dutyRoomId: restroomRoom?.id },
      ];

      for (let shiftIdx = 0; shiftIdx < shiftSpecs.length; shiftIdx++) {
        const chosenRoom = floorRooms[shiftIdx % Math.max(1, floorRooms.length)] || residentialRooms[0];
        const occupants = students
          .filter(s => s.roomId === chosenRoom.id && s.status === 'Проживает')
          .slice(0, 2)
          .map(s => {
            const parts = s.fullName.split(' ');
            return `${parts[0]} ${parts[1] || ''}`.trim();
          });

        const dayIdx = (floor + shiftIdx) % daysOfWeek.length;
        const spec = shiftSpecs[shiftIdx];
        duties.push({
          id: dutyId++,
          date: `2026-10-${26 + dayIdx}`,
          dayOfWeek: daysOfWeek[dayIdx],
          roomNumber: chosenRoom.roomNumber,
          block: block.name,
          floor,
          residentFloor: floor,
          dutyBlock: block.name,
          dutyFloor: spec.dutyFloor,
          dutyRoomId: spec.dutyRoomId,
          dutyTargetKind: spec.dutyRoomId ? 'service_room' : 'architectural_zone',
          area: spec.area,
          responsibleStudents: occupants.length > 0 ? occupants : ['Дежурная группа этажа'],
          isCompleted: shiftIdx === 0 || (floor === 2 && shiftIdx === 1),
        });
      }
    }
  }

  const totalLivingCount = residentialRooms.length;
  const totalServiceCount = rooms.filter(r => r.isServiceRoom).length;

  const logs: AuditLog[] = [
    { id: 1, timestamp: '2026-10-26 09:10:00', username: 'admin', role: 'Администратор', action: 'Вход в панель управления общежитием института', category: 'system' },
    { id: 2, timestamp: '2026-10-25 14:30:15', username: 'komendant', role: 'Комендант', action: 'Опубликовано объявление: Санитарный день и генеральная уборка общей кухни', category: 'system' },
    { id: 3, timestamp: '2026-10-25 11:20:40', username: 'komendant', role: 'Комендант', action: 'Сформировано массовое начисление оплаты за Октябрь 2026 (3 500 TJS/мес)', category: 'payments' },
    { id: 4, timestamp: '2026-10-24 17:05:12', username: 'komendant', role: 'Комендант', action: 'Принято дежурство по общей кухне 1 этажа (Корпус А, жильцы комн. 201А)', category: 'rooms' },
    { id: 5, timestamp: '2026-10-23 15:40:00', username: 'admin', role: 'Администратор', action: `Обновлена планировка: 1-й этаж переведён в служебный (${totalServiceCount} помещений), на этажах 2–N активно ${totalLivingCount} жилых комнат`, category: 'rooms' },
    { id: 6, timestamp: '2026-10-22 10:15:33', username: 'komendant', role: 'Комендант', action: 'Подтверждена оплата квитанции КВ-2026-1043 (Дмитриева С.Р., 3 500 TJS)', category: 'payments' },
    { id: 7, timestamp: '2026-10-21 16:45:00', username: 'sofia', role: 'Студент', action: 'Создана срочная заявка #2 на ремонт: Электрика (комната 302А)', category: 'requests' },
    { id: 8, timestamp: '2026-10-20 13:12:08', username: 'komendant', role: 'Комендант', action: 'Заселены первокурсники на 2 и 4 этажи Корпуса Б по ордерам деканата', category: 'students' },
    { id: 9, timestamp: '2026-10-18 10:30:00', username: 'alisher', role: 'Студент', action: 'Создана заявка #1 на ремонт: Сантехника (комната 204Б)', category: 'requests' },
    { id: 10, timestamp: '2026-10-16 14:20:00', username: 'komendant', role: 'Комендант', action: 'Заявка #3 (Мебель, комн. 204Б) переведена в статус «Выполнена»', category: 'requests' },
    { id: 11, timestamp: '2026-10-12 09:45:19', username: 'admin', role: 'Администратор', action: 'Выполнено резервное копирование базы данных общежития (JSON Snapshot)', category: 'system' },
    { id: 12, timestamp: '2026-10-05 12:18:55', username: 'alisher', role: 'Студент', action: 'Оплачена квитанция КВ-2026-1042 за проживание в Октябре 2026 (3 500 TJS)', category: 'payments' },
  ];

  return { blocks, rooms, students, requests, payments, duties, logs };
}

const GENERATED = buildInitialData();

export const INITIAL_ROOMS: Room[] = GENERATED.rooms;
export const INITIAL_STUDENTS: Student[] = GENERATED.students;
export const INITIAL_REQUESTS: ServiceRequest[] = GENERATED.requests;
export const INITIAL_PAYMENTS: Payment[] = GENERATED.payments;
export const INITIAL_DUTY_SCHEDULE: DutySchedule[] = GENERATED.duties;
export const INITIAL_LOGS: AuditLog[] = GENERATED.logs;
