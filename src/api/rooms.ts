import { apiClient, ApiClientError } from './client';
import { Room, ServiceRoomType } from '../types/dormitory';

export interface ApiRequestMetaOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

// =========================================================================
// Backend DTOs (strictly matching BlockModels.cs & RoomModels.cs)
// =========================================================================

export interface DormitoryBlockDto {
  id: number;
  code: string;
  name: string;
  roomSuffix: string;
  floorsCount: number;
  livingRoomsPerFloor: number;
  hasElevator: boolean;
  isActive: boolean;
  createdAt: string;
  livingRoomsCount: number;
  serviceRoomsCount: number;
  archivedRoomsCount: number;
  totalCapacity: number;
  occupiedSpaces: number;
  freeSpaces: number;
}

export interface CreateDormitoryBlockRequest {
  code: string;
  name: string;
  roomSuffix: string;
  floorsCount: number;
  livingRoomsPerFloor: number;
  hasElevator: boolean;
}

export interface UpdateDormitoryBlockRequest {
  name: string;
  roomSuffix: string;
  floorsCount: number;
  livingRoomsPerFloor: number;
  hasElevator: boolean;
}

export interface RoomServiceTypeDto {
  id: number;
  code: string;
  name: string;
  canBeAssignedForStudentDuty: boolean;
  isLegacyArchitecturalElement: boolean;
}

export interface RoomEquipmentDto {
  id: number;
  itemName: string;
  quantity: number;
}

export interface RoomEquipmentItemRequest {
  itemName: string;
  quantity: number;
}

export interface RoomDto {
  id: number;
  blockId: number;
  block: string;
  roomNumber: string;
  floor: number;
  isServiceRoom: boolean;
  capacity: number;
  occupiedSpaces: number;
  freeSpaces: number;
  genderPreference: string | null;
  roomType: string | null;
  hasBalcony: boolean;
  notes: string | null;
  serviceTypeId: number | null;
  serviceTypeCode: string | null;
  serviceTypeName: string | null;
  operatingHours: string | null;
  statusNotes: string | null;
  isArchived: boolean;
  equipment: RoomEquipmentDto[];
}

export interface RoomFilterQuery {
  blockId?: number;
  floor?: number;
  isServiceRoom?: boolean;
  roomType?: string;
  serviceTypeCode?: string;
  serviceTypeId?: number;
  isArchived?: boolean;
}

export interface CreateRoomRequest {
  blockId: number;
  roomNumber: string;
  floor: number;
  isServiceRoom: boolean;
  capacity: number;
  genderPreference?: string | null;
  roomType?: string | null;
  hasBalcony: boolean;
  notes?: string | null;
  serviceTypeId?: number | null;
  operatingHours?: string | null;
  statusNotes?: string | null;
  equipment: RoomEquipmentItemRequest[];
}

export interface UpdateRoomRequest {
  blockId: number;
  roomNumber: string;
  floor: number;
  isServiceRoom: boolean;
  capacity: number;
  genderPreference?: string | null;
  roomType?: string | null;
  hasBalcony: boolean;
  notes?: string | null;
  serviceTypeId?: number | null;
  operatingHours?: string | null;
  statusNotes?: string | null;
  equipment?: RoomEquipmentItemRequest[] | null;
}

// =========================================================================
// Frontend-adapted API Models (preserve nullability & prevent data loss)
// =========================================================================

export interface ApiDormitoryBlock {
  id: number;
  code: string;
  name: string;
  roomSuffix: string;
  floorsCount: number;
  livingRoomsPerFloor: number;
  hasElevator: boolean;
  isActive: boolean;
  createdAt: string;
  livingRoomsCount: number;
  serviceRoomsCount: number;
  archivedRoomsCount: number;
  totalCapacity: number;
  occupiedSpaces: number;
  freeSpaces: number;
}

export type LivingRoomType = Room['type'];
export type LivingRoomGenderPreference = Room['genderPreference'];

