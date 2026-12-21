import type {
  DocumentLine,
  Invoice,
  InvoiceStatus,
  Mechanic,
  Product,
  Quote,
  WorkOrder,
  WorkOrderStatus,
  WorkflowStage,
  Appointment,
} from '../models/types';
import { WORKFLOW_STAGES } from '../models/types';

export interface CostBreakdown {
  manoObra: number;
  repuestos: number;
  externos: number;
  subtotal: number;
  descuentoImporte: number;
  baseImponible: number;
  impuestos: number;
  total: number;
}

export function calculateWorkOrderCosts(order: Pick<
  WorkOrder,
  'tareas' | 'repuestos' | 'serviciosExternos' | 'descuentoPorcentaje' | 'impuestoPorcentaje'
>): CostBreakdown {
  const manoObra = order.tareas.reduce((sum, t) => sum + t.horas * t.tarifaHora, 0);
  const repuestos = order.repuestos.reduce((sum, p) => sum + p.cantidad * p.precioUnitario, 0);
  const externos = order.serviciosExternos.reduce((sum, s) => sum + s.costo, 0);
  const subtotal = round2(manoObra + repuestos + externos);
  const descuentoImporte = round2(subtotal * (clampPct(order.descuentoPorcentaje) / 100));
  const baseImponible = round2(Math.max(0, subtotal - descuentoImporte));
  const impuestos = round2(baseImponible * (clampPct(order.impuestoPorcentaje) / 100));
  const total = round2(baseImponible + impuestos);

  return {
    manoObra: round2(manoObra),
    repuestos: round2(repuestos),
    externos: round2(externos),
    subtotal,
    descuentoImporte,
    baseImponible,
    impuestos,
    total,
  };
}

export interface DocumentTotals {
  servicios: number;
  manoObra: number;
  repuestos: number;
  externos: number;
  subtotal: number;
  descuentoImporte: number;
  baseImponible: number;
  impuestos: number;
  total: number;
}

export function calculateDocumentTotals(
  lineas: DocumentLine[],
  descuentoPorcentaje: number,
  impuestoPorcentaje: number
): DocumentTotals {
  let servicios = 0;
  let manoObra = 0;
  let repuestos = 0;
  let externos = 0;

  for (const line of lineas) {
    const amount = line.cantidad * line.precioUnitario;
    if (line.tipo === 'servicio') servicios += amount;
    else if (line.tipo === 'mano_obra') manoObra += amount;
    else if (line.tipo === 'repuesto') repuestos += amount;
    else externos += amount;
  }

  const subtotal = round2(servicios + manoObra + repuestos + externos);
  const descuentoImporte = round2(subtotal * (clampPct(descuentoPorcentaje) / 100));
  const baseImponible = round2(Math.max(0, subtotal - descuentoImporte));
  const impuestos = round2(baseImponible * (clampPct(impuestoPorcentaje) / 100));
  const total = round2(baseImponible + impuestos);

  return {
    servicios: round2(servicios),
    manoObra: round2(manoObra),
    repuestos: round2(repuestos),
    externos: round2(externos),
    subtotal,
    descuentoImporte,
    baseImponible,
    impuestos,
    total,
  };
}

export function calculateInvoicePaidAmount(invoice: Pick<Invoice, 'pagos'>): number {
  return round2(invoice.pagos.reduce((sum, p) => sum + p.importe, 0));
}

export function calculateInvoicePendingAmount(invoice: Invoice): number {
  if (invoice.estado === 'Anulada') return 0;
  const total = calculateDocumentTotals(
    invoice.lineas,
    invoice.descuentoPorcentaje,
    invoice.impuestoPorcentaje
  ).total;
  const paid = calculateInvoicePaidAmount(invoice);
  return round2(Math.max(0, total - paid));
}

export function deriveInvoiceStatus(
  invoice: Pick<Invoice, 'lineas' | 'descuentoPorcentaje' | 'impuestoPorcentaje' | 'pagos' | 'fechaVencimiento' | 'estado'>,
  todayIso: string
): InvoiceStatus {
  if (invoice.estado === 'Anulada') return 'Anulada';
  const total = calculateDocumentTotals(
    invoice.lineas,
    invoice.descuentoPorcentaje,
    invoice.impuestoPorcentaje
  ).total;
  const paid = calculateInvoicePaidAmount(invoice);
  if (paid >= total - 0.01 && total > 0) return 'Pagada';
  if (paid > 0) return 'Parcial';
  if (invoice.fechaVencimiento < todayIso) return 'Vencida';
  return 'Pendiente';
}

export function statusToDefaultStage(status: WorkOrderStatus): WorkflowStage {
  switch (status) {
    case 'Recibida':
      return 'Recepción';
    case 'En diagnóstico':
      return 'Diagnóstico';
    case 'Presupuesto pendiente':
      return 'Presupuesto';
    case 'En reparación':
      return 'Reparación';
    case 'Terminada':
      return 'Terminación';
    case 'Entregada':
      return 'Entrega';
    case 'Cancelada':
      return 'Recepción';
  }
}

