import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PORTAL_CONFIG,
  calculatePortalBookingStats,
  calculateServicesSummary,
  canCancelDirectly,
  findMatchingClient,
  generateReservationCode,
  getAvailableSlotsForDate,
  getDateAvailabilitySummary,
  getDayOperatingHours,
  lookupReservationByCodeAndContact,
} from './booking';
import { createSeedDataset } from '../data/seed';

test('operating hours respect closed Sundays, Saturday hours, and configured holidays', () => {
  // 2026-12-20 is Sunday
  assert.equal(getDayOperatingHours('2026-12-20', DEFAULT_PORTAL_CONFIG).open, false);
  assert.equal(getDayOperatingHours('2026-12-20', DEFAULT_PORTAL_CONFIG).reason, 'closed');

  // 2026-12-25 is configured holiday
  assert.equal(getDayOperatingHours('2026-12-25', DEFAULT_PORTAL_CONFIG).open, false);
  assert.equal(getDayOperatingHours('2026-12-25', DEFAULT_PORTAL_CONFIG).reason, 'holiday');

  // 2026-12-21 is Monday
  const mon = getDayOperatingHours('2026-12-21', DEFAULT_PORTAL_CONFIG);
  assert.equal(mon.open, true);
  assert.equal(mon.openMin, 8 * 60);
  assert.equal(mon.closeMin, 19 * 60);

  // 2026-12-26 is Saturday
  const sat = getDayOperatingHours('2026-12-26', DEFAULT_PORTAL_CONFIG);
  assert.equal(sat.open, true);
  assert.equal(sat.openMin, 9 * 60);
  assert.equal(sat.closeMin, 13 * 60 + 30);
});

test('slot availability respects duration, capacity, mechanic specialties, and existing bookings', () => {
  const ds = createSeedDataset(new Date('2026-12-20T09:00:00Z'));
  const targetDate = '2026-12-22'; // Tuesday

  // 2-hour service cannot start at 18:00 when closing is 19:00
  const slots = getAvailableSlotsForDate({
    dateIso: targetDate,
    durationMinutes: 120,
    requiredSpecialties: ['Electrónica y diagnóstico'],
    appointments: [],
    mechanics: ds.mechanics,
    portalConfig: DEFAULT_PORTAL_CONFIG,
    now: new Date('2026-12-20T09:00:00'),
  });
  assert.ok(slots.length > 0);
  assert.equal(slots.some((s) => s.horaInicio === '17:00'), true);
  assert.equal(slots.some((s) => s.horaInicio === '17:30'), false);

  // Fill simultaneous bay capacity = 1 and confirm slot disappears
  const blockedConfig = { ...DEFAULT_PORTAL_CONFIG, capacidadSimultanea: 1 };
  const blockedSlots = getAvailableSlotsForDate({
    dateIso: targetDate,
    durationMinutes: 60,
    requiredSpecialties: ['Mecánica general'],
    appointments: [
      {
        id: 'apt-block',
        clientId: 'cli-1',
        vehicleId: 'veh-1',
        mecanicoId: 'mec-1',
        serviceId: 'srv-1',
        fecha: targetDate,
        horaInicio: '10:00',
        duracionMinutos: 60,
        estado: 'Confirmada',
        motivo: 'Test',
      },
    ],
    mechanics: ds.mechanics,
    portalConfig: blockedConfig,
    now: new Date('2026-12-20T09:00:00'),
  });
  assert.equal(blockedSlots.some((s) => s.horaInicio === '10:00'), false);
  assert.equal(blockedSlots.some((s) => s.horaInicio === '10:30'), false);
  assert.equal(blockedSlots.some((s) => s.horaInicio === '11:00'), true);

  // Holiday date summary returns holiday
  const holidaySummary = getDateAvailabilitySummary({
    dateIso: '2026-12-25',
    durationMinutes: 60,
    requiredSpecialties: [],
    appointments: [],
    mechanics: ds.mechanics,
    portalConfig: DEFAULT_PORTAL_CONFIG,
    now: new Date('2026-12-20T09:00:00'),
  });
  assert.equal(holidaySummary.status, 'holiday');
});

