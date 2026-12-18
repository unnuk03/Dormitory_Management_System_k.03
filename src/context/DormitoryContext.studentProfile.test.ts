import assert from 'node:assert/strict';
import { areEquivalentStudentNames, mergeLinkedServerStudent } from './DormitoryContext';
import { Student, ServiceRequest, Payment } from '../types/dormitory';

const reconciledStudents: Student[] = [
  {
    id: 101,
    fullName: 'Каримов Алишер Рустамович',
    faculty: 'Программная инженерия',
    course: 3,
    passportData: '4518 789123',
    contacts: '+992 (918) 43-21-00',
    status: 'Проживает',
    settlementDate: '2024-09-01',
    roomId: 54,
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
    roomId: 54,
    gender: 'мужской',
  },
];

const requests: ServiceRequest[] = [
  {
    id: 1,
    requestType: 'Сантехника',
    description: 'Капает кран',
    status: 'В работе',
    priority: 'Обычный',
    assignedUser: 'Сергеев А.П.',
    studentId: 101,
    studentName: 'Каримов Алишер Рустамович',
    roomNumber: '204Б',
    createdAt: '2026-10-18 10:30',
  },
  {
    id: 2,
    requestType: 'Электрика',
    description: 'Не работает розетка',
    status: 'Новая',
    priority: 'Срочный',
    assignedUser: 'Не назначен',
    studentId: 106,
    studentName: 'Дмитриева София Романовна',
    roomNumber: '302А',
    createdAt: '2026-10-21 16:45',
  },
];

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
];

// Scenario 1: Alisher has PostgreSQL Student ID = 1 linked to server room 54 (204Б)
const alisherMerged = mergeLinkedServerStudent({
  reconciledStudents,
  serverStudentProfile: {
    id: 1,
    fullName: 'Каримов Алишер Рустамович',
    faculty: 'Программная инженерия',
    course: 3,
    passportData: '4518 789123',
    phone: '+992 (918) 43-21-00',
    status: 'Проживает',
    gender: 'мужской',
    avatarUrl: null,
    roomId: 54,
    roomNumber: '204Б',
    block: 'Корпус Б',
    floor: 2,
    settlementDate: '2024-09-01',
  },
  requests,
  payments,
});

assert.equal(alisherMerged.students.length, 2, 'Should replace legacy 101 with server ID 1 without duplicating');
assert.equal(alisherMerged.students[0].id, 1);
assert.equal(alisherMerged.students[0].roomId, 54);
assert.equal(alisherMerged.students[1].id, 102, 'Roommate Vasiliev remains intact');
assert.equal(alisherMerged.requests[0].studentId, 1, 'Legacy Alisher request should align to server studentId 1');
assert.equal(alisherMerged.requests[1].studentId, 106, 'Other student requests remain untouched');
assert.equal(alisherMerged.payments[0].studentId, 1, 'Legacy Alisher payment should align to server studentId 1');

// Scenario 2: Shortened Identity name ("Алишер Каримов") vs full server profile ("Каримов Алишер Рустамович")
assert.equal(areEquivalentStudentNames('Каримов Алишер Рустамович', 'Алишер Каримов'), true);
assert.equal(areEquivalentStudentNames('Алишер Каримов', 'Каримов Алишер Рустамович'), true);
assert.equal(areEquivalentStudentNames('Каримов Алишер Рустамович', 'Каримов Далер'), false);
assert.equal(areEquivalentStudentNames('Каримов Алишер Рустамович', 'Алишер'), false);

const shortLocalStudents: Student[] = [
  { ...reconciledStudents[0], fullName: 'Алишер Каримов' },
  reconciledStudents[1],
];
const shortLocalRequests: ServiceRequest[] = [
  { ...requests[0], studentName: 'Алишер Каримов' },
  requests[1],
];
const shortLocalPayments: Payment[] = [
  { ...payments[0], studentName: 'Алишер Каримов' },
];

const shortToFullMerged = mergeLinkedServerStudent({
  reconciledStudents: shortLocalStudents,
  serverStudentProfile: {
    id: 1,
    fullName: 'Каримов Алишер Рустамович',
    faculty: 'Программная инженерия',
    course: 3,
    passportData: '4518 789123',
    phone: '+992 (918) 43-21-00',
    status: 'Проживает',
    gender: 'мужской',
    avatarUrl: null,
    roomId: 54,
    roomNumber: '204Б',
    block: 'Корпус Б',
    floor: 2,
    settlementDate: '2024-09-01',
  },
  requests: shortLocalRequests,
  payments: shortLocalPayments,
});

assert.equal(shortToFullMerged.students.length, 2, 'Short name local student should merge cleanly without duplication');
assert.equal(shortToFullMerged.students[0].id, 1);
assert.equal(shortToFullMerged.students[0].fullName, 'Каримов Алишер Рустамович');
assert.equal(shortToFullMerged.requests[0].studentId, 1, 'Short-name request should preserve and remap to server studentId 1');
assert.equal(shortToFullMerged.requests[0].studentName, 'Каримов Алишер Рустамович');
assert.equal(shortToFullMerged.payments[0].studentId, 1, 'Short-name payment should preserve and remap to server studentId 1');
assert.equal(shortToFullMerged.payments[0].studentName, 'Каримов Алишер Рустамович');

// Scenario 3: Sofia has no server student profile (null)
const sofiaUnlinked = mergeLinkedServerStudent({
  reconciledStudents,
  serverStudentProfile: null,
  requests,
  payments,
});

assert.equal(sofiaUnlinked.students.length, 2);
assert.equal(sofiaUnlinked.students[0].id, 101);
assert.equal(sofiaUnlinked.requests[1].studentId, 106);

console.log('ALL_STUDENT_PROFILE_MERGE_TESTS_PASSED');
