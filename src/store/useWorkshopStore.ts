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
  NotificationItem,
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
  WorkflowStage,
  WorkshopConfig,
  WorkshopDataset,
} from '../models/types';
import { workshopRepository } from '../repositories/storage';
import { createSeedDataset } from '../data/seed';
import {
  calculateDocumentTotals,
  deriveInvoiceStatus,
  stageToDefaultStatus,
  statusToDefaultStage,
} from '../utils/calculations';
import { toInputDate } from '../utils/format';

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

  // Navigation
  navigate: (route: RouteKey, targetId?: string) => void;
  setMobileSidebarOpen: (open: boolean) => void;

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

  // Appointments
  addAppointment: (data: Omit<Appointment, 'id'>) => Appointment;
  updateAppointment: (id: string, partial: Partial<Omit<Appointment, 'id'>>) => void;
  cancelAppointment: (id: string) => void;
  deleteAppointment: (id: string) => void;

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
    const fresh = createSeedDataset();
    // Preserve current UI language if user already switched it? Spec says restore original data.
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

  setWorkOrderStatus: (id, status) => {
    const lang = get().config.idioma;
    set((s) => {
      const workOrders = s.workOrders.map((o) => {
        if (o.id !== id) return o;
        const etapaActual = statusToDefaultStage(status);
        const event = {
          id: uid('ev'),
          fecha: nowIsoDateTime(),
          titulo: lang === 'en' ? `Status changed to ${status}` : `Estado cambiado a ${status}`,
          descripcion:
            lang === 'en'
              ? `Workflow stage updated to ${etapaActual}.`
              : `Etapa del flujo actualizada a ${etapaActual}.`,
          usuario: 'Miguel Vargas',
          tipo: 'estado' as const,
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
      return { workOrders, selectedOrderId: s.selectedOrderId === id ? null : s.selectedOrderId };
    });
    toast.success(get().config.idioma === 'en' ? 'Work order deleted' : 'Orden eliminada');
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
