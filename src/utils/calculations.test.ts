import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateWorkOrderCosts,
  calculateDocumentTotals,
  calculateDashboardMetrics,
  calculateOrdersByStatus,
  deriveInvoiceStatus,
  getLowStockProducts,
  stageToDefaultStatus,
  statusToDefaultStage,
  canMechanicSetStatus,
  isOrderAssignedToMechanic,
  getOrdersForMechanic,
  getOrderEstimatedHours,
  getOrderLoggedHours,
  calculateMechanicPortalStats,
} from './calculations';
import { createSeedDataset } from '../data/seed';

test('seed dataset matches exact required entity counts and order status distribution', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  assert.equal(ds.clients.length, 35);
  assert.equal(ds.vehicles.length, 48);
  assert.equal(ds.mechanics.length, 8);
  assert.equal(ds.workOrders.length, 32);
  assert.equal(ds.appointments.length, 18);
  assert.equal(ds.products.length, 65);
  assert.equal(ds.services.length, 30);
  assert.equal(ds.suppliers.length, 10);
  assert.equal(ds.quotes.length, 15);
  assert.equal(ds.invoices.length, 22);

  const byStatus = calculateOrdersByStatus(ds.workOrders);
  const map = Object.fromEntries(byStatus.map((s) => [s.estado, s.cantidad]));
  assert.equal(map['Recibida'], 5);
  assert.equal(map['En diagnóstico'], 4);
  assert.equal(map['Presupuesto pendiente'], 4);
  assert.equal(map['En reparación'], 11);
  assert.equal(map['Terminada'], 5);
  assert.equal(map['Entregada'], 3);
});

test('calculateWorkOrderCosts computes labor, parts, external, discount, and VAT accurately', () => {
  const costs = calculateWorkOrderCosts({
    tareas: [{ id: '1', descripcion: 'Mantenimiento', especialidad: 'Mecánica general', horas: 2, tarifaHora: 60, completada: false }],
    repuestos: [{ id: '2', sku: 'FLT-1', descripcion: 'Filtro', cantidad: 2, precioUnitario: 20 }],
    serviciosExternos: [{ id: '3', proveedor: 'Ext', descripcion: 'Torno', costo: 40 }],
    descuentoPorcentaje: 10,
    impuestoPorcentaje: 21,
  });
  // manoObra 120, repuestos 40, externos 40 => subtotal 200
  // discount 10% => 20 => base 180 => tax 21% => 37.8 => total 217.8
  assert.equal(costs.manoObra, 120);
  assert.equal(costs.repuestos, 40);
  assert.equal(costs.externos, 40);
  assert.equal(costs.subtotal, 200);
  assert.equal(costs.descuentoImporte, 20);
  assert.equal(costs.baseImponible, 180);
  assert.equal(costs.impuestos, 37.8);
  assert.equal(costs.total, 217.8);
});

test('calculateDocumentTotals and deriveInvoiceStatus handle partial, paid, and overdue invoices', () => {
  const lineas = [{ id: 'l1', tipo: 'servicio' as const, descripcion: 'Revisión', cantidad: 1, precioUnitario: 100 }];
  const totals = calculateDocumentTotals(lineas, 0, 21);
  assert.equal(totals.total, 121);

  assert.equal(
    deriveInvoiceStatus({ lineas, descuentoPorcentaje: 0, impuestoPorcentaje: 21, pagos: [], fechaVencimiento: '2026-12-01', estado: 'Pendiente' }, '2026-12-20'),
    'Vencida'
  );
  assert.equal(
    deriveInvoiceStatus({ lineas, descuentoPorcentaje: 0, impuestoPorcentaje: 21, pagos: [{ id: 'p1', fecha: '2026-12-10', importe: 60, metodo: 'Tarjeta' }], fechaVencimiento: '2026-12-30', estado: 'Pendiente' }, '2026-12-20'),
    'Parcial'
  );
  assert.equal(
    deriveInvoiceStatus({ lineas, descuentoPorcentaje: 0, impuestoPorcentaje: 21, pagos: [{ id: 'p1', fecha: '2026-12-10', importe: 121, metodo: 'Tarjeta' }], fechaVencimiento: '2026-12-30', estado: 'Pendiente' }, '2026-12-20'),
    'Pagada'
  );
});