export function stageToDefaultStatus(stage: WorkflowStage): WorkOrderStatus {
  switch (stage) {
    case 'Recepción':
      return 'Recibida';
    case 'Diagnóstico':
      return 'En diagnóstico';
    case 'Presupuesto':
    case 'Aprobación':
      return 'Presupuesto pendiente';
    case 'Asignación':
    case 'Reparación':
    case 'Control de calidad':
      return 'En reparación';
    case 'Terminación':
    case 'Facturación':
      return 'Terminada';
    case 'Entrega':
      return 'Entregada';
  }
}

export function getNextWorkflowStage(current: WorkflowStage): WorkflowStage | null {
  const idx = WORKFLOW_STAGES.indexOf(current);
  if (idx === -1 || idx >= WORKFLOW_STAGES.length - 1) return null;
  return WORKFLOW_STAGES[idx + 1];
}

export interface DashboardMetrics {
  vehiculosEnTaller: number;
  ordenesAbiertas: number;
  reparacionesEnCurso: number;
  listosParaEntregar: number;
  citasHoy: number;
  facturacionMensual: number;
  cobrosPendientes: number;
  stockBajoCount: number;
}

export function calculateDashboardMetrics(params: {
  workOrders: WorkOrder[];
  appointments: Appointment[];
  invoices: Invoice[];
  products: Product[];
  todayIso: string;
}): DashboardMetrics {
  const { workOrders, appointments, invoices, products, todayIso } = params;
  const currentMonthPrefix = todayIso.slice(0, 7);

  const activeStatuses: WorkOrderStatus[] = [
    'Recibida',
    'En diagnóstico',
    'Presupuesto pendiente',
    'En reparación',
    'Terminada',
  ];
  const openOrders = workOrders.filter((o) => activeStatuses.includes(o.estado));
  const uniqueVehiclesInShop = new Set(openOrders.map((o) => o.vehicleId));

  const reparacionesEnCurso = workOrders.filter((o) => o.estado === 'En reparación').length;
  const listosParaEntregar = workOrders.filter((o) => o.estado === 'Terminada').length;
  const citasHoy = appointments.filter(
    (a) => a.fecha === todayIso && a.estado !== 'Cancelada'
  ).length;

  const facturacionMensual = round2(
    invoices
      .filter((inv) => inv.estado !== 'Anulada' && inv.fechaEmision.startsWith(currentMonthPrefix))
      .reduce(
        (sum, inv) =>
          sum +
          calculateDocumentTotals(inv.lineas, inv.descuentoPorcentaje, inv.impuestoPorcentaje)
            .total,
        0
      )
  );

  const cobrosPendientes = round2(
    invoices.reduce((sum, inv) => sum + calculateInvoicePendingAmount(inv), 0)
  );

  const stockBajoCount = products.filter((p) => p.stock <= p.stockMinimo).length;

  return {
    vehiculosEnTaller: uniqueVehiclesInShop.size,
    ordenesAbiertas: openOrders.length,
    reparacionesEnCurso,
    listosParaEntregar,
    citasHoy,
    facturacionMensual,
    cobrosPendientes,
    stockBajoCount,
  };
}

export interface StatusCountItem {
  estado: WorkOrderStatus;
  cantidad: number;
}

export function calculateOrdersByStatus(workOrders: WorkOrder[]): StatusCountItem[] {
  const orderList: WorkOrderStatus[] = [
    'Recibida',
    'En diagnóstico',
    'Presupuesto pendiente',
    'En reparación',
    'Terminada',
    'Entregada',
    'Cancelada',
  ];
  const counts = new Map<WorkOrderStatus, number>();
  for (const s of orderList) counts.set(s, 0);
  for (const o of workOrders) {
    counts.set(o.estado, (counts.get(o.estado) ?? 0) + 1);
  }
  return orderList
    .map((estado) => ({ estado, cantidad: counts.get(estado) ?? 0 }))
    .filter((i) => i.cantidad > 0 || i.estado !== 'Cancelada');
}

export interface MechanicPerformanceItem {
  id: string;
  nombre: string;
  nombreCorto: string;
  asignadas: number;
  pendientes: number;
  terminadas: number;
  productividad: number;
  horasTrabajadas: number;
}

export function calculateMechanicPerformance(
  mechanics: Mechanic[],
  workOrders: WorkOrder[]
): MechanicPerformanceItem[] {
  return mechanics.map((m) => {
    const assigned = workOrders.filter(
      (o) => (o.mecanicoId === m.id || o.mecanicosParticipantes.includes(m.id)) && o.estado !== 'Cancelada'
    );
    const terminadas = assigned.filter((o) => o.estado === 'Terminada' || o.estado === 'Entregada').length;
    const pendientes = assigned.filter(
      (o) =>
        o.estado === 'Recibida' ||
        o.estado === 'En diagnóstico' ||
        o.estado === 'Presupuesto pendiente' ||
        o.estado === 'En reparación'
    ).length;
    const pct =
      m.horasMesObjetivo > 0
        ? Math.min(125, Math.round((m.horasTrabajadasMes / m.horasMesObjetivo) * 100))
        : 0;
    return {
      id: m.id,
      nombre: `${m.nombre} ${m.apellidos}`,
      nombreCorto: `${m.nombre} ${m.apellidos.charAt(0)}.`,
      asignadas: assigned.length,
      pendientes,
      terminadas,
      productividad: pct,
      horasTrabajadas: m.horasTrabajadasMes,
    };
  });
}