export interface ApiRoom {
  id: number;
  blockId: number;
  block: string;
  roomNumber: string;
  floor: number;
  isServiceRoom: boolean;
  capacity: number;
  occupiedSpaces: number;
  freeSpaces: number;
  genderPreference: LivingRoomGenderPreference | string | null;
  type: LivingRoomType | string | null;
  hasBalcony: boolean;
  notes: string | null;
  serviceTypeId: number | null;
  serviceTypeCode: string | null;
  serviceType: ServiceRoomType | null;
  serviceTypeName: string | null;
  operatingHours: string | null;
  statusNotes: string | null;
  isArchived: boolean;
  equipment: string[];
  equipmentItems: RoomEquipmentDto[];
}

// =========================================================================
// Validation helpers
// =========================================================================

const KNOWN_SERVICE_ROOM_TYPES: ReadonlySet<ServiceRoomType> = new Set<ServiceRoomType>([
  'kitchen',
  'laundry',
  'study',
  'restroom',
  'commandant_office',
  'technical',
  'elevator',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === 'string';
}

function isNullableInt(value: unknown): value is number | null | undefined {
  return value === undefined || value === null || isFiniteInt(value);
}

function assertValidBlockDto(raw: unknown): DormitoryBlockDto {
  if (!isPlainObject(raw)) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректные данные корпуса.',
      status: 502,
    });
  }

  if (
    !isFiniteInt(raw.id) ||
    typeof raw.code !== 'string' ||
    typeof raw.name !== 'string' ||
    typeof raw.roomSuffix !== 'string' ||
    !isFiniteInt(raw.floorsCount) ||
    !isFiniteInt(raw.livingRoomsPerFloor) ||
    typeof raw.hasElevator !== 'boolean' ||
    typeof raw.isActive !== 'boolean'
  ) {
    throw new ApiClientError({
      message: 'Сервер вернул неполную карточку корпуса общежития.',
      status: 502,
    });
  }

  return {
    id: raw.id,
    code: raw.code,
    name: raw.name,
    roomSuffix: raw.roomSuffix,
    floorsCount: raw.floorsCount,
    livingRoomsPerFloor: raw.livingRoomsPerFloor,
    hasElevator: raw.hasElevator,
    isActive: raw.isActive,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    livingRoomsCount: isFiniteInt(raw.livingRoomsCount) ? raw.livingRoomsCount : 0,
    serviceRoomsCount: isFiniteInt(raw.serviceRoomsCount) ? raw.serviceRoomsCount : 0,
    archivedRoomsCount: isFiniteInt(raw.archivedRoomsCount) ? raw.archivedRoomsCount : 0,
    totalCapacity: isFiniteInt(raw.totalCapacity) ? raw.totalCapacity : 0,
    occupiedSpaces: isFiniteInt(raw.occupiedSpaces) ? raw.occupiedSpaces : 0,
    freeSpaces: isFiniteInt(raw.freeSpaces) ? raw.freeSpaces : 0,
  };
}

function assertValidRoomEquipmentDto(raw: unknown): RoomEquipmentDto {
  if (
    !isPlainObject(raw) ||
    !isFiniteInt(raw.id) ||
    typeof raw.itemName !== 'string' ||
    !isFiniteInt(raw.quantity)
  ) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректную позицию оснащения комнаты.',
      status: 502,
    });
  }

  return {
    id: raw.id,
    itemName: raw.itemName,
    quantity: raw.quantity,
  };
}

