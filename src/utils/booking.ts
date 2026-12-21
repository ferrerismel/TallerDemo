import type {
  Appointment,
  Client,
  Mechanic,
  PublicPortalConfig,
  ServiceItem,
  Specialty,
  Vehicle,
  WorkshopConfig,
} from '../models/types';

export const DEFAULT_PORTAL_CONFIG: PublicPortalConfig = {
  diasLaborales: [1, 2, 3, 4, 5, 6], // Lun-Sáb (0=Dom)
  horaAperturaSemana: '08:00',
  horaCierreSemana: '19:00',
  horaAperturaSabado: '09:00',
  horaCierreSabado: '13:30',
  intervaloSlotsMin: 30,
  capacidadSimultanea: 4,
  festivos: ['2026-01-01', '2026-05-01', '2026-10-12', '2026-12-25'],
  horasAntelacionCancelacion: 24,
  diasMaximosReserva: 45,
};

export function getEffectivePortalConfig(config?: Partial<WorkshopConfig>): PublicPortalConfig {
  const custom = config?.portalConfig;
  return {
    diasLaborales: custom?.diasLaborales?.length ? custom.diasLaborales : DEFAULT_PORTAL_CONFIG.diasLaborales,
    horaAperturaSemana: custom?.horaAperturaSemana || DEFAULT_PORTAL_CONFIG.horaAperturaSemana,
    horaCierreSemana: custom?.horaCierreSemana || DEFAULT_PORTAL_CONFIG.horaCierreSemana,
    horaAperturaSabado: custom?.horaAperturaSabado || DEFAULT_PORTAL_CONFIG.horaAperturaSabado,
    horaCierreSabado: custom?.horaCierreSabado || DEFAULT_PORTAL_CONFIG.horaCierreSabado,
    intervaloSlotsMin: Math.max(15, Math.min(120, custom?.intervaloSlotsMin || DEFAULT_PORTAL_CONFIG.intervaloSlotsMin)),
    capacidadSimultanea: Math.max(1, Math.min(20, custom?.capacidadSimultanea || DEFAULT_PORTAL_CONFIG.capacidadSimultanea)),
    festivos: Array.isArray(custom?.festivos) ? custom.festivos : DEFAULT_PORTAL_CONFIG.festivos,
    horasAntelacionCancelacion:
      typeof custom?.horasAntelacionCancelacion === 'number' && custom.horasAntelacionCancelacion >= 0
        ? custom.horasAntelacionCancelacion
        : DEFAULT_PORTAL_CONFIG.horasAntelacionCancelacion,
    diasMaximosReserva: Math.max(7, Math.min(180, custom?.diasMaximosReserva || DEFAULT_PORTAL_CONFIG.diasMaximosReserva)),
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseIsoDateLocal(dateIso: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function formatIsoDateLocal(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getDayOperatingHours(
  dateIso: string,
  portalConfig: PublicPortalConfig
): { open: boolean; openMin: number; closeMin: number; reason?: 'holiday' | 'closed' } {
  if (portalConfig.festivos.includes(dateIso)) {
    return { open: false, openMin: 0, closeMin: 0, reason: 'holiday' };
  }
  const d = parseIsoDateLocal(dateIso);
  const dow = d.getDay(); // 0=Sun..6=Sat
  if (!portalConfig.diasLaborales.includes(dow)) {
    return { open: false, openMin: 0, closeMin: 0, reason: 'closed' };
  }
  const openStr = dow === 6 ? portalConfig.horaAperturaSabado : portalConfig.horaAperturaSemana;
  const closeStr = dow === 6 ? portalConfig.horaCierreSabado : portalConfig.horaCierreSemana;
  const openMin = timeToMinutes(openStr);
  const closeMin = timeToMinutes(closeStr);
  if (closeMin <= openMin) {
    return { open: false, openMin: 0, closeMin: 0, reason: 'closed' };
  }
  return { open: true, openMin, closeMin };
}

export function calculateServicesSummary(selectedServices: ServiceItem[]): {
  duracionTotalMin: number;
  precioOrientativoTotal: number;
  especialidadesRequeridas: Specialty[];
} {
  const duracionTotalMin = selectedServices.reduce((sum, s) => sum + s.duracionMinutos, 0);
  const precioOrientativoTotal =
    Math.round(selectedServices.reduce((sum, s) => sum + s.precioBase, 0) * 100) / 100;
  const especialidadesRequeridas = Array.from(
    new Set(selectedServices.map((s) => s.especialidadRequerida))
  );
  return { duracionTotalMin, precioOrientativoTotal, especialidadesRequeridas };
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface AvailableSlot {
  horaInicio: string;
  horaFin: string;
  availableMechanicId: string;
  remainingCapacity: number;
}

export interface AvailabilityParams {
  dateIso: string;
  durationMinutes: number;
  requiredSpecialties: Specialty[];
  appointments: Appointment[];
  mechanics: Mechanic[];
  portalConfig: PublicPortalConfig;
  now?: Date;
  excludeAppointmentId?: string;
}

export function getAvailableSlotsForDate(params: AvailabilityParams): AvailableSlot[] {
  const {
    dateIso,
    durationMinutes,
    requiredSpecialties,
    appointments,
    mechanics,
    portalConfig,
    now = new Date(),
    excludeAppointmentId,
  } = params;

  const duration = Math.max(15, Math.floor(durationMinutes) || 60);
  const hours = getDayOperatingHours(dateIso, portalConfig);
  if (!hours.open) return [];

  const todayIso = formatIsoDateLocal(now);
  if (dateIso < todayIso) return [];

  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + portalConfig.diasMaximosReserva);
  if (dateIso > formatIsoDateLocal(maxDate)) return [];

  const activeDayApts = appointments.filter(
    (a) =>
      a.fecha === dateIso &&
      a.estado !== 'Cancelada' &&
      a.estado !== 'Completada' &&
      a.estado !== 'Atendida' &&
      a.id !== excludeAppointmentId
  );

  // Eligible mechanics: not Absent, and matching primary required specialty (if any)
  const activeMechanics = mechanics.filter((m) => m.disponibilidad !== 'Ausente');
  const specialtyMatches =
    requiredSpecialties.length === 0
      ? activeMechanics
      : activeMechanics.filter((m) =>
          requiredSpecialties.every((req) => m.especialidades.includes(req))
        );
  // If no single mechanic covers every combined specialty, allow any mechanic covering at least one required specialty
  const fallbackMatches =
    specialtyMatches.length > 0
      ? specialtyMatches
      : activeMechanics.filter((m) =>
          requiredSpecialties.some((req) => m.especialidades.includes(req))
        );
  const candidateMechanics = fallbackMatches.length > 0 ? fallbackMatches : activeMechanics;

  if (candidateMechanics.length === 0) return [];

  const minAllowedStartToday =
    dateIso === todayIso ? now.getHours() * 60 + now.getMinutes() + 60 : -1;

  const step = portalConfig.intervaloSlotsMin;
  const slots: AvailableSlot[] = [];

  for (let start = hours.openMin; start + duration <= hours.closeMin; start += step) {
    if (start < minAllowedStartToday) continue;
    const end = start + duration;

    const overlapping = activeDayApts.filter((a) => {
      const aStart = timeToMinutes(a.horaInicio);
      const aEnd = aStart + (a.duracionMinutos || 60);
      return intervalsOverlap(start, end, aStart, aEnd);
    });

    const remainingCapacity = portalConfig.capacidadSimultanea - overlapping.length;
    if (remainingCapacity <= 0) continue;

    // Pick a candidate mechanic who is free during [start, end)
    const busyMechIds = new Set(overlapping.map((a) => a.mecanicoId));
    const freeMech = candidateMechanics.find((m) => !busyMechIds.has(m.id));
    if (!freeMech) continue;

    slots.push({
      horaInicio: minutesToTime(start),
      horaFin: minutesToTime(end),
      availableMechanicId: freeMech.id,
      remainingCapacity: Math.min(
        remainingCapacity,
        candidateMechanics.filter((m) => !busyMechIds.has(m.id)).length
      ),
    });
  }

  return slots;
}

export function isSlotAvailable(
  params: AvailabilityParams & { horaInicio: string }
): AvailableSlot | null {
  const slots = getAvailableSlotsForDate(params);
  return slots.find((s) => s.horaInicio === params.horaInicio) ?? null;
}

export function getDateAvailabilitySummary(params: Omit<AvailabilityParams, 'dateIso'> & { dateIso: string }): {
  status: 'available' | 'limited' | 'full' | 'holiday' | 'closed' | 'past';
  slotCount: number;
} {
  const now = params.now ?? new Date();
  const todayIso = formatIsoDateLocal(now);
  if (params.dateIso < todayIso) return { status: 'past', slotCount: 0 };

  const hours = getDayOperatingHours(params.dateIso, params.portalConfig);
  if (!hours.open) {
    return { status: hours.reason === 'holiday' ? 'holiday' : 'closed', slotCount: 0 };
  }

  const slots = getAvailableSlotsForDate(params);
  if (slots.length === 0) return { status: 'full', slotCount: 0 };
  if (slots.length <= 3) return { status: 'limited', slotCount: slots.length };
  return { status: 'available', slotCount: slots.length };
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function findMatchingClient(
  clients: Client[],
  email: string,
  phone: string
): Client | null {
  const targetEmail = normalizeEmail(email);
  const targetPhone = normalizePhone(phone);
  return (
    clients.find((c) => {
      const emailMatch = Boolean(targetEmail) && normalizeEmail(c.email) === targetEmail;
      const cPhone = normalizePhone(c.telefono);
      const phoneMatch =
        targetPhone.length >= 7 &&
        cPhone.length >= 7 &&
        (cPhone === targetPhone || cPhone.endsWith(targetPhone.slice(-9)) || targetPhone.endsWith(cPhone.slice(-9)));
      return emailMatch || phoneMatch;
    }) ?? null
  );
}

export function findMatchingVehicle(
  vehicles: Vehicle[],
  clientId: string,
  data: { matricula?: string; marca: string; modelo: string; anio: number }
): Vehicle | null {
  const plate = (data.matricula ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (plate.length >= 4) {
    const byPlate = vehicles.find(
      (v) => v.matricula.trim().toUpperCase().replace(/\s+/g, ' ') === plate
    );
    if (byPlate) return byPlate;
  }
  const brand = data.marca.trim().toLowerCase();
  const model = data.modelo.trim().toLowerCase();
  return (
    vehicles.find(
      (v) =>
        v.clientId === clientId &&
        v.marca.trim().toLowerCase() === brand &&
        v.modelo.trim().toLowerCase() === model &&
        v.anio === data.anio
    ) ?? null
  );
}

export function generateReservationCode(
  existingAppointments: Appointment[],
  year: number = new Date().getFullYear(),
  seedNumber?: number
): string {
  const existing = new Set(
    existingAppointments.map((a) => (a.codigoReserva ?? '').toUpperCase()).filter(Boolean)
  );
  if (typeof seedNumber === 'number') {
    const candidate = `RES-${year}-${String(seedNumber).padStart(4, '0')}`;
    if (!existing.has(candidate)) return candidate;
  }
  for (let i = 0; i < 200; i++) {
    const num = 1000 + Math.floor(Math.random() * 8999);
    const code = `RES-${year}-${num}`;
    if (!existing.has(code)) return code;
  }
  return `RES-${year}-${Date.now().toString().slice(-4)}`;
}

export function lookupReservationByCodeAndContact(params: {
  code: string;
  contact: string;
  appointments: Appointment[];
  clients: Client[];
}): Appointment | null {
  const cleanCode = params.code.trim().toUpperCase();
  const rawContact = params.contact.trim();
  if (cleanCode.length < 4 || rawContact.length < 5) return null;

  const apt = params.appointments.find(
    (a) => a.codigoReserva && a.codigoReserva.trim().toUpperCase() === cleanCode
  );
  if (!apt) return null;

  const client = params.clients.find((c) => c.id === apt.clientId);
  if (!client) return null;

  const isEmail = rawContact.includes('@');
  if (isEmail) {
    return normalizeEmail(client.email) === normalizeEmail(rawContact) ? apt : null;
  }

  const inputDigits = normalizePhone(rawContact);
  const clientDigits = normalizePhone(client.telefono);
  if (inputDigits.length < 7 || clientDigits.length < 7) return null;
  const match =
    inputDigits === clientDigits ||
    clientDigits.endsWith(inputDigits.slice(-9)) ||
    inputDigits.endsWith(clientDigits.slice(-9));
  return match ? apt : null;
}

export function canCancelDirectly(
  apt: Pick<Appointment, 'fecha' | 'horaInicio' | 'estado'>,
  portalConfig: PublicPortalConfig,
  now: Date = new Date()
): boolean {
  if (apt.estado === 'Cancelada' || apt.estado === 'Completada' || apt.estado === 'Atendida') {
    return false;
  }
  const [y, m, d] = apt.fecha.split('-').map(Number);
  const [hh, mm] = apt.horaInicio.split(':').map(Number);
  const aptDate = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  const hoursUntil = (aptDate.getTime() - now.getTime()) / (1000 * 60 * 60);
  return hoursUntil >= portalConfig.horasAntelacionCancelacion;
}

export interface PortalBookingStats {
  total: number;
  pendientes: number;
  confirmadas: number;
  reprogramadas: number;
  atendidas: number;
  canceladas: number;
  solicitudesAbiertas: number;
}

export function calculatePortalBookingStats(appointments: Appointment[]): PortalBookingStats {
  const portal = appointments.filter((a) => a.origen === 'portal' || Boolean(a.codigoReserva));
  return {
    total: portal.length,
    pendientes: portal.filter((a) => a.estado === 'Pendiente de confirmación').length,
    confirmadas: portal.filter((a) => a.estado === 'Confirmada').length,
    reprogramadas: portal.filter((a) => a.estado === 'Reprogramada').length,
    atendidas: portal.filter((a) => a.estado === 'Atendida' || a.estado === 'Completada').length,
    canceladas: portal.filter((a) => a.estado === 'Cancelada').length,
    solicitudesAbiertas: portal.filter((a) => Boolean(a.solicitudCliente) && a.estado !== 'Cancelada').length,
  };
}