export interface MonthlyRevenuePoint {
  mes: string;
  mesKey: string;
  ingresos: number;
  cobrado: number;
  facturas: number;
}

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function calculateMonthlyRevenue(
  invoices: Invoice[],
  referenceDate: Date = new Date(),
  monthsCount = 6
): MonthlyRevenuePoint[] {
  const points: MonthlyRevenuePoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTH_LABELS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
    const monthInvoices = invoices.filter(
      (inv) => inv.estado !== 'Anulada' && inv.fechaEmision.startsWith(key)
    );
    const ingresos = round2(
      monthInvoices.reduce(
        (sum, inv) =>
          sum +
          calculateDocumentTotals(inv.lineas, inv.descuentoPorcentaje, inv.impuestoPorcentaje)
            .total,
        0
      )
    );
    const cobrado = round2(
      monthInvoices.reduce((sum, inv) => sum + calculateInvoicePaidAmount(inv), 0)
    );
    points.push({
      mes: label,
      mesKey: key,
      ingresos,
      cobrado,
      facturas: monthInvoices.length,
    });
  }
  return points;
}

export function calculateQuoteTotal(quote: Pick<Quote, 'lineas' | 'descuentoPorcentaje' | 'impuestoPorcentaje'>): number {
  return calculateDocumentTotals(quote.lineas, quote.descuentoPorcentaje, quote.impuestoPorcentaje).total;
}

export function getLowStockProducts(products: Product[]): Product[] {
  return products
    .filter((p) => p.stock <= p.stockMinimo)
    .sort((a, b) => a.stock - a.stockMinimo - (b.stock - b.stockMinimo));
}

export const MECHANIC_ALLOWED_STATUSES: WorkOrderStatus[] = [
  'Recibida',
  'En diagnóstico',
  'Presupuesto pendiente',
  'En reparación',
  'Terminada',
];

export function canMechanicSetStatus(status: WorkOrderStatus): boolean {
  return MECHANIC_ALLOWED_STATUSES.includes(status);
}

export function isOrderAssignedToMechanic(order: Pick<WorkOrder, 'mecanicoId' | 'mecanicosParticipantes'>, mechanicId: string): boolean {
  return order.mecanicoId === mechanicId || order.mecanicosParticipantes.includes(mechanicId);
}

export function getOrdersForMechanic(workOrders: WorkOrder[], mechanicId: string): WorkOrder[] {
  return workOrders.filter((o) => isOrderAssignedToMechanic(o, mechanicId));
}

export function getAppointmentsForMechanic(
  appointments: Appointment[],
  mechanicId: string,
  fromDateIso?: string
): Appointment[] {
  return appointments
    .filter((a) => a.mecanicoId === mechanicId && a.estado !== 'Cancelada')
    .filter((a) => (!fromDateIso ? true : a.fecha >= fromDateIso))
    .sort((a, b) => `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`));
}

export function getOrderEstimatedHours(order: Pick<WorkOrder, 'tareas' | 'tiempoEstimadoHoras'>): number {
  if (typeof order.tiempoEstimadoHoras === 'number' && order.tiempoEstimadoHoras > 0) {
    return round2(order.tiempoEstimadoHoras);
  }
  const taskHours = order.tareas.reduce((sum, t) => sum + t.horas, 0);
  return round2(taskHours > 0 ? taskHours : 1.5);
}

export function getOrderLoggedHours(order: Pick<WorkOrder, 'registrosTiempo'>): number {
  return round2((order.registrosTiempo ?? []).reduce((sum, r) => sum + r.horas, 0));
}

export interface MechanicPortalStats {
  asignadas: number;
  pendientes: number;
  enCurso: number;
  terminadas: number;
  productividad: number;
  horasTrabajadas: number;
  horasObjetivo: number;
}

export function calculateMechanicPortalStats(
  mechanic: Mechanic,
  workOrders: WorkOrder[]
): MechanicPortalStats {
  const assigned = getOrdersForMechanic(workOrders, mechanic.id).filter((o) => o.estado !== 'Cancelada');
  const pendientes = assigned.filter(
    (o) => o.estado === 'Recibida' || o.estado === 'En diagnóstico' || o.estado === 'Presupuesto pendiente'
  ).length;
  const enCurso = assigned.filter((o) => o.estado === 'En reparación').length;
  const terminadas = assigned.filter((o) => o.estado === 'Terminada' || o.estado === 'Entregada').length;
  const productividad =
    mechanic.horasMesObjetivo > 0
      ? Math.min(125, Math.round((mechanic.horasTrabajadasMes / mechanic.horasMesObjetivo) * 100))
      : 0;

  return {
    asignadas: assigned.length,
    pendientes,
    enCurso,
    terminadas,
    productividad,
    horasTrabajadas: round2(mechanic.horasTrabajadasMes),
    horasObjetivo: mechanic.horasMesObjetivo,
  };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}