function assertValidRoomDto(raw: unknown): RoomDto {
  if (!isPlainObject(raw)) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректные данные помещения.',
      status: 502,
    });
  }

  if (
    !isFiniteInt(raw.id) ||
    !isFiniteInt(raw.blockId) ||
    typeof raw.block !== 'string' ||
    typeof raw.roomNumber !== 'string' ||
    !isFiniteInt(raw.floor) ||
    typeof raw.isServiceRoom !== 'boolean' ||
    !isFiniteInt(raw.capacity) ||
    !isFiniteInt(raw.occupiedSpaces) ||
    !isFiniteInt(raw.freeSpaces) ||
    !isNullableString(raw.genderPreference) ||
    !isNullableString(raw.roomType) ||
    typeof raw.hasBalcony !== 'boolean' ||
    !isNullableString(raw.notes) ||
    !isNullableInt(raw.serviceTypeId) ||
    !isNullableString(raw.serviceTypeCode) ||
    !isNullableString(raw.serviceTypeName) ||
    !isNullableString(raw.operatingHours) ||
    !isNullableString(raw.statusNotes) ||
    typeof raw.isArchived !== 'boolean' ||
    !Array.isArray(raw.equipment)
  ) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректную структуру помещения.',
      status: 502,
    });
  }

  return {
    id: raw.id,
    blockId: raw.blockId,
    block: raw.block,
    roomNumber: raw.roomNumber,
    floor: raw.floor,
    isServiceRoom: raw.isServiceRoom,
    capacity: raw.capacity,
    occupiedSpaces: raw.occupiedSpaces,
    freeSpaces: raw.freeSpaces,
    genderPreference: raw.genderPreference ?? null,
    roomType: raw.roomType ?? null,
    hasBalcony: raw.hasBalcony,
    notes: raw.notes ?? null,
    serviceTypeId: raw.serviceTypeId ?? null,
    serviceTypeCode: raw.serviceTypeCode ?? null,
    serviceTypeName: raw.serviceTypeName ?? null,
    operatingHours: raw.operatingHours ?? null,
    statusNotes: raw.statusNotes ?? null,
    isArchived: raw.isArchived,
    equipment: raw.equipment.map(assertValidRoomEquipmentDto),
  };
}

function assertValidRoomServiceTypeDto(raw: unknown): RoomServiceTypeDto {
  if (
    !isPlainObject(raw) ||
    !isFiniteInt(raw.id) ||
    typeof raw.code !== 'string' ||
    typeof raw.name !== 'string' ||
    typeof raw.canBeAssignedForStudentDuty !== 'boolean' ||
    typeof raw.isLegacyArchitecturalElement !== 'boolean'
  ) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректный элемент справочника служебных помещений.',
      status: 502,
    });
  }

  return {
    id: raw.id,
    code: raw.code,
    name: raw.name,
    canBeAssignedForStudentDuty: raw.canBeAssignedForStudentDuty,
    isLegacyArchitecturalElement: raw.isLegacyArchitecturalElement,
  };
}

// =========================================================================
// Mapping & Equipment conversion utilities
// =========================================================================

const TRAILING_MULTIPLY_PATTERN = /^(.+?)\s*×\s*(\d+)\s*(?:шт\.?)?$/;
const TRAILING_PARENS_QTY_PATTERN = /^(.+?)\s*\(\s*(\d+)\s*шт\.?\s*\)$/i;
const TRAILING_UNIT_QTY_PATTERN = /^(.+?)\s*(?:[-–—]\s*|\s+)(\d+)\s*шт\.?$/i;

export function toServiceRoomType(code: string | null | undefined): ServiceRoomType | null {
  if (!code) {
    return null;
  }
  const normalized = code.trim().toLowerCase() as ServiceRoomType;
  return KNOWN_SERVICE_ROOM_TYPES.has(normalized) ? normalized : null;
}

export function resolveServiceTypeId(
  serviceTypes: readonly RoomServiceTypeDto[],
  code: string | null | undefined
): number | null {
  if (!code) {
    return null;
  }
  const normalized = code.trim().toLowerCase();
  const match = serviceTypes.find(t => t.code.trim().toLowerCase() === normalized);
  return match ? match.id : null;
}

export function formatEquipmentItemToString(
  item: Pick<RoomEquipmentDto, 'itemName' | 'quantity'>
): string {
  const name = item.itemName.trim();
  if (!name) {
    return '';
  }

  const quantity = Number.isFinite(item.quantity) ? Math.max(1, Math.trunc(item.quantity)) : 1;
  if (quantity === 1 && !TRAILING_MULTIPLY_PATTERN.test(name)) {
    return name;
  }
  return `${name} × ${quantity}`;
}

export function formatEquipmentToStrings(
  items: ReadonlyArray<Pick<RoomEquipmentDto, 'itemName' | 'quantity'>>
): string[] {
  return items
    .map(formatEquipmentItemToString)
    .filter(text => text.length > 0);
}

