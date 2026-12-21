import { create } from 'zustand';
import { toast } from 'sonner';
import type {
  Appointment,
  Client,
  DocumentLine,
  InventoryMovement,
  Invoice,
  LanguageCode,
  Mechanic,
  MechanicTimeLog,
  NotificationItem,
  PartRestockRequest,
  PaymentRecord,
  Product,
  Quote,
  QuoteStatus,
  RouteKey,
  ServiceItem,
  Vehicle,
  WorkOrder,
  WorkOrderExternalService,
  WorkOrderPart,
  WorkOrderStatus,
  WorkOrderTask,
  WorkOrderTimelineEvent,
  WorkflowStage,
  WorkshopConfig,
  WorkshopDataset,
} from '../models/types';
import { workshopRepository } from '../repositories/storage';
import { createSeedDataset } from '../data/seed';
import {
  calculateDocumentTotals,
  canMechanicSetStatus,
  deriveInvoiceStatus,
  isOrderAssignedToMechanic,
  stageToDefaultStatus,
  statusToDefaultStage,
} from '../utils/calculations';
import {
  calculateServicesSummary,
  canCancelDirectly,
  findMatchingClient,
  findMatchingVehicle,
  generateReservationCode,
  getEffectivePortalConfig,
  isSlotAvailable,
} from '../utils/booking';
import { toInputDate } from '../utils/format';

const MECHANIC_SESSION_KEY = 'autoworkshop_pro_mechanic_session_v1';

function loadMechanicSessionId(): string | null {
  try {
    return window.localStorage.getItem(MECHANIC_SESSION_KEY);
  } catch {
    return null;
  }
}