test('multi-service summary sums duration, price, and deduplicates specialties', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  const selected = [ds.services[0], ds.services[1], ds.services[17]]; // 2x Mecánica general + 1x Electrónica
  const summary = calculateServicesSummary(selected);
  assert.equal(summary.duracionTotalMin, ds.services[0].duracionMinutos + ds.services[1].duracionMinutos + ds.services[17].duracionMinutos);
  assert.equal(summary.precioOrientativoTotal, ds.services[0].precioBase + ds.services[1].precioBase + ds.services[17].precioBase);
  assert.equal(summary.especialidadesRequeridas.length, 2);
});

test('client deduplication, reservation code uniqueness, and strict lookup privacy', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  const existing = ds.clients[0];

  // Matches by normalized email or phone
  assert.equal(findMatchingClient(ds.clients, existing.email.toUpperCase(), '+34 699 000 000')?.id, existing.id);
  assert.equal(findMatchingClient(ds.clients, 'otro@correo.es', existing.telefono)?.id, existing.id);
  assert.equal(findMatchingClient(ds.clients, 'nuevo.visitante@correo.es', '+34 600 111 222'), null);

  // Generates unique code
  const code = generateReservationCode(ds.appointments, 2026, 4102);
  assert.match(code, /^RES-2026-\d{4}$/);

  // Lookup requires BOTH valid code AND matching email/phone
  const portalApt = {
    id: 'apt-portal-test',
    clientId: existing.id,
    vehicleId: ds.vehicles[0].id,
    mecanicoId: ds.mechanics[0].id,
    serviceId: ds.services[0].id,
    fecha: '2026-12-28',
    horaInicio: '10:00',
    duracionMinutos: 60,
    estado: 'Pendiente de confirmación' as const,
    motivo: 'Cambio de aceite',
    codigoReserva: 'RES-2026-9901',
    origen: 'portal' as const,
  };
  const list = [portalApt, ...ds.appointments];
  assert.equal(
    lookupReservationByCodeAndContact({ code: 'res-2026-9901', contact: existing.email, appointments: list, clients: ds.clients })?.id,
    portalApt.id
  );
  assert.equal(
    lookupReservationByCodeAndContact({ code: 'RES-2026-9901', contact: existing.telefono, appointments: list, clients: ds.clients })?.id,
    portalApt.id
  );
  // Wrong contact must NOT expose reservation
  assert.equal(
    lookupReservationByCodeAndContact({ code: 'RES-2026-9901', contact: 'ajeno@correo.es', appointments: list, clients: ds.clients }),
    null
  );
  assert.equal(
    lookupReservationByCodeAndContact({ code: 'RES-2026-9901', contact: '+34 699 999 999', appointments: list, clients: ds.clients }),
    null
  );
});

test('cancellation policy and portal booking stats calculate accurately', () => {
  const now = new Date('2026-12-20T10:00:00');
  assert.equal(
    canCancelDirectly({ fecha: '2026-12-22', horaInicio: '12:00', estado: 'Confirmada' }, DEFAULT_PORTAL_CONFIG, now),
    true
  );
  assert.equal(
    canCancelDirectly({ fecha: '2026-12-20', horaInicio: '15:00', estado: 'Confirmada' }, DEFAULT_PORTAL_CONFIG, now),
    false
  );
  assert.equal(
    canCancelDirectly({ fecha: '2026-12-25', horaInicio: '10:00', estado: 'Cancelada' }, DEFAULT_PORTAL_CONFIG, now),
    false
  );

  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  const stats = calculatePortalBookingStats(ds.appointments);
  assert.ok(stats.total >= 4);
  assert.equal(stats.pendientes + stats.confirmadas + stats.reprogramadas + stats.atendidas + stats.canceladas, stats.total);
});
