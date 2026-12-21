export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'MXN';
export type LanguageCode = 'es' | 'en';

export type RouteKey =
  | 'dashboard'
  | 'agenda'
  | 'ordenes'
  | 'orden-detalle'
  | 'clientes'
  | 'vehiculos'
  | 'mecanicos'
  | 'inventario'
  | 'servicios'
  | 'presupuestos'
  | 'facturas'
  | 'informes'
  | 'configuracion';

export type ClientType = 'particular' | 'empresa';

export interface Client {
  id: string;
  tipo: ClientType;
  nombre: string;
  apellidos: string;
  documentoFiscal: string;
  telefono: string;
  email: string;
  direccion: string;
  ciudad: string;
  fechaRegistro: string; // ISO date
  notas?: string;
}

export type FuelType = 'Gasolina' | 'Diésel' | 'Híbrido' | 'Eléctrico' | 'GLP';

export interface Vehicle {
  id: string;
  clientId: string;
  matricula: string;
  marca: string;
  modelo: string;
  anio: number;
  vin: string;
  combustible: FuelType;
  kilometraje: number;
  color: string;
  fechaUltimaRevision?: string;
  observaciones?: string;
}

export type Specialty =
  | 'Mecánica general'
  | 'Electricidad'
  | 'Electrónica y diagnóstico'
  | 'Chapa'
  | 'Pintura'
  | 'Neumáticos'
  | 'Aire acondicionado';

export type MechanicLevel = 'Junior' | 'Oficial 2ª' | 'Oficial 1ª' | 'Especialista' | 'Jefe de taller';

export type MechanicAvailability = 'Disponible' | 'Ocupado' | 'En pausa' | 'Ausente';

export interface Mechanic {
  id: string;
  nombre: string;
  apellidos: string;
  email: string;
  telefono: string;
  avatarUrl?: string;
  especialidades: Specialty[];
  nivel: MechanicLevel;
  disponibilidad: MechanicAvailability;
  fechaIngreso: string;
  tarifaHora: number;
  horasMesObjetivo: number;
  horasTrabajadasMes: number;
}

export type ServiceCategory =
  | 'Mecánica general'
  | 'Electricidad'
  | 'Electrónica'
  | 'Chapa'
  | 'Pintura'
  | 'Neumáticos'
  | 'Mantenimiento preventivo'
  | 'Climatización';

export interface ServiceItem {
  id: string;
  codigo: string;
  nombre: string;
  categoria: ServiceCategory;
  descripcion: string;
  duracionMinutos: number;
  precioBase: number;
  especialidadRequerida: Specialty;
}

export interface Supplier {
  id: string;
  nombre: string;
  cif: string;
  contacto: string;
  telefono: string;
  email: string;
  categoria: string;
  ciudad: string;
  plazoEntregaDias: number;
}

export interface Product {
  id: string;
  sku: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  marca: string;
  stock: number;
  stockMinimo: number;
  precioCompra: number;
  precioVenta: number;
  supplierId: string;
  ubicacion: string;
}

export type InventoryMovementType = 'entrada' | 'salida' | 'ajuste';

export interface InventoryMovement {
  id: string;
  productId: string;
  tipo: InventoryMovementType;
  cantidad: number;
  stockAnterior: number;
  stockNuevo: number;
  motivo: string;
  referencia?: string;
  fecha: string;
  responsable: string;
}

export type WorkOrderStatus =
  | 'Recibida'
  | 'En diagnóstico'
  | 'Presupuesto pendiente'
  | 'En reparación'
  | 'Terminada'
  | 'Entregada'
  | 'Cancelada';

export type WorkflowStage =
  | 'Recepción'
  | 'Diagnóstico'
  | 'Presupuesto'
  | 'Aprobación'
  | 'Asignación'
  | 'Reparación'
  | 'Control de calidad'
  | 'Terminación'
  | 'Facturación'
  | 'Entrega';

export const WORKFLOW_STAGES: WorkflowStage[] = [
  'Recepción',
  'Diagnóstico',
  'Presupuesto',
  'Aprobación',
  'Asignación',
  'Reparación',
  'Control de calidad',
  'Terminación',
  'Facturación',
  'Entrega',
];

export type Priority = 'Baja' | 'Media' | 'Alta' | 'Urgente';

export interface WorkOrderTask {
  id: string;
  serviceId?: string;
  descripcion: string;
  especialidad: Specialty;
  mecanicoId?: string;
  horas: number;
  tarifaHora: number;
  completada: boolean;
}

export interface WorkOrderPart {
  id: string;
  productId?: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
}

export interface WorkOrderExternalService {
  id: string;
  proveedor: string;
  descripcion: string;
  costo: number;
}

export interface PartRestockRequest {
  id: string;
  productId?: string;
  sku?: string;
  descripcion: string;
  cantidad: number;
  notas?: string;
  fecha: string;
  mecanicoId: string;
  mecanicoNombre: string;
  estado: 'Pendiente' | 'Solicitada' | 'Recibida';
}

export interface MechanicTimeLog {
  id: string;
  mecanicoId: string;
  mecanicoNombre: string;
  horas: number;
  descripcion: string;
  fecha: string;
}

export interface WorkOrderTimelineEvent {
  id: string;
  fecha: string;
  titulo: string;
  descripcion: string;
  usuario: string;
  tipo: 'estado' | 'diagnostico' | 'reparacion' | 'presupuesto' | 'factura' | 'nota' | 'asignacion' | 'calidad';
  ordenNumero?: string;
  accion?: string;
  estadoAnterior?: WorkOrderStatus;
  estadoNuevo?: WorkOrderStatus;
  mecanicoId?: string;
  observacion?: string;
}