export function parseEquipmentStringToItem(rawText: string): RoomEquipmentItemRequest | null {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }

  const patterns = [
    TRAILING_MULTIPLY_PATTERN,
    TRAILING_PARENS_QTY_PATTERN,
    TRAILING_UNIT_QTY_PATTERN,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) {
      const parsedName = match[1].trim();
      const parsedQty = Number.parseInt(match[2], 10);
      if (parsedName.length > 0 && Number.isFinite(parsedQty) && parsedQty >= 1) {
        return {
          itemName: parsedName.slice(0, 150),
          quantity: Math.min(10000, parsedQty),
        };
      }
    }
  }

  return {
    itemName: trimmed.slice(0, 150),
    quantity: 1,
  };
}

export function mapEquipmentToRequest(
  items: ReadonlyArray<string | RoomEquipmentItemRequest>
): RoomEquipmentItemRequest[] {
  const merged = new Map<string, RoomEquipmentItemRequest>();

  for (const entry of items) {
    const parsed =
      typeof entry === 'string'
        ? parseEquipmentStringToItem(entry)
        : (() => {
            const name = entry.itemName.trim().slice(0, 150);
            if (!name) {
              return null;
            }
            const qty = Number.isFinite(entry.quantity)
              ? Math.min(10000, Math.max(1, Math.trunc(entry.quantity)))
              : 1;
            return { itemName: name, quantity: qty };
          })();

    if (!parsed) {
      continue;
    }

    const key = parsed.itemName.toLowerCase();
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(10000, existing.quantity + parsed.quantity);
    } else {
      merged.set(key, { ...parsed });
    }
  }

  return Array.from(merged.values());
}

export function mapBlockDtoToFrontend(dto: DormitoryBlockDto): ApiDormitoryBlock {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    roomSuffix: dto.roomSuffix,
    floorsCount: dto.floorsCount,
    livingRoomsPerFloor: dto.livingRoomsPerFloor,
    hasElevator: dto.hasElevator,
    isActive: dto.isActive,
    createdAt: dto.createdAt,
    livingRoomsCount: dto.livingRoomsCount,
    serviceRoomsCount: dto.serviceRoomsCount,
    archivedRoomsCount: dto.archivedRoomsCount,
    totalCapacity: dto.totalCapacity,
    occupiedSpaces: dto.occupiedSpaces,
    freeSpaces: dto.freeSpaces,
  };
}

export function mapRoomDtoToFrontend(dto: RoomDto): ApiRoom {
  const equipmentItems = dto.equipment.map(item => ({
    id: item.id,
    itemName: item.itemName,
    quantity: item.quantity,
  }));

  return {
    id: dto.id,
    blockId: dto.blockId,
    block: dto.block,
    roomNumber: dto.roomNumber,
    floor: dto.floor,
    isServiceRoom: dto.isServiceRoom,
    capacity: dto.isServiceRoom ? 0 : dto.capacity,
    occupiedSpaces: dto.occupiedSpaces,
    freeSpaces: dto.freeSpaces,
    genderPreference: dto.genderPreference,
    type: dto.roomType,
    hasBalcony: dto.hasBalcony,
    notes: dto.notes,
    serviceTypeId: dto.serviceTypeId,
    serviceTypeCode: dto.serviceTypeCode,
    serviceType: toServiceRoomType(dto.serviceTypeCode),
    serviceTypeName: dto.serviceTypeName,
    operatingHours: dto.operatingHours,
    statusNotes: dto.statusNotes,
    isArchived: dto.isArchived,
    equipment: formatEquipmentToStrings(equipmentItems),
    equipmentItems,
  };
}

export interface RoomWriteInput {
  blockId: number;
  roomNumber: string;
  floor: number;
  isServiceRoom: boolean;
  capacity?: number;
  genderPreference?: string | null;
  type?: string | null;
  roomType?: string | null;
  hasBalcony?: boolean;
  notes?: string | null;
  serviceTypeId?: number | null;
  operatingHours?: string | null;
  statusNotes?: string | null;
  equipment?: ReadonlyArray<string | RoomEquipmentItemRequest> | null;
  equipmentItems?: ReadonlyArray<RoomEquipmentItemRequest> | null;
}