function saveMechanicSessionId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(MECHANIC_SESSION_KEY, id);
    else window.localStorage.removeItem(MECHANIC_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIsoDateTime(): string {
  const d = new Date();
  return `${toInputDate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
}

interface WorkshopState extends WorkshopDataset {
  route: RouteKey;
  selectedOrderId: string | null;
  selectedClientId: string | null;
  selectedVehicleId: string | null;
  mobileSidebarOpen: boolean;
  activeMechanicId: string | null;
  portalOrderId: string | null;

  // Navigation
  navigate: (route: RouteKey, targetId?: string) => void;
  setMobileSidebarOpen: (open: boolean) => void;

  // Mechanic portal session
  loginAsMechanic: (mechanicId: string) => void;
  logoutMechanic: () => void;
  setPortalOrderId: (orderId: string | null) => void;

  // Config & Language
  setLanguage: (lang: LanguageCode) => void;
  updateConfig: (partial: Partial<WorkshopConfig>) => void;
  toggleSidebarCollapsed: () => void;
  resetDemoData: () => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Clients
  addClient: (data: Omit<Client, 'id' | 'fechaRegistro'>) => Client;
  updateClient: (id: string, data: Partial<Omit<Client, 'id'>>) => void;
  deleteClient: (id: string) => void;

  // Vehicles
  addVehicle: (data: Omit<Vehicle, 'id'>) => Vehicle;
  updateVehicle: (id: string, data: Partial<Omit<Vehicle, 'id'>>) => void;
  deleteVehicle: (id: string) => void;

  // Mechanics
  addMechanic: (data: Omit<Mechanic, 'id'>) => Mechanic;
  updateMechanic: (id: string, data: Partial<Omit<Mechanic, 'id'>>) => void;
  deleteMechanic: (id: string) => void;

  // Services
  addService: (data: Omit<ServiceItem, 'id'>) => ServiceItem;
  updateService: (id: string, data: Partial<Omit<ServiceItem, 'id'>>) => void;
  deleteService: (id: string) => void;

  // Inventory
  addProduct: (data: Omit<Product, 'id'>) => Product;
  updateProduct: (id: string, data: Partial<Omit<Product, 'id'>>) => void;
  deleteProduct: (id: string) => void;
  registerStockMovement: (params: {
    productId: string;
    tipo: InventoryMovement['tipo'];
    cantidad: number;
    motivo: string;
    referencia?: string;
    responsable?: string;
  }) => void;

  // Work Orders
  addWorkOrder: (data: {
    clientId: string;
    vehicleId: string;
    mecanicoId: string;
    prioridad: WorkOrder['prioridad'];
    especialidadPrincipal: WorkOrder['especialidadPrincipal'];
    fechaEntregaEstimada: string;
    kilometraje: number;
    nivelCombustible: number;
    estadoExterior: string;
    problemaReportado: string;
    observacionesRecepcion: string;
    accesoriosEntregados?: string[];
  }) => WorkOrder;
  updateWorkOrder: (id: string, partial: Partial<Omit<WorkOrder, 'id' | 'numero'>>) => void;
  reassignWorkOrderMechanics: (
    orderId: string,
    leadMechanicId: string,
    participantIds: string[],
    observacion?: string
  ) => void;
  setWorkOrderStatus: (id: string, status: WorkOrderStatus) => void;
  setWorkOrderStage: (id: string, stage: WorkflowStage) => void;
  addWorkOrderTask: (orderId: string, task: Omit<WorkOrderTask, 'id'>) => void;
  toggleWorkOrderTask: (orderId: string, taskId: string) => void;
  removeWorkOrderTask: (orderId: string, taskId: string) => void;
  addWorkOrderPart: (orderId: string, part: Omit<WorkOrderPart, 'id'>) => void;
  removeWorkOrderPart: (orderId: string, partId: string) => void;
  addWorkOrderExternal: (orderId: string, ext: Omit<WorkOrderExternalService, 'id'>) => void;
  removeWorkOrderExternal: (orderId: string, extId: string) => void;
  addWorkOrderNote: (orderId: string, nota: string) => void;
  deleteWorkOrder: (id: string) => void;
  updateRestockRequestStatus: (
    orderId: string,
    requestId: string,
    estado: PartRestockRequest['estado']
  ) => void;

  // Mechanic portal operational actions (scoped to assigned orders, never admin operations)
  mechanicUpdateOrderStatus: (
    orderId: string,
    mechanicId: string,
    nextStatus: WorkOrderStatus,
    opts?: { stage?: WorkflowStage; observacion?: string; accion?: string }
  ) => boolean;
  mechanicAddObservation: (orderId: string, mechanicId: string, observacion: string) => boolean;
  mechanicSaveDiagnosis: (
    orderId: string,
    mechanicId: string,
    data: { sintomas?: string; diagnosticoTecnico?: string; recomendaciones?: string; averias?: string[] },
    observacion?: string
  ) => boolean;
  mechanicAddTask: (
    orderId: string,
    mechanicId: string,
    descripcion: string,
    horas: number,
    completada?: boolean
  ) => boolean;
  mechanicToggleTask: (orderId: string, mechanicId: string, taskId: string) => boolean;
  mechanicAddPart: (
    orderId: string,
    mechanicId: string,
    productId: string,
    cantidad: number
  ) => boolean;
  mechanicRequestRestock: (
    orderId: string,
    mechanicId: string,
    params: { productId?: string; descripcion: string; cantidad: number; notas?: string }
  ) => boolean;
  mechanicLogTime: (
    orderId: string,
    mechanicId: string,
    horas: number,
    descripcion: string
  ) => boolean;
  mechanicSaveQualityNotes: (
    orderId: string,
    mechanicId: string,
    notas: string,
    markReady?: boolean
  ) => boolean;

  // Appointments & Public Reservations
  addAppointment: (data: Omit<Appointment, 'id'>) => Appointment;
  updateAppointment: (id: string, partial: Partial<Omit<Appointment, 'id'>>) => void;
  cancelAppointment: (id: string) => void;
  deleteAppointment: (id: string) => void;
  createPublicReservation: (input: {
    serviceIds: string[];
    vehicle: {
      marca: string;
      modelo: string;
      anio: number;
      matricula?: string;
      tipoVehiculo: NonNullable<Appointment['tipoVehiculo']>;
      kilometrajeAprox?: number;
    };
    client: {
      nombreCompleto: string;
      telefono: string;
      email: string;
      observaciones?: string;
    };
    fecha: string;
    horaInicio: string;
  }) => { ok: true; appointment: Appointment } | { ok: false; error: string };
  clientCancelReservation: (params: {
    appointmentId: string;
    motivo?: string;
  }) => { ok: true; mode: 'cancelled' | 'requested' } | { ok: false; error: string };
  clientRequestReschedule: (params: {
    appointmentId: string;
    fecha: string;
    horaInicio: string;
    motivo?: string;
  }) => { ok: true; appointment: Appointment } | { ok: false; error: string };
  resolveClientRequest: (appointmentId: string, accept: boolean) => void;

  // Quotes
  addQuote: (data: Omit<Quote, 'id' | 'numero'>) => Quote;
  createQuoteFromOrder: (orderId: string) => Quote | null;
  updateQuote: (id: string, partial: Partial<Omit<Quote, 'id' | 'numero'>>) => void;
  setQuoteStatus: (id: string, status: QuoteStatus) => void;
  deleteQuote: (id: string) => void;

  // Invoices
  addInvoice: (data: Omit<Invoice, 'id' | 'numero' | 'estado' | 'pagos'>) => Invoice;
  createInvoiceFromOrder: (orderId: string) => Invoice | null;
  recordInvoicePayment: (invoiceId: string, payment: Omit<PaymentRecord, 'id'>) => void;
  voidInvoice: (invoiceId: string) => void;
  deleteInvoice: (invoiceId: string) => void;
}

function extractDataset(state: WorkshopState): WorkshopDataset {
  return {
    version: state.version,
    config: state.config,
    clients: state.clients,
    vehicles: state.vehicles,
    mechanics: state.mechanics,
    services: state.services,
    suppliers: state.suppliers,
    products: state.products,
    inventoryMovements: state.inventoryMovements,
    workOrders: state.workOrders,
    appointments: state.appointments,
    quotes: state.quotes,
    invoices: state.invoices,
    notifications: state.notifications,
  };
}

function persist(state: WorkshopState) {
  workshopRepository.save(extractDataset(state));
}

const initialDataset = workshopRepository.load() ?? createSeedDataset();
if (!workshopRepository.load()) {
  workshopRepository.save(initialDataset);
}

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  ...initialDataset,
  route: 'dashboard',
  selectedOrderId: null,
  selectedClientId: null,
  selectedVehicleId: null,
  mobileSidebarOpen: false,
  activeMechanicId: (() => {
    const saved = loadMechanicSessionId();
    return saved && initialDataset.mechanics.some((m) => m.id === saved) ? saved : null;
  })(),
  portalOrderId: null,

  navigate: (route, targetId) => {
    set((s) => ({
      route,
      mobileSidebarOpen: false,
      selectedOrderId: route === 'orden-detalle' ? (targetId ?? s.selectedOrderId) : s.selectedOrderId,
      selectedClientId: route === 'clientes' ? (targetId ?? null) : null,
      selectedVehicleId: route === 'vehiculos' ? (targetId ?? null) : null,
    }));
  },

  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),

  loginAsMechanic: (mechanicId) => {
    const mech = get().mechanics.find((m) => m.id === mechanicId);
    if (!mech) return;
    saveMechanicSessionId(mechanicId);
    set({ activeMechanicId: mechanicId, portalOrderId: null });
    toast.success(
      get().config.idioma === 'en'
        ? `Signed in as ${mech.nombre} ${mech.apellidos}`
        : `Sesión iniciada como ${mech.nombre} ${mech.apellidos}`
    );
  },

  logoutMechanic: () => {
    saveMechanicSessionId(null);
    set({ activeMechanicId: null, portalOrderId: null });
  },

  setPortalOrderId: (orderId) => set({ portalOrderId: orderId }),

  setLanguage: (lang) => {
    set((s) => {
      const next = { ...s, config: { ...s.config, idioma: lang } };
      persist(next);
      return { config: next.config };
    });
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    toast.success(lang === 'en' ? 'Language switched to English' : 'Idioma cambiado a Español');
  },

  updateConfig: (partial) => {
    set((s) => {
      const nextConfig = { ...s.config, ...partial };
      const next = { ...s, config: nextConfig };
      persist(next);
      return { config: nextConfig };
    });
    if (partial.idioma && typeof document !== 'undefined') {
      document.documentElement.lang = partial.idioma;
    }
  },

  toggleSidebarCollapsed: () => {
    set((s) => {
      const nextConfig = { ...s.config, sidebarContraida: !s.config.sidebarContraida };
      const next = { ...s, config: nextConfig };
      persist(next);
      return { config: nextConfig };
    });
  },

  resetDemoData: () => {
    workshopRepository.clear();
    saveMechanicSessionId(null);
    const fresh = createSeedDataset();
    workshopRepository.save(fresh);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = fresh.config.idioma;
    }
    set({
      ...fresh,
      route: 'dashboard',
      selectedOrderId: null,
      selectedClientId: null,
      selectedVehicleId: null,
      mobileSidebarOpen: false,
      activeMechanicId: null,
      portalOrderId: null,
    });
    toast.success(
      fresh.config.idioma === 'en'
        ? 'Original demo dataset restored'
        : 'Datos originales restaurados correctamente'
    );
  },

  markNotificationRead: (id) => {
    set((s) => {
      const notifications = s.notifications.map((n) => (n.id === id ? { ...n, leida: true } : n));
      const next = { ...s, notifications };
      persist(next);
      return { notifications };
    });
  },

  markAllNotificationsRead: () => {
    set((s) => {
      const notifications = s.notifications.map((n) => ({ ...n, leida: true }));
      const next = { ...s, notifications };
      persist(next);
      return { notifications };
    });
  },

  addClient: (data) => {
    const client: Client = { ...data, id: uid('cli'), fechaRegistro: toInputDate() };
    set((s) => {
      const clients = [client, ...s.clients];
      persist({ ...s, clients });
      return { clients };
    });
    toast.success(get().config.idioma === 'en' ? 'Client created' : 'Cliente registrado');
    return client;
  },

  updateClient: (id, data) => {
    set((s) => {
      const clients = s.clients.map((c) => (c.id === id ? { ...c, ...data } : c));
      persist({ ...s, clients });
      return { clients };
    });
    toast.success(get().config.idioma === 'en' ? 'Client updated' : 'Cliente actualizado');
  },

  deleteClient: (id) => {
    set((s) => {
      const clients = s.clients.filter((c) => c.id !== id);
      persist({ ...s, clients });
      return { clients };
    });
    toast.success(get().config.idioma === 'en' ? 'Client deleted' : 'Cliente eliminado');
  },

  addVehicle: (data) => {
    const vehicle: Vehicle = { ...data, id: uid('veh'), matricula: data.matricula.toUpperCase() };
    set((s) => {
      const vehicles = [vehicle, ...s.vehicles];
      persist({ ...s, vehicles });
      return { vehicles };
    });
    toast.success(get().config.idioma === 'en' ? 'Vehicle added' : 'Vehículo registrado');
    return vehicle;
  },

  updateVehicle: (id, data) => {
    set((s) => {
      const vehicles = s.vehicles.map((v) =>
        v.id === id ? { ...v, ...data, ...(data.matricula ? { matricula: data.matricula.toUpperCase() } : {}) } : v
      );
      persist({ ...s, vehicles });
      return { vehicles };
    });
    toast.success(get().config.idioma === 'en' ? 'Vehicle updated' : 'Vehículo actualizado');
  },

  deleteVehicle: (id) => {
    set((s) => {
      const vehicles = s.vehicles.filter((v) => v.id !== id);
      persist({ ...s, vehicles });
      return { vehicles };
    });
    toast.success(get().config.idioma === 'en' ? 'Vehicle deleted' : 'Vehículo eliminado');
  },

  addMechanic: (data) => {
    const mechanic: Mechanic = { ...data, id: uid('mec') };
    set((s) => {
      const mechanics = [...s.mechanics, mechanic];
      persist({ ...s, mechanics });
      return { mechanics };
    });
    toast.success(get().config.idioma === 'en' ? 'Mechanic added' : 'Mecánico añadido');
    return mechanic;
  },

  updateMechanic: (id, data) => {
    set((s) => {
      const mechanics = s.mechanics.map((m) => (m.id === id ? { ...m, ...data } : m));
      persist({ ...s, mechanics });
      return { mechanics };
    });
    toast.success(get().config.idioma === 'en' ? 'Mechanic updated' : 'Perfil actualizado');
  },

  deleteMechanic: (id) => {
    set((s) => {
      const mechanics = s.mechanics.filter((m) => m.id !== id);
      persist({ ...s, mechanics });
      return { mechanics };
    });
    toast.success(get().config.idioma === 'en' ? 'Mechanic removed' : 'Mecánico eliminado');
  },

  addService: (data) => {
    const service: ServiceItem = { ...data, id: uid('srv') };
    set((s) => {
      const services = [service, ...s.services];
      persist({ ...s, services });
      return { services };
    });
    toast.success(get().config.idioma === 'en' ? 'Service created' : 'Servicio creado');
    return service;
  },

  updateService: (id, data) => {
    set((s) => {
      const services = s.services.map((srv) => (srv.id === id ? { ...srv, ...data } : srv));
      persist({ ...s, services });
      return { services };
    });
    toast.success(get().config.idioma === 'en' ? 'Service updated' : 'Servicio actualizado');
  },

  deleteService: (id) => {
    set((s) => {
      const services = s.services.filter((srv) => srv.id !== id);
      persist({ ...s, services });
      return { services };
    });
    toast.success(get().config.idioma === 'en' ? 'Service deleted' : 'Servicio eliminado');
  },

  addProduct: (data) => {
    const product: Product = { ...data, id: uid('prd'), sku: data.sku.toUpperCase() };
    set((s) => {
      const products = [product, ...s.products];
      persist({ ...s, products });
      return { products };
    });
    toast.success(get().config.idioma === 'en' ? 'Product added' : 'Producto añadido al inventario');
    return product;
  },

  updateProduct: (id, data) => {
    set((s) => {
      const products = s.products.map((p) => (p.id === id ? { ...p, ...data } : p));
      persist({ ...s, products });
      return { products };
    });
    toast.success(get().config.idioma === 'en' ? 'Product updated' : 'Producto actualizado');
  },

  deleteProduct: (id) => {
    set((s) => {
      const products = s.products.filter((p) => p.id !== id);
      persist({ ...s, products });
      return { products };
    });
    toast.success(get().config.idioma === 'en' ? 'Product deleted' : 'Producto eliminado');
  },

  registerStockMovement: ({ productId, tipo, cantidad, motivo, referencia, responsable }) => {
    set((s) => {
      const prod = s.products.find((p) => p.id === productId);
      if (!prod) return s;
      const stockAnterior = prod.stock;
      let stockNuevo = stockAnterior;
      if (tipo === 'entrada') stockNuevo = stockAnterior + Math.max(0, cantidad);
      else if (tipo === 'salida') stockNuevo = Math.max(0, stockAnterior - Math.max(0, cantidad));
      else stockNuevo = Math.max(0, cantidad);

      const movement: InventoryMovement = {
        id: uid('mov'),
        productId,
        tipo,
        cantidad,
        stockAnterior,
        stockNuevo,
        motivo,
        referencia,
        fecha: nowIsoDateTime(),
        responsable: responsable ?? 'Miguel Vargas',
      };
      const products = s.products.map((p) => (p.id === productId ? { ...p, stock: stockNuevo } : p));
      const inventoryMovements = [movement, ...s.inventoryMovements];
      persist({ ...s, products, inventoryMovements });
      return { products, inventoryMovements };
    });
    toast.success(get().config.idioma === 'en' ? 'Stock movement logged' : 'Movimiento de inventario registrado');
  },

  addWorkOrder: (data) => {
    const state = get();
    const year = new Date().getFullYear();
    const nextSeq = 1001 + state.workOrders.length + Math.floor(Math.random() * 5);
    const numero = `${state.config.prefijoOrden}-${year}-${nextSeq}`;
    const order: WorkOrder = {
      id: uid('ot'),
      numero,
      clientId: data.clientId,
      vehicleId: data.vehicleId,
      fechaRecepcion: toInputDate(),
      fechaEntregaEstimada: data.fechaEntregaEstimada,
      prioridad: data.prioridad,
      mecanicoId: data.mecanicoId,
      mecanicosParticipantes: [data.mecanicoId],
      estado: 'Recibida',
      etapaActual: 'Recepción',
      especialidadPrincipal: data.especialidadPrincipal,
      kilometraje: data.kilometraje,
      nivelCombustible: data.nivelCombustible,
      estadoExterior: data.estadoExterior || 'Sin daños apreciables',
      accesoriosEntregados: data.accesoriosEntregados ?? ['Llave principal', 'Documentación'],
      problemaReportado: data.problemaReportado,
      observacionesRecepcion: data.observacionesRecepcion || '',
      sintomas: '',
      averias: [],
      diagnosticoTecnico: '',
      recomendaciones: '',
      tareas: [],
      repuestos: [],
      serviciosExternos: [],
      descuentoPorcentaje: 0,
      impuestoPorcentaje: state.config.impuestoPorDefecto,
      timeline: [
        {
          id: uid('ev'),
          fecha: nowIsoDateTime(),
          titulo: state.config.idioma === 'en' ? 'Order created at intake' : 'Orden creada en recepción',
          descripcion: data.problemaReportado,
          usuario: 'Miguel Vargas',
          tipo: 'estado',
        },
      ],
    };
    const notifications: NotificationItem[] = [
      {
        id: uid('not'),
        titulo: state.config.idioma === 'en' ? `New order ${numero}` : `Nueva orden ${numero}`,
        mensaje: data.problemaReportado,
        fecha: nowIsoDateTime(),
        leida: false,
        tipo: 'info',
        route: 'orden-detalle',
        targetId: order.id,
      },
      ...state.notifications,
    ];
    set((s) => {
      const workOrders = [order, ...s.workOrders];
      const vehicles = s.vehicles.map((v) =>
        v.id === data.vehicleId ? { ...v, kilometraje: Math.max(v.kilometraje, data.kilometraje) } : v
      );
      persist({ ...s, workOrders, vehicles, notifications });
      return { workOrders, vehicles, notifications };
    });
    toast.success(
      state.config.idioma === 'en' ? `Work order ${numero} created` : `Orden ${numero} creada correctamente`
    );
    return order;
  },

  updateWorkOrder: (id, partial) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) => (o.id === id ? { ...o, ...partial } : o));
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(get().config.idioma === 'en' ? 'Work order updated' : 'Orden actualizada');
  },

  reassignWorkOrderMechanics: (orderId, leadMechanicId, participantIds, observacion) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    if (!order) return;

    const lead = state.mechanics.find((m) => m.id === leadMechanicId);
    if (!lead) return;
    const prevLead = state.mechanics.find((m) => m.id === order.mecanicoId);
    const cleanParticipants = Array.from(new Set([leadMechanicId, ...participantIds.filter((id) => state.mechanics.some((m) => m.id === id))]));
    const participantNames = cleanParticipants
      .map((id) => state.mechanics.find((m) => m.id === id))
      .filter(Boolean)
      .map((m) => `${m!.nombre} ${m!.apellidos}`)
      .join(', ');

    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Mechanic assignment updated' : 'Asignación de mecánicos actualizada',
      descripcion:
        lang === 'en'
          ? `Lead: ${prevLead ? `${prevLead.nombre} ${prevLead.apellidos}` : '—'} → ${lead.nombre} ${lead.apellidos}. Team: ${participantNames}.`
          : `Responsable: ${prevLead ? `${prevLead.nombre} ${prevLead.apellidos}` : '—'} → ${lead.nombre} ${lead.apellidos}. Equipo: ${participantNames}.`,
      usuario: 'Miguel Vargas',
      tipo: 'asignacion',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Assignment updated' : 'Reasignación',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: lead.id,
      observacion: observacion?.trim() || undefined,
    };

    const notifications: NotificationItem[] =
      order.mecanicoId !== lead.id
        ? [
            {
              id: uid('not'),
              titulo:
                lang === 'en'
                  ? `Order ${order.numero} reassigned`
                  : `Orden ${order.numero} reasignada`,
              mensaje:
                lang === 'en'
                  ? `Assigned to ${lead.nombre} ${lead.apellidos}.`
                  : `Asignada a ${lead.nombre} ${lead.apellidos}.`,
              fecha: nowIsoDateTime(),
              leida: false,
              tipo: 'info',
              route: 'orden-detalle',
              targetId: order.id,
            },
            ...state.notifications,
          ]
        : state.notifications;

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              mecanicoId: leadMechanicId,
              mecanicosParticipantes: cleanParticipants,
              timeline: [event, ...o.timeline],
            }
          : o
      );
      persist({ ...s, workOrders, notifications });
      return { workOrders, notifications };
    });
    toast.success(
      lang === 'en' ? 'Mechanic assignment saved' : 'Asignación de mecánicos actualizada'
    );
  },

  setWorkOrderStatus: (id, status) => {
    const lang = get().config.idioma;
    set((s) => {
      const workOrders = s.workOrders.map((o) => {
        if (o.id !== id) return o;
        const etapaActual = statusToDefaultStage(status);
        const event: WorkOrderTimelineEvent = {
          id: uid('ev'),
          fecha: nowIsoDateTime(),
          titulo: lang === 'en' ? `Status changed to ${status}` : `Estado cambiado a ${status}`,
          descripcion:
            lang === 'en'
              ? `Workflow stage updated to ${etapaActual}.`
              : `Etapa del flujo actualizada a ${etapaActual}.`,
          usuario: 'Miguel Vargas',
          tipo: 'estado',
          ordenNumero: o.numero,
          accion: lang === 'en' ? 'Status update' : 'Cambio de estado',
          estadoAnterior: o.estado,
          estadoNuevo: status,
        };
        return {
          ...o,
          estado: status,
          etapaActual,
          fechaEntregaReal: status === 'Entregada' ? toInputDate() : o.fechaEntregaReal,
          timeline: [event, ...o.timeline],
        };
      });
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(lang === 'en' ? 'Order status updated' : 'Estado de la orden actualizado');
  },

  setWorkOrderStage: (id, stage) => {
    const lang = get().config.idioma;
    set((s) => {
      const workOrders = s.workOrders.map((o) => {
        if (o.id !== id) return o;
        const estado = stageToDefaultStatus(stage);
        const event = {
          id: uid('ev'),
          fecha: nowIsoDateTime(),
          titulo: lang === 'en' ? `Stage: ${stage}` : `Etapa: ${stage}`,
          descripcion:
            lang === 'en'
              ? `Order moved to ${stage} (${estado}).`
              : `Orden movida a ${stage} (${estado}).`,
          usuario: 'Miguel Vargas',
          tipo: 'estado' as const,
        };
        return {
          ...o,
          etapaActual: stage,
          estado,
          fechaEntregaReal: estado === 'Entregada' ? toInputDate() : o.fechaEntregaReal,
          timeline: [event, ...o.timeline],
        };
      });
      persist({ ...s, workOrders });
      return { workOrders };
    });
  },

  addWorkOrderTask: (orderId, task) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              tareas: [...o.tareas, { ...task, id: uid('tsk') }],
              timeline: [
                {
                  id: uid('ev'),
                  fecha: nowIsoDateTime(),
                  titulo: s.config.idioma === 'en' ? 'Task added' : 'Tarea añadida',
                  descripcion: task.descripcion,
                  usuario: 'Miguel Vargas',
                  tipo: 'reparacion' as const,
                },
                ...o.timeline,
              ],
            }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(get().config.idioma === 'en' ? 'Task added' : 'Tarea añadida');
  },

  toggleWorkOrderTask: (orderId, taskId) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? { ...o, tareas: o.tareas.map((t) => (t.id === taskId ? { ...t, completada: !t.completada } : t)) }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
  },

  removeWorkOrderTask: (orderId, taskId) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId ? { ...o, tareas: o.tareas.filter((t) => t.id !== taskId) } : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
  },

  addWorkOrderPart: (orderId, part) => {
    set((s) => {
      const order = s.workOrders.find((o) => o.id === orderId);
      if (!order) return s;
      const newPart: WorkOrderPart = { ...part, id: uid('prt') };
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              repuestos: [...o.repuestos, newPart],
              timeline: [
                {
                  id: uid('ev'),
                  fecha: nowIsoDateTime(),
                  titulo: s.config.idioma === 'en' ? 'Part assigned' : 'Repuesto imputado',
                  descripcion: `${part.cantidad}x ${part.descripcion}`,
                  usuario: 'Miguel Vargas',
                  tipo: 'reparacion' as const,
                },
                ...o.timeline,
              ],
            }
          : o
      );

      // Deduct stock if linked to inventory product
      let products = s.products;
      let inventoryMovements = s.inventoryMovements;
      if (part.productId) {
        const invProd = s.products.find((p) => p.id === part.productId);
        if (invProd) {
          const prev = invProd.stock;
          const nextStock = Math.max(0, prev - part.cantidad);
          products = s.products.map((p) => (p.id === part.productId ? { ...p, stock: nextStock } : p));
          inventoryMovements = [
            {
              id: uid('mov'),
              productId: part.productId,
              tipo: 'salida',
              cantidad: part.cantidad,
              stockAnterior: prev,
              stockNuevo: nextStock,
              motivo: `Consumo en ${order.numero}`,
              referencia: order.numero,
              fecha: nowIsoDateTime(),
              responsable: 'Miguel Vargas',
            },
            ...s.inventoryMovements,
          ];
        }
      }

      persist({ ...s, workOrders, products, inventoryMovements });
      return { workOrders, products, inventoryMovements };
    });
    toast.success(get().config.idioma === 'en' ? 'Part added to order' : 'Repuesto añadido y descontado de stock');
  },

  removeWorkOrderPart: (orderId, partId) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId ? { ...o, repuestos: o.repuestos.filter((p) => p.id !== partId) } : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
  },

  addWorkOrderExternal: (orderId, ext) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? { ...o, serviciosExternos: [...o.serviciosExternos, { ...ext, id: uid('ext') }] }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(get().config.idioma === 'en' ? 'External service added' : 'Servicio externo añadido');
  },

  removeWorkOrderExternal: (orderId, extId) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId ? { ...o, serviciosExternos: o.serviciosExternos.filter((e) => e.id !== extId) } : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
  },

  addWorkOrderNote: (orderId, nota) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              timeline: [
                {
                  id: uid('ev'),
                  fecha: nowIsoDateTime(),
                  titulo: s.config.idioma === 'en' ? 'Internal note' : 'Nota técnica',
                  descripcion: nota,
                  usuario: 'Miguel Vargas',
                  tipo: 'nota' as const,
                },
                ...o.timeline,
              ],
            }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(get().config.idioma === 'en' ? 'Note added' : 'Nota registrada');
  },

  deleteWorkOrder: (id) => {
    set((s) => {
      const workOrders = s.workOrders.filter((o) => o.id !== id);
      persist({ ...s, workOrders });
      return {
        workOrders,
        selectedOrderId: s.selectedOrderId === id ? null : s.selectedOrderId,
        portalOrderId: s.portalOrderId === id ? null : s.portalOrderId,
      };
    });
    toast.success(get().config.idioma === 'en' ? 'Work order deleted' : 'Orden eliminada');
  },

  updateRestockRequestStatus: (orderId, requestId, estado) => {
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              solicitudesReposicion: (o.solicitudesReposicion ?? []).map((r) =>
                r.id === requestId ? { ...r, estado } : r
              ),
            }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(
      get().config.idioma === 'en' ? 'Restock request updated' : 'Solicitud de reposición actualizada'
    );
  },

  mechanicUpdateOrderStatus: (orderId, mechanicId, nextStatus, opts) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech) return false;
    if (!isOrderAssignedToMechanic(order, mechanicId)) {
      toast.error(lang === 'en' ? 'Not assigned to this order' : 'No tienes acceso a esta orden');
      return false;
    }
    if (!canMechanicSetStatus(nextStatus)) {
      toast.error(
        lang === 'en'
          ? 'This status requires workshop manager approval'
          : 'Este estado requiere gestión administrativa'
      );
      return false;
    }
    const nextStage = opts?.stage ?? statusToDefaultStage(nextStatus);
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo:
        opts?.accion ||
        (lang === 'en'
          ? `Status updated to ${nextStatus}`
          : `Estado actualizado a ${nextStatus}`),
      descripcion:
        lang === 'en'
          ? `${order.estado} → ${nextStatus} (${nextStage}).`
          : `${order.estado} → ${nextStatus} (${nextStage}).`,
      usuario: mechName,
      tipo: opts?.stage === 'Control de calidad' ? 'calidad' : 'estado',
      ordenNumero: order.numero,
      accion: opts?.accion ?? (lang === 'en' ? 'Operational status update' : 'Actualización de estado'),
      estadoAnterior: order.estado,
      estadoNuevo: nextStatus,
      mecanicoId: mech.id,
      observacion: opts?.observacion?.trim() || undefined,
    };

    const notifications: NotificationItem[] =
      nextStatus === 'Terminada' || opts?.stage === 'Control de calidad'
        ? [
            {
              id: uid('not'),
              titulo:
                nextStatus === 'Terminada'
                  ? `${order.numero} ${lang === 'en' ? 'completed' : 'terminada'}`
                  : `${order.numero} ${lang === 'en' ? 'ready for QC' : 'en control de calidad'}`,
              mensaje: `${mechName}${opts?.observacion?.trim() ? ` · ${opts.observacion.trim()}` : ''}`,
              fecha: nowIsoDateTime(),
              leida: false,
              tipo: 'success',
              route: 'orden-detalle',
              targetId: order.id,
            },
            ...state.notifications,
          ]
        : state.notifications;

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? { ...o, estado: nextStatus, etapaActual: nextStage, timeline: [event, ...o.timeline] }
          : o
      );
      persist({ ...s, workOrders, notifications });
      return { workOrders, notifications };
    });
    toast.success(
      lang === 'en' ? `Order updated to ${nextStatus}` : `Estado actualizado a ${nextStatus}`
    );
    return true;
  },

  mechanicAddObservation: (orderId, mechanicId, observacion) => {
    const state = get();
    const lang = state.config.idioma;
    const text = observacion.trim();
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !text || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Technical observation logged' : 'Observación técnica registrada',
      descripcion: text,
      usuario: mechName,
      tipo: 'nota',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Technical observation' : 'Observación técnica',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
      observacion: text,
    };
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId ? { ...o, timeline: [event, ...o.timeline] } : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(lang === 'en' ? 'Observation saved' : 'Observación técnica guardada');
    return true;
  },

  mechanicSaveDiagnosis: (orderId, mechanicId, data, observacion) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Diagnosis updated' : 'Diagnóstico actualizado',
      descripcion:
        data.diagnosticoTecnico?.trim() ||
        (lang === 'en' ? 'Technical findings recorded.' : 'Hallazgos técnicos registrados.'),
      usuario: mechName,
      tipo: 'diagnostico',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Diagnosis update' : 'Registro de diagnóstico',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
      observacion: observacion?.trim() || undefined,
    };
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              ...(data.sintomas !== undefined ? { sintomas: data.sintomas } : {}),
              ...(data.diagnosticoTecnico !== undefined ? { diagnosticoTecnico: data.diagnosticoTecnico } : {}),
              ...(data.recomendaciones !== undefined ? { recomendaciones: data.recomendaciones } : {}),
              ...(data.averias !== undefined ? { averias: data.averias } : {}),
              timeline: [event, ...o.timeline],
            }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(lang === 'en' ? 'Diagnosis saved' : 'Diagnóstico guardado');
    return true;
  },

  mechanicAddTask: (orderId, mechanicId, descripcion, horas, completada = false) => {
    const state = get();
    const lang = state.config.idioma;
    const desc = descripcion.trim();
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !desc || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const safeHours = Math.max(0.25, Number(horas) || 0.5);
    const task: WorkOrderTask = {
      id: uid('tsk'),
      descripcion: desc,
      especialidad: mech.especialidades[0] ?? order.especialidadPrincipal,
      mecanicoId: mech.id,
      horas: safeHours,
      tarifaHora: mech.tarifaHora,
      completada,
    };
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Task logged by mechanic' : 'Tarea registrada por mecánico',
      descripcion: `${desc} (${safeHours}h)`,
      usuario: mechName,
      tipo: 'reparacion',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Task added' : 'Registro de tarea',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
    };
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId ? { ...o, tareas: [...o.tareas, task], timeline: [event, ...o.timeline] } : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    toast.success(lang === 'en' ? 'Task registered' : 'Tarea registrada');
    return true;
  },

  mechanicToggleTask: (orderId, mechanicId, taskId) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const task = order.tareas.find((t) => t.id === taskId);
    if (!task) return false;
    const nextDone = !task.completada;
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: nextDone
        ? lang === 'en'
          ? 'Task completed'
          : 'Tarea completada'
        : lang === 'en'
          ? 'Task reopened'
          : 'Tarea reabierta',
      descripcion: task.descripcion,
      usuario: mechName,
      tipo: 'reparacion',
      ordenNumero: order.numero,
      accion: nextDone
        ? lang === 'en'
          ? 'Task checked'
          : 'Tarea marcada como hecha'
        : lang === 'en'
          ? 'Task unchecked'
          : 'Tarea desmarcada',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
    };
    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              tareas: o.tareas.map((t) => (t.id === taskId ? { ...t, completada: nextDone } : t)),
              timeline: [event, ...o.timeline],
            }
          : o
      );
      persist({ ...s, workOrders });
      return { workOrders };
    });
    return true;
  },

  mechanicAddPart: (orderId, mechanicId, productId, cantidad) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    const prod = state.products.find((p) => p.id === productId);
    if (!order || !mech || !prod || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const qty = Math.max(1, Math.floor(Number(cantidad) || 1));
    if (prod.stock < qty) {
      toast.error(
        lang === 'en'
          ? `Only ${prod.stock} units available. Submit a restock request.`
          : `Solo hay ${prod.stock} uds. disponibles. Solicita reposición.`
      );
      return false;
    }
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const newPart: WorkOrderPart = {
      id: uid('prt'),
      productId: prod.id,
      sku: prod.sku,
      descripcion: prod.nombre,
      cantidad: qty,
      precioUnitario: prod.precioVenta,
    };
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Part used' : 'Pieza utilizada',
      descripcion: `${qty}× ${prod.nombre} (${prod.sku})`,
      usuario: mechName,
      tipo: 'reparacion',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Part deducted from stock' : 'Consumo de repuesto',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
    };

    const nextStock = Math.max(0, prod.stock - qty);
    const movement: InventoryMovement = {
      id: uid('mov'),
      productId: prod.id,
      tipo: 'salida',
      cantidad: qty,
      stockAnterior: prod.stock,
      stockNuevo: nextStock,
      motivo: `Consumo en ${order.numero}`,
      referencia: order.numero,
      fecha: nowIsoDateTime(),
      responsable: mechName,
    };

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? { ...o, repuestos: [...o.repuestos, newPart], timeline: [event, ...o.timeline] }
          : o
      );
      const products = s.products.map((p) => (p.id === prod.id ? { ...p, stock: nextStock } : p));
      const inventoryMovements = [movement, ...s.inventoryMovements];
      persist({ ...s, workOrders, products, inventoryMovements });
      return { workOrders, products, inventoryMovements };
    });
    toast.success(
      lang === 'en' ? 'Part logged and stock updated' : 'Pieza registrada y stock descontado'
    );
    return true;
  },

  mechanicRequestRestock: (orderId, mechanicId, params) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const prod = params.productId ? state.products.find((p) => p.id === params.productId) : undefined;
    const desc = (params.descripcion || prod?.nombre || '').trim();
    if (!desc) return false;
    const qty = Math.max(1, Math.floor(Number(params.cantidad) || 1));
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const req: PartRestockRequest = {
      id: uid('rst'),
      productId: prod?.id,
      sku: prod?.sku,
      descripcion: desc,
      cantidad: qty,
      notas: params.notas?.trim() || undefined,
      fecha: nowIsoDateTime(),
      mecanicoId: mech.id,
      mecanicoNombre: mechName,
      estado: 'Pendiente',
    };
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Part restock requested' : 'Reposición de pieza solicitada',
      descripcion: `${qty}× ${desc}${prod?.sku ? ` (${prod.sku})` : ''}`,
      usuario: mechName,
      tipo: 'nota',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Restock alert' : 'Aviso de reposición',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
      observacion: params.notas?.trim() || undefined,
    };
    const notification: NotificationItem = {
      id: uid('not'),
      titulo:
        lang === 'en'
          ? `Restock request · ${order.numero}`
          : `Reposición solicitada · ${order.numero}`,
      mensaje: `${qty}× ${desc} (${mechName})`,
      fecha: nowIsoDateTime(),
      leida: false,
      tipo: 'warning',
      route: 'orden-detalle',
      targetId: order.id,
    };

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              solicitudesReposicion: [req, ...(o.solicitudesReposicion ?? [])],
              timeline: [event, ...o.timeline],
            }
          : o
      );
      const notifications = [notification, ...s.notifications];
      persist({ ...s, workOrders, notifications });
      return { workOrders, notifications };
    });
    toast.success(
      lang === 'en' ? 'Restock alert sent to manager' : 'Aviso de reposición enviado al gestor'
    );
    return true;
  },

  mechanicLogTime: (orderId, mechanicId, horas, descripcion) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const safeHours = Math.max(0.25, Math.round((Number(horas) || 0) * 4) / 4);
    const desc = descripcion.trim() || (lang === 'en' ? 'Workshop intervention' : 'Intervención en taller');
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const entry: MechanicTimeLog = {
      id: uid('tim'),
      mecanicoId: mech.id,
      mecanicoNombre: mechName,
      horas: safeHours,
      descripcion: desc,
      fecha: nowIsoDateTime(),
    };
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: lang === 'en' ? 'Work time logged' : 'Tiempo de trabajo registrado',
      descripcion: `${safeHours}h · ${desc}`,
      usuario: mechName,
      tipo: 'reparacion',
      ordenNumero: order.numero,
      accion: lang === 'en' ? 'Time entry' : 'Registro de tiempo',
      estadoAnterior: order.estado,
      estadoNuevo: order.estado,
      mecanicoId: mech.id,
    };

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              registrosTiempo: [entry, ...(o.registrosTiempo ?? [])],
              timeline: [event, ...o.timeline],
            }
          : o
      );
      const mechanics = s.mechanics.map((m) =>
        m.id === mechanicId
          ? { ...m, horasTrabajadasMes: Math.round((m.horasTrabajadasMes + safeHours) * 100) / 100 }
          : m
      );
      persist({ ...s, workOrders, mechanics });
      return { workOrders, mechanics };
    });
    toast.success(
      lang === 'en' ? `${safeHours}h logged` : `${safeHours} h registradas correctamente`
    );
    return true;
  },

  mechanicSaveQualityNotes: (orderId, mechanicId, notas, markReady = false) => {
    const state = get();
    const lang = state.config.idioma;
    const order = state.workOrders.find((o) => o.id === orderId);
    const mech = state.mechanics.find((m) => m.id === mechanicId);
    if (!order || !mech || !isOrderAssignedToMechanic(order, mechanicId)) return false;
    const text = notas.trim();
    const mechName = `${mech.nombre} ${mech.apellidos}`;
    const nextStatus: WorkOrderStatus = markReady ? 'Terminada' : order.estado;
    const nextStage: WorkflowStage = markReady ? 'Terminación' : 'Control de calidad';
    const event: WorkOrderTimelineEvent = {
      id: uid('ev'),
      fecha: nowIsoDateTime(),
      titulo: markReady
        ? lang === 'en'
          ? 'QC notes saved & marked completed'
          : 'Control de calidad y trabajo terminado'
        : lang === 'en'
          ? 'Quality control notes saved'
          : 'Notas de control de calidad',
      descripcion: text || (lang === 'en' ? 'Ready for quality review.' : 'Preparada para revisión de calidad.'),
      usuario: mechName,
      tipo: 'calidad',
      ordenNumero: order.numero,
      accion: markReady
        ? lang === 'en'
          ? 'Completed after QC'
          : 'Terminación con control de calidad'
        : lang === 'en'
          ? 'QC review note'
          : 'Nota de control de calidad',
      estadoAnterior: order.estado,
      estadoNuevo: nextStatus,
      mecanicoId: mech.id,
      observacion: text || undefined,
    };

    const notifications: NotificationItem[] = markReady
      ? [
          {
            id: uid('not'),
            titulo: `${order.numero} ${lang === 'en' ? 'finished' : 'terminada'}`,
            mensaje: `${mechName}${text ? ` · ${text}` : ''}`,
            fecha: nowIsoDateTime(),
            leida: false,
            tipo: 'success',
            route: 'orden-detalle',
            targetId: order.id,
          },
          ...state.notifications,
        ]
      : state.notifications;

    set((s) => {
      const workOrders = s.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              notasControlCalidad: text,
              estado: nextStatus,
              etapaActual: nextStage,
              timeline: [event, ...o.timeline],
            }
          : o
      );
      persist({ ...s, workOrders, notifications });
      return { workOrders, notifications };
    });
    toast.success(
      markReady
        ? lang === 'en'
          ? 'Order marked as completed'
          : 'Trabajo marcado como terminado'
        : lang === 'en'
          ? 'QC notes saved'
          : 'Notas de control de calidad guardadas'
    );
    return true;
  },

  addAppointment: (data) => {
    const apt: Appointment = { ...data, id: uid('apt') };
    set((s) => {
      const appointments = [apt, ...s.appointments];
      persist({ ...s, appointments });
      return { appointments };
    });
    toast.success(get().config.idioma === 'en' ? 'Appointment scheduled' : 'Cita programada');
    return apt;
  },

  updateAppointment: (id, partial) => {
    set((s) => {
      const appointments = s.appointments.map((a) => (a.id === id ? { ...a, ...partial } : a));
      persist({ ...s, appointments });
      return { appointments };
    });
    toast.success(get().config.idioma === 'en' ? 'Appointment updated' : 'Cita actualizada');
  },

  cancelAppointment: (id) => {
    set((s) => {
      const appointments = s.appointments.map((a) =>
        a.id === id ? { ...a, estado: 'Cancelada' as const } : a
      );
      persist({ ...s, appointments });
      return { appointments };
    });
    toast.success(get().config.idioma === 'en' ? 'Appointment cancelled' : 'Cita cancelada');
  },

  deleteAppointment: (id) => {
    set((s) => {
      const appointments = s.appointments.filter((a) => a.id !== id);
      persist({ ...s, appointments });
      return { appointments };
    });
    toast.success(get().config.idioma === 'en' ? 'Appointment deleted' : 'Cita eliminada');
  },

  createPublicReservation: (input) => {
    const state = get();
    const lang = state.config.idioma;
    const selectedServices = input.serviceIds
      .map((id) => state.services.find((srv) => srv.id === id))
      .filter((srv): srv is ServiceItem => Boolean(srv));

    if (selectedServices.length === 0) {
      return {
        ok: false,
        error: lang === 'en' ? 'Select at least one service.' : 'Selecciona al menos un servicio.',
      };
    }

    const portalConfig = getEffectivePortalConfig(state.config);
    const summary = calculateServicesSummary(selectedServices);
    const slot = isSlotAvailable({
      dateIso: input.fecha,
      horaInicio: input.horaInicio,
      durationMinutes: summary.duracionTotalMin,
      requiredSpecialties: summary.especialidadesRequeridas,
      appointments: state.appointments,
      mechanics: state.mechanics,
      portalConfig,
    });

    if (!slot) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Selected time slot is no longer available. Please choose another.'
            : 'El horario seleccionado ya no está disponible. Elige otro horario libre.',
      };
    }

    // Deduplicate client by normalized email or phone
    let client = findMatchingClient(state.clients, input.client.email, input.client.telefono);
    let nextClients = state.clients;
    if (!client) {
      const parts = input.client.nombreCompleto.trim().split(/\s+/);
      const nombre = parts[0] || input.client.nombreCompleto.trim();
      const apellidos = parts.slice(1).join(' ');
      client = {
        id: uid('cli'),
        tipo: 'particular',
        nombre,
        apellidos,
        documentoFiscal: 'PENDIENTE',
        telefono: input.client.telefono.trim(),
        email: input.client.email.trim().toLowerCase(),
        direccion: 'Alta vía portal web',
        ciudad: state.config.ciudad || 'Madrid',
        fechaRegistro: toInputDate(),
        notas: 'Cliente registrado desde el portal público de reservas.',
      };
      nextClients = [client, ...state.clients];
    }

    // Deduplicate vehicle by plate or client + brand/model/year
    let vehicle = findMatchingVehicle(state.vehicles, client.id, {
      matricula: input.vehicle.matricula,
      marca: input.vehicle.marca,
      modelo: input.vehicle.modelo,
      anio: input.vehicle.anio,
    });
    let nextVehicles = state.vehicles;
    if (!vehicle) {
      const cleanPlate = input.vehicle.matricula?.trim().toUpperCase();
      vehicle = {
        id: uid('veh'),
        clientId: client.id,
        matricula: cleanPlate && cleanPlate.length >= 4 ? cleanPlate : `SIN-${Date.now().toString().slice(-4)}`,
        marca: input.vehicle.marca.trim(),
        modelo: input.vehicle.modelo.trim(),
        anio: input.vehicle.anio,
        vin: `WEB${Date.now().toString().slice(-10)}`.padEnd(17, '0'),
        combustible:
          input.vehicle.tipoVehiculo === 'Eléctrico / Híbrido' ? 'Híbrido' : 'Gasolina',
        kilometraje: input.vehicle.kilometrajeAprox ?? 0,
        color: 'Sin especificar',
        observaciones: `Registrado vía portal web (${input.vehicle.tipoVehiculo}).`,
      };
      nextVehicles = [vehicle, ...state.vehicles];
    } else if (
      input.vehicle.kilometrajeAprox &&
      input.vehicle.kilometrajeAprox > vehicle.kilometraje
    ) {
      nextVehicles = state.vehicles.map((v) =>
        v.id === vehicle!.id ? { ...v, kilometraje: input.vehicle.kilometrajeAprox! } : v
      );
    }

    const code = generateReservationCode(state.appointments, new Date().getFullYear());
    const serviceLabel = selectedServices.map((s) => s.nombre).join(' + ');

    const appointment: Appointment = {
      id: uid('apt'),
      clientId: client.id,
      vehicleId: vehicle.id,
      mecanicoId: slot.availableMechanicId,
      serviceId: selectedServices[0].id,
      serviceIds: selectedServices.map((s) => s.id),
      fecha: input.fecha,
      horaInicio: input.horaInicio,
      duracionMinutos: summary.duracionTotalMin,
      estado: 'Pendiente de confirmación',
      motivo: serviceLabel,
      notasCliente: input.client.observaciones?.trim() || undefined,
      codigoReserva: code,
      origen: 'portal',
      tipoVehiculo: input.vehicle.tipoVehiculo,
      kilometrajeAprox: input.vehicle.kilometrajeAprox,
      precioOrientativo: summary.precioOrientativoTotal,
    };

    const notification: NotificationItem = {
      id: uid('not'),
      titulo:
        lang === 'en'
          ? `New online booking · ${code}`
          : `Nueva reserva online · ${code}`,
      mensaje: `${input.client.nombreCompleto.trim()} · ${serviceLabel} (${input.fecha} ${input.horaInicio})`,
      fecha: nowIsoDateTime(),
      leida: false,
      tipo: 'info',
      route: 'agenda',
    };

    set((s) => {
      const appointments = [appointment, ...s.appointments];
      const notifications = [notification, ...s.notifications];
      persist({
        ...s,
        clients: nextClients,
        vehicles: nextVehicles,
        appointments,
        notifications,
      });
      return {
        clients: nextClients,
        vehicles: nextVehicles,
        appointments,
        notifications,
      };
    });

    toast.success(
      lang === 'en'
        ? `Reservation ${code} submitted`
        : `Reserva ${code} registrada correctamente`
    );
    return { ok: true, appointment };
  },

  clientCancelReservation: ({ appointmentId, motivo }) => {
    const state = get();
    const lang = state.config.idioma;
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt) {
      return { ok: false, error: lang === 'en' ? 'Reservation not found.' : 'Reserva no encontrada.' };
    }
    if (apt.estado === 'Cancelada' || apt.estado === 'Completada' || apt.estado === 'Atendida') {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'This reservation can no longer be cancelled.'
            : 'Esta reserva ya no se puede cancelar.',
      };
    }

    const portalConfig = getEffectivePortalConfig(state.config);
    const direct = canCancelDirectly(apt, portalConfig);
    const cleanReason = motivo?.trim() || (lang === 'en' ? 'Requested from client portal' : 'Solicitada desde el portal de clientes');

    const notification: NotificationItem = {
      id: uid('not'),
      titulo: direct
        ? lang === 'en'
          ? `Booking cancelled · ${apt.codigoReserva ?? ''}`
          : `Reserva cancelada · ${apt.codigoReserva ?? ''}`
        : lang === 'en'
          ? `Cancellation requested · ${apt.codigoReserva ?? ''}`
          : `Solicitud de cancelación · ${apt.codigoReserva ?? ''}`,
      mensaje: cleanReason,
      fecha: nowIsoDateTime(),
      leida: false,
      tipo: 'warning',
      route: 'agenda',
    };

    set((s) => {
      const appointments = s.appointments.map((a) =>
        a.id === appointmentId
          ? direct
            ? {
                ...a,
                estado: 'Cancelada' as const,
                solicitudCliente: undefined,
                notas: a.notas ? `${a.notas}\n[Portal] ${cleanReason}` : `[Portal] ${cleanReason}`,
              }
            : {
                ...a,
                solicitudCliente: {
                  tipo: 'cancelacion' as const,
                  motivo: cleanReason,
                  creadaEn: nowIsoDateTime(),
                },
              }
          : a
      );
      const notifications = [notification, ...s.notifications];
      persist({ ...s, appointments, notifications });
      return { appointments, notifications };
    });

    toast.success(
      direct
        ? lang === 'en'
          ? 'Reservation cancelled'
          : 'Reserva cancelada correctamente'
        : lang === 'en'
          ? 'Cancellation request sent to the workshop'
          : 'Solicitud de cancelación enviada al taller'
    );
    return { ok: true, mode: direct ? 'cancelled' : 'requested' };
  },

  clientRequestReschedule: ({ appointmentId, fecha, horaInicio, motivo }) => {
    const state = get();
    const lang = state.config.idioma;
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt) {
      return { ok: false, error: lang === 'en' ? 'Reservation not found.' : 'Reserva no encontrada.' };
    }
    const ids = apt.serviceIds?.length ? apt.serviceIds : [apt.serviceId];
    const srvs = ids
      .map((id) => state.services.find((s) => s.id === id))
      .filter((s): s is ServiceItem => Boolean(s));
    const specialties = Array.from(new Set(srvs.map((s) => s.especialidadRequerida)));
    const portalConfig = getEffectivePortalConfig(state.config);

    const slot = isSlotAvailable({
      dateIso: fecha,
      horaInicio,
      durationMinutes: apt.duracionMinutos,
      requiredSpecialties: specialties,
      appointments: state.appointments,
      mechanics: state.mechanics,
      portalConfig,
      excludeAppointmentId: apt.id,
    });
    if (!slot) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Selected date/time is no longer available.'
            : 'La nueva fecha u hora ya no está disponible.',
      };
    }

    const updatedApt: Appointment = {
      ...apt,
      fecha,
      horaInicio,
      mecanicoId: slot.availableMechanicId,
      estado: 'Reprogramada',
      solicitudCliente: {
        tipo: 'reprogramacion',
        motivo: motivo?.trim() || undefined,
        fechaSugerida: fecha,
        horaSugerida: horaInicio,
        creadaEn: nowIsoDateTime(),
      },
    };

    const notification: NotificationItem = {
      id: uid('not'),
      titulo:
        lang === 'en'
          ? `Rescheduled online · ${apt.codigoReserva ?? ''}`
          : `Cita reprogramada · ${apt.codigoReserva ?? ''}`,
      mensaje: `${fecha} ${horaInicio}${motivo?.trim() ? ` · ${motivo.trim()}` : ''}`,
      fecha: nowIsoDateTime(),
      leida: false,
      tipo: 'info',
      route: 'agenda',
    };

    set((s) => {
      const appointments = s.appointments.map((a) => (a.id === appointmentId ? updatedApt : a));
      const notifications = [notification, ...s.notifications];
      persist({ ...s, appointments, notifications });
      return { appointments, notifications };
    });

    toast.success(
      lang === 'en' ? 'Reservation rescheduled' : 'Reserva reprogramada correctamente'
    );
    return { ok: true, appointment: updatedApt };
  },

  resolveClientRequest: (appointmentId, accept) => {
    const lang = get().config.idioma;
    set((s) => {
      const appointments = s.appointments.map((a) => {
        if (a.id !== appointmentId || !a.solicitudCliente) return a;
        const nextStatus =
          accept && a.solicitudCliente.tipo === 'cancelacion'
            ? ('Cancelada' as const)
            : accept && a.solicitudCliente.tipo === 'reprogramacion'
              ? ('Confirmada' as const)
              : a.estado;
        return { ...a, estado: nextStatus, solicitudCliente: undefined };
      });
      persist({ ...s, appointments });
      return { appointments };
    });
    toast.success(lang === 'en' ? 'Client request updated' : 'Solicitud del cliente gestionada');
  },

  addQuote: (data) => {
    const s = get();
    const year = new Date().getFullYear();
    const numero = `${s.config.prefijoPresupuesto}-${year}-${201 + s.quotes.length}`;
    const quote: Quote = { ...data, id: uid('quo'), numero };
    set((state) => {
      const quotes = [quote, ...state.quotes];
      persist({ ...state, quotes });
      return { quotes };
    });
    toast.success(s.config.idioma === 'en' ? `Quote ${numero} created` : `Presupuesto ${numero} creado`);
    return quote;
  },

  createQuoteFromOrder: (orderId) => {
    const s = get();
    const order = s.workOrders.find((o) => o.id === orderId);
    if (!order) return null;
    const lineas: DocumentLine[] = [
      ...order.tareas.map((t) => ({
        id: uid('ql'),
        tipo: 'mano_obra' as const,
        descripcion: t.descripcion,
        cantidad: t.horas,
        precioUnitario: t.tarifaHora,
      })),
      ...order.repuestos.map((p) => ({
        id: uid('ql'),
        tipo: 'repuesto' as const,
        descripcion: `${p.descripcion} (${p.sku})`,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario,
      })),
      ...order.serviciosExternos.map((e) => ({
        id: uid('ql'),
        tipo: 'externo' as const,
        descripcion: `${e.descripcion} — ${e.proveedor}`,
        cantidad: 1,
        precioUnitario: e.costo,
      })),
    ];
    if (lineas.length === 0) {
      lineas.push({
        id: uid('ql'),
        tipo: 'servicio',
        descripcion: order.problemaReportado,
        cantidad: 1,
        precioUnitario: s.config.tarifaHoraPorDefecto,
      });
    }
    const validDate = new Date();
    validDate.setDate(validDate.getDate() + 30);
    const quote = get().addQuote({
      workOrderId: order.id,
      clientId: order.clientId,
      vehicleId: order.vehicleId,
      fecha: toInputDate(),
      validoHasta: toInputDate(validDate),
      estado: 'Enviado',
      lineas,
      descuentoPorcentaje: order.descuentoPorcentaje,
      impuestoPorcentaje: order.impuestoPorcentaje,
      notas: s.config.notaPieDocumentos,
    });
    return quote;
  },

  updateQuote: (id, partial) => {
    set((s) => {
      const quotes = s.quotes.map((q) => (q.id === id ? { ...q, ...partial } : q));
      persist({ ...s, quotes });
      return { quotes };
    });
    toast.success(get().config.idioma === 'en' ? 'Quote updated' : 'Presupuesto actualizado');
  },

  setQuoteStatus: (id, status) => {
    set((s) => {
      const quotes = s.quotes.map((q) => (q.id === id ? { ...q, estado: status } : q));
      persist({ ...s, quotes });
      return { quotes };
    });
    toast.success(get().config.idioma === 'en' ? 'Quote status updated' : 'Estado del presupuesto actualizado');
  },

  deleteQuote: (id) => {
    set((s) => {
      const quotes = s.quotes.filter((q) => q.id !== id);
      persist({ ...s, quotes });
      return { quotes };
    });
    toast.success(get().config.idioma === 'en' ? 'Quote deleted' : 'Presupuesto eliminado');
  },

  addInvoice: (data) => {
    const s = get();
    const year = new Date().getFullYear();
    const numero = `${s.config.prefijoFactura}-${year}-${301 + s.invoices.length}`;
    const invoice: Invoice = {
      ...data,
      id: uid('fac'),
      numero,
      estado: 'Pendiente',
      pagos: [],
    };
    invoice.estado = deriveInvoiceStatus(invoice, toInputDate());
    set((state) => {
      const invoices = [invoice, ...state.invoices];
      persist({ ...state, invoices });
      return { invoices };
    });
    toast.success(s.config.idioma === 'en' ? `Invoice ${numero} issued` : `Factura ${numero} emitida`);
    return invoice;
  },

  createInvoiceFromOrder: (orderId) => {
    const s = get();
    const order = s.workOrders.find((o) => o.id === orderId);
    if (!order) return null;
    const lineas: DocumentLine[] = [
      ...order.tareas.map((t) => ({
        id: uid('il'),
        tipo: 'mano_obra' as const,
        descripcion: t.descripcion,
        cantidad: t.horas,
        precioUnitario: t.tarifaHora,
      })),
      ...order.repuestos.map((p) => ({
        id: uid('il'),
        tipo: 'repuesto' as const,
        descripcion: `${p.descripcion} (${p.sku})`,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario,
      })),
      ...order.serviciosExternos.map((e) => ({
        id: uid('il'),
        tipo: 'externo' as const,
        descripcion: `${e.descripcion} — ${e.proveedor}`,
        cantidad: 1,
        precioUnitario: e.costo,
      })),
    ];
    if (lineas.length === 0) {
      lineas.push({
        id: uid('il'),
        tipo: 'servicio',
        descripcion: order.problemaReportado,
        cantidad: 1,
        precioUnitario: s.config.tarifaHoraPorDefecto,
      });
    }
    const due = new Date();
    due.setDate(due.getDate() + 15);
    const inv = get().addInvoice({
      workOrderId: order.id,
      clientId: order.clientId,
      vehicleId: order.vehicleId,
      fechaEmision: toInputDate(),
      fechaVencimiento: toInputDate(due),
      lineas,
      descuentoPorcentaje: order.descuentoPorcentaje,
      impuestoPorcentaje: order.impuestoPorcentaje,
      notas: s.config.notaPieDocumentos,
    });
    // Record timeline note on order
    set((state) => {
      const workOrders = state.workOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              timeline: [
                {
                  id: uid('ev'),
                  fecha: nowIsoDateTime(),
                  titulo: state.config.idioma === 'en' ? `Invoice ${inv.numero} generated` : `Factura ${inv.numero} emitida`,
                  descripcion: `Total: ${calculateDocumentTotals(lineas, o.descuentoPorcentaje, o.impuestoPorcentaje).total.toFixed(2)} ${state.config.moneda}`,
                  usuario: 'Miguel Vargas',
                  tipo: 'factura' as const,
                },
                ...o.timeline,
              ],
            }
          : o
      );
      persist({ ...state, workOrders });
      return { workOrders };
    });
    return inv;
  },

  recordInvoicePayment: (invoiceId, payment) => {
    set((s) => {
      const todayIso = toInputDate();
      const invoices = s.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextInv = {
          ...inv,
          pagos: [...inv.pagos, { ...payment, id: uid('pay') }],
        };
        nextInv.estado = deriveInvoiceStatus(nextInv, todayIso);
        return nextInv;
      });
      persist({ ...s, invoices });
      return { invoices };
    });
    toast.success(get().config.idioma === 'en' ? 'Payment recorded' : 'Pago registrado correctamente');
  },

  voidInvoice: (invoiceId) => {
    set((s) => {
      const invoices = s.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, estado: 'Anulada' as const } : inv
      );
      persist({ ...s, invoices });
      return { invoices };
    });
    toast.success(get().config.idioma === 'en' ? 'Invoice voided' : 'Factura anulada');
  },

  deleteInvoice: (invoiceId) => {
    set((s) => {
      const invoices = s.invoices.filter((inv) => inv.id !== invoiceId);
      persist({ ...s, invoices });
      return { invoices };
    });
    toast.success(get().config.idioma === 'en' ? 'Invoice deleted' : 'Factura eliminada');
  },
}));