test('dashboard metrics update immediately when order status changes', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  const before = calculateDashboardMetrics({
    workOrders: ds.workOrders,
    appointments: ds.appointments,
    invoices: ds.invoices,
    products: ds.products,
    todayIso: '2026-12-20',
  });
  assert.equal(before.reparacionesEnCurso, 11);
  assert.equal(before.listosParaEntregar, 5);
  assert.equal(before.ordenesAbiertas, 29);

  // Simulate moving one "En reparación" order to "Terminada"
  const idx = ds.workOrders.findIndex((o) => o.estado === 'En reparación');
  const updatedOrders = ds.workOrders.map((o, i) => (i === idx ? { ...o, estado: 'Terminada' as const } : o));
  const after = calculateDashboardMetrics({
    workOrders: updatedOrders,
    appointments: ds.appointments,
    invoices: ds.invoices,
    products: ds.products,
    todayIso: '2026-12-20',
  });
  assert.equal(after.reparacionesEnCurso, 10);
  assert.equal(after.listosParaEntregar, 6);
  assert.ok(getLowStockProducts(ds.products).length > 0);
});

test('stage/status mapping stays bidirectional', () => {
  assert.equal(statusToDefaultStage('En diagnóstico'), 'Diagnóstico');
  assert.equal(stageToDefaultStatus('Control de calidad'), 'En reparación');
  assert.equal(stageToDefaultStatus('Entrega'), 'Entregada');
});

test('mechanic portal restricts visibility to assigned or collaborating orders and enforces status permissions', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  // Every one of the 8 mechanics has assigned orders in the demo dataset
  for (const m of ds.mechanics) {
    const orders = getOrdersForMechanic(ds.workOrders, m.id);
    assert.ok(orders.length > 0, `Mechanic ${m.id} should have assigned orders`);
    for (const o of orders) {
      assert.equal(isOrderAssignedToMechanic(o, m.id), true);
    }
  }

  // Multi-mechanic order appears for both lead and participant
  const multi = ds.workOrders.find((o) => o.mecanicosParticipantes.length > 1);
  assert.ok(multi);
  const leadId = multi.mecanicoId;
  const secondId = multi.mecanicosParticipantes.find((id) => id !== leadId)!;
  assert.ok(getOrdersForMechanic(ds.workOrders, leadId).some((o) => o.id === multi.id));
  assert.ok(getOrdersForMechanic(ds.workOrders, secondId).some((o) => o.id === multi.id));

  // After reassigning away from leadId, it disappears from leadId
  const reassigned = ds.workOrders.map((o) =>
    o.id === multi.id ? { ...o, mecanicoId: secondId, mecanicosParticipantes: [secondId] } : o
  );
  assert.equal(getOrdersForMechanic(reassigned, leadId).some((o) => o.id === multi.id), false);
  assert.equal(getOrdersForMechanic(reassigned, secondId).some((o) => o.id === multi.id), true);

  // Operational permissions block Entregada & Cancelada
  assert.equal(canMechanicSetStatus('En diagnóstico'), true);
  assert.equal(canMechanicSetStatus('Presupuesto pendiente'), true);
  assert.equal(canMechanicSetStatus('En reparación'), true);
  assert.equal(canMechanicSetStatus('Terminada'), true);
  assert.equal(canMechanicSetStatus('Entregada'), false);
  assert.equal(canMechanicSetStatus('Cancelada'), false);
});

test('mechanic portal stats and hours helpers calculate accurately', () => {
  const ds = createSeedDataset(new Date('2026-12-20T12:00:00Z'));
  const m = ds.mechanics[0];
  const stats = calculateMechanicPortalStats(m, ds.workOrders);
  assert.equal(stats.pendientes + stats.enCurso + stats.terminadas, stats.asignadas);

  const sample = ds.workOrders[0];
  const expectedTaskHours = Math.round(sample.tareas.reduce((s, t) => s + t.horas, 0) * 100) / 100;
  assert.equal(getOrderEstimatedHours(sample), expectedTaskHours > 0 ? expectedTaskHours : 1.5);
  assert.equal(getOrderLoggedHours(sample), 0);
  assert.equal(
    getOrderLoggedHours({
      registrosTiempo: [
        { id: '1', mecanicoId: m.id, mecanicoNombre: m.nombre, horas: 1.5, descripcion: 'Diag', fecha: '2026-12-20' },
        { id: '2', mecanicoId: m.id, mecanicoNombre: m.nombre, horas: 0.75, descripcion: 'Fix', fecha: '2026-12-20' },
      ],
    }),
    2.25
  );
});