function resolveEquipmentPayload(
  input: RoomWriteInput
): RoomEquipmentItemRequest[] | null | undefined {
  if (input.equipmentItems !== undefined) {
    return input.equipmentItems === null ? null : mapEquipmentToRequest(input.equipmentItems);
  }
  if (input.equipment !== undefined) {
    return input.equipment === null ? null : mapEquipmentToRequest(input.equipment);
  }
  return undefined;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function mapRoomInputToCreateRequest(input: RoomWriteInput): CreateRoomRequest {
  const isServiceRoom = Boolean(input.isServiceRoom);
  const resolvedRoomType = normalizeOptionalText(input.roomType ?? input.type);
  const resolvedEquipment = resolveEquipmentPayload(input) ?? [];

  if (isServiceRoom) {
    return {
      blockId: input.blockId,
      roomNumber: input.roomNumber.trim(),
      floor: input.floor,
      isServiceRoom: true,
      capacity: 0,
      genderPreference: null,
      roomType: null,
      hasBalcony: false,
      notes: normalizeOptionalText(input.notes),
      serviceTypeId: input.serviceTypeId ?? null,
      operatingHours: normalizeOptionalText(input.operatingHours),
      statusNotes: normalizeOptionalText(input.statusNotes),
      equipment: resolvedEquipment,
    };
  }

  return {
    blockId: input.blockId,
    roomNumber: input.roomNumber.trim(),
    floor: input.floor,
    isServiceRoom: false,
    capacity: input.capacity ?? 1,
    genderPreference: normalizeOptionalText(input.genderPreference),
    roomType: resolvedRoomType,
    hasBalcony: Boolean(input.hasBalcony),
    notes: normalizeOptionalText(input.notes),
    serviceTypeId: null,
    operatingHours: null,
    statusNotes: null,
    equipment: resolvedEquipment,
  };
}

export function mapRoomInputToUpdateRequest(input: RoomWriteInput): UpdateRoomRequest {
  const isServiceRoom = Boolean(input.isServiceRoom);
  const resolvedRoomType = normalizeOptionalText(input.roomType ?? input.type);
  const resolvedEquipment = resolveEquipmentPayload(input);

  if (isServiceRoom) {
    return {
      blockId: input.blockId,
      roomNumber: input.roomNumber.trim(),
      floor: input.floor,
      isServiceRoom: true,
      capacity: 0,
      genderPreference: null,
      roomType: null,
      hasBalcony: false,
      notes: normalizeOptionalText(input.notes),
      serviceTypeId: input.serviceTypeId ?? null,
      operatingHours: normalizeOptionalText(input.operatingHours),
      statusNotes: normalizeOptionalText(input.statusNotes),
      equipment: resolvedEquipment === undefined ? null : resolvedEquipment,
    };
  }

  return {
    blockId: input.blockId,
    roomNumber: input.roomNumber.trim(),
    floor: input.floor,
    isServiceRoom: false,
    capacity: input.capacity ?? 1,
    genderPreference: normalizeOptionalText(input.genderPreference),
    roomType: resolvedRoomType,
    hasBalcony: Boolean(input.hasBalcony),
    notes: normalizeOptionalText(input.notes),
    serviceTypeId: null,
    operatingHours: null,
    statusNotes: null,
    equipment: resolvedEquipment === undefined ? null : resolvedEquipment,
  };
}

// =========================================================================
// Query Builder
// =========================================================================

function buildRoomsQueryUrl(filter?: RoomFilterQuery): string {
  if (!filter) {
    return '/api/rooms';
  }

  const params = new URLSearchParams();

  if (filter.blockId !== undefined) {
    params.set('blockId', String(filter.blockId));
  }
  if (filter.floor !== undefined) {
    params.set('floor', String(filter.floor));
  }
  if (filter.isServiceRoom !== undefined) {
    params.set('isServiceRoom', String(filter.isServiceRoom));
  }
  if (filter.roomType !== undefined && filter.roomType.trim().length > 0) {
    params.set('roomType', filter.roomType.trim());
  }
  if (filter.serviceTypeCode !== undefined && filter.serviceTypeCode.trim().length > 0) {
    params.set('serviceTypeCode', filter.serviceTypeCode.trim());
  }
  if (filter.serviceTypeId !== undefined) {
    params.set('serviceTypeId', String(filter.serviceTypeId));
  }
  if (filter.isArchived !== undefined) {
    params.set('isArchived', String(filter.isArchived));
  }

  const query = params.toString();
  return query ? `/api/rooms?${query}` : '/api/rooms';
}

// =========================================================================
// API Client Functions — Blocks
// =========================================================================

export async function getBlocks(
  params?: { isActive?: boolean },
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto[]> {
  const search = new URLSearchParams();
  if (params?.isActive !== undefined) {
    search.set('isActive', String(params.isActive));
  }
  const query = search.toString();
  const url = query ? `/api/blocks?${query}` : '/api/blocks';

  const payload = await apiClient.get<unknown>(url, options);
  if (!Array.isArray(payload)) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректный список корпусов.',
      status: 502,
    });
  }

  return payload.map(assertValidBlockDto);
}