export interface WorkOrder {
  id: string;
  numero: string;
  clientId: string;
  vehicleId: string;
  fechaRecepcion: string;
  fechaEntregaEstimada: string;
  fechaEntregaReal?: string;
  prioridad: Priority;
  mecanicoId: string;
  mecanicosParticipantes: string[];
  estado: WorkOrderStatus;
  etapaActual: WorkflowStage;
  especialidadPrincipal: Specialty;
  tiempoEstimadoHoras?: number;

  // Recepción
  kilometraje: number;
  nivelCombustible: number; // 0-100
  estadoExterior: string;
  accesoriosEntregados: string[];
  problemaReportado: string;
  observacionesRecepcion: string;

  // Diagnóstico
  sintomas: string;
  averias: string[];
  diagnosticoTecnico: string;
  recomendaciones: string;

  // Reparación
  tareas: WorkOrderTask[];
  repuestos: WorkOrderPart[];
  serviciosExternos: WorkOrderExternalService[];
  solicitudesReposicion?: PartRestockRequest[];
  registrosTiempo?: MechanicTimeLog[];
  notasControlCalidad?: string;

  // Costos
  descuentoPorcentaje: number;
  impuestoPorcentaje: number;

  // Timeline
  timeline: WorkOrderTimelineEvent[];
}

export type AppointmentStatus =
  | 'Pendiente de confirmación'
  | 'Confirmada'
  | 'Reprogramada'
  | 'En recepción'
  | 'En servicio'
  | 'Completada'
  | 'Atendida'
  | 'Cancelada';

export type AppointmentOrigin = 'interno' | 'portal';

export type PublicVehicleType = 'Turismo' | 'SUV' | 'Furgoneta' | 'Eléctrico / Híbrido' | 'Motocicleta';

export interface AppointmentClientRequest {
  tipo: 'cancelacion' | 'reprogramacion';
  motivo?: string;
  fechaSugerida?: string;
  horaSugerida?: string;
  creadaEn: string;
}

export interface Appointment {
  id: string;
  clientId: string;
  vehicleId: string;
  mecanicoId: string;
  serviceId: string;
  serviceIds?: string[];
  fecha: string; // YYYY-MM-DD
  horaInicio: string; // HH:mm
  duracionMinutos: number;
  estado: AppointmentStatus;
  motivo: string;
  notas?: string;
  codigoReserva?: string;
  origen?: AppointmentOrigin;
  notasCliente?: string;
  tipoVehiculo?: PublicVehicleType;
  kilometrajeAprox?: number;
  precioOrientativo?: number;
  solicitudCliente?: AppointmentClientRequest;
}

export type QuoteStatus = 'Borrador' | 'Enviado' | 'Aprobado' | 'Rechazado' | 'Expirado';

export type LineItemKind = 'servicio' | 'mano_obra' | 'repuesto' | 'externo';

export interface DocumentLine {
  id: string;
  tipo: LineItemKind;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Quote {
  id: string;
  numero: string;
  workOrderId?: string;
  clientId: string;
  vehicleId: string;
  fecha: string;
  validoHasta: string;
  estado: QuoteStatus;
  lineas: DocumentLine[];
  descuentoPorcentaje: number;
  impuestoPorcentaje: number;
  notas?: string;
}

export type InvoiceStatus = 'Pendiente' | 'Parcial' | 'Pagada' | 'Vencida' | 'Anulada';

export type PaymentMethod = 'Tarjeta' | 'Transferencia' | 'Efectivo' | 'Financiación';

export interface PaymentRecord {
  id: string;
  fecha: string;
  importe: number;
  metodo: PaymentMethod;
  referencia?: string;
  notas?: string;
}

export interface Invoice {
  id: string;
  numero: string;
  workOrderId?: string;
  clientId: string;
  vehicleId: string;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: InvoiceStatus;
  lineas: DocumentLine[];
  descuentoPorcentaje: number;
  impuestoPorcentaje: number;
  pagos: PaymentRecord[];
  notas?: string;
}

export interface NotificationItem {
  id: string;
  titulo: string;
  mensaje: string;
  fecha: string;
  leida: boolean;
  tipo: 'info' | 'warning' | 'danger' | 'success';
  route?: RouteKey;
  targetId?: string;
}

export interface PublicPortalConfig {
  diasLaborales: number[]; // 0=Dom..6=Sáb
  horaAperturaSemana: string; // HH:mm
  horaCierreSemana: string; // HH:mm
  horaAperturaSabado: string; // HH:mm
  horaCierreSabado: string; // HH:mm
  intervaloSlotsMin: number;
  capacidadSimultanea: number;
  festivos: string[]; // YYYY-MM-DD[]
  horasAntelacionCancelacion: number;
  diasMaximosReserva: number;
}

export interface WorkshopConfig {
  nombre: string;
  razonSocial: string;
  cif: string;
  telefono: string;
  email: string;
  direccion: string;
  ciudad: string;
  codigoPostal: string;
  web: string;
  idioma: LanguageCode;
  moneda: CurrencyCode;
  impuestoPorDefecto: number;
  tarifaHoraPorDefecto: number;
  horario: string;
  densidadCompacta: boolean;
  sidebarContraida: boolean;
  prefijoOrden: string;
  prefijoPresupuesto: string;
  prefijoFactura: string;
  notaPieDocumentos: string;
  portalConfig?: PublicPortalConfig;
}

export interface WorkshopDataset {
  version: number;
  config: WorkshopConfig;
  clients: Client[];
  vehicles: Vehicle[];
  mechanics: Mechanic[];
  services: ServiceItem[];
  suppliers: Supplier[];
  products: Product[];
  inventoryMovements: InventoryMovement[];
  workOrders: WorkOrder[];
  appointments: Appointment[];
  quotes: Quote[];
  invoices: Invoice[];
  notifications: NotificationItem[];
}