export async function getBlockById(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto> {
  const payload = await apiClient.get<unknown>(`/api/blocks/${id}`, options);
  return assertValidBlockDto(payload);
}

export async function createBlock(
  request: CreateDormitoryBlockRequest,
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto> {
  const payload = await apiClient.post<unknown>('/api/blocks', request, options);
  return assertValidBlockDto(payload);
}

export async function updateBlock(
  id: number,
  request: UpdateDormitoryBlockRequest,
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto> {
  const payload = await apiClient.put<unknown>(`/api/blocks/${id}`, request, options);
  return assertValidBlockDto(payload);
}

export async function archiveBlock(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto> {
  const payload = await apiClient.patch<unknown>(`/api/blocks/${id}/archive`, undefined, options);
  return assertValidBlockDto(payload);
}

export async function restoreBlock(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<DormitoryBlockDto> {
  const payload = await apiClient.patch<unknown>(`/api/blocks/${id}/restore`, undefined, options);
  return assertValidBlockDto(payload);
}

// =========================================================================
// API Client Functions — Rooms
// =========================================================================

export async function getRooms(
  filter?: RoomFilterQuery,
  options?: ApiRequestMetaOptions
): Promise<RoomDto[]> {
  const url = buildRoomsQueryUrl(filter);
  const payload = await apiClient.get<unknown>(url, options);

  if (!Array.isArray(payload)) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректный список помещений.',
      status: 502,
    });
  }

  return payload.map(assertValidRoomDto);
}

export async function getRoomById(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<RoomDto> {
  const payload = await apiClient.get<unknown>(`/api/rooms/${id}`, options);
  return assertValidRoomDto(payload);
}

export async function createRoom(
  request: CreateRoomRequest,
  options?: ApiRequestMetaOptions
): Promise<RoomDto> {
  const payload = await apiClient.post<unknown>('/api/rooms', request, options);
  return assertValidRoomDto(payload);
}

export async function updateRoom(
  id: number,
  request: UpdateRoomRequest,
  options?: ApiRequestMetaOptions
): Promise<RoomDto> {
  const payload = await apiClient.put<unknown>(`/api/rooms/${id}`, request, options);
  return assertValidRoomDto(payload);
}

export async function archiveRoom(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<RoomDto> {
  const payload = await apiClient.patch<unknown>(`/api/rooms/${id}/archive`, undefined, options);
  return assertValidRoomDto(payload);
}

export async function restoreRoom(
  id: number,
  options?: ApiRequestMetaOptions
): Promise<RoomDto> {
  const payload = await apiClient.patch<unknown>(`/api/rooms/${id}/restore`, undefined, options);
  return assertValidRoomDto(payload);
}

// =========================================================================
// API Client Functions — Room Service Types
// =========================================================================

export async function getRoomServiceTypes(
  options?: ApiRequestMetaOptions
): Promise<RoomServiceTypeDto[]> {
  const payload = await apiClient.get<unknown>('/api/room-service-types', options);

  if (!Array.isArray(payload)) {
    throw new ApiClientError({
      message: 'Сервер вернул некорректный справочник типов служебных помещений.',
      status: 502,
    });
  }

  return payload.map(assertValidRoomServiceTypeDto);
}
