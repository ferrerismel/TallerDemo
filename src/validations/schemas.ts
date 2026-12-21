import { z } from 'zod';

export const clientSchema = z.object({
  tipo: z.enum(['particular', 'empresa']),
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  apellidos: z.string().trim().optional().default(''),
  documentoFiscal: z.string().trim().min(5, 'Documento fiscal obligatorio'),
  telefono: z.string().trim().min(7, 'Teléfono inválido'),
  email: z.string().trim().email('Correo electrónico inválido'),
  direccion: z.string().trim().min(4, 'Dirección obligatoria'),
  ciudad: z.string().trim().min(2, 'Ciudad obligatoria'),
  notas: z.string().optional().default(''),
});

export const vehicleSchema = z.object({
  clientId: z.string().min(1, 'Selecciona un propietario'),
  matricula: z.string().trim().min(4, 'Matrícula inválida').max(12),
  marca: z.string().trim().min(2, 'Marca obligatoria'),
  modelo: z.string().trim().min(1, 'Modelo obligatorio'),
  anio: z.coerce.number().int().min(1980).max(2030),
  vin: z.string().trim().min(8, 'VIN inválido').max(20),
  combustible: z.enum(['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico', 'GLP']),
  kilometraje: z.coerce.number().int().min(0),
  color: z.string().trim().min(2, 'Color obligatorio'),
  observaciones: z.string().optional().default(''),
});

export const mechanicSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre obligatorio'),
  apellidos: z.string().trim().min(2, 'Apellidos obligatorios'),
  email: z.string().trim().email('Email inválido'),
  telefono: z.string().trim().min(7, 'Teléfono inválido'),
  nivel: z.enum(['Junior', 'Oficial 2ª', 'Oficial 1ª', 'Especialista', 'Jefe de taller']),
  disponibilidad: z.enum(['Disponible', 'Ocupado', 'En pausa', 'Ausente']),
  tarifaHora: z.coerce.number().min(20).max(200),
  horasMesObjetivo: z.coerce.number().min(40).max(240),
  especialidades: z.array(z.string()).min(1, 'Selecciona al menos una especialidad'),
});

export const productSchema = z.object({
  sku: z.string().trim().min(3, 'SKU obligatorio'),
  nombre: z.string().trim().min(2, 'Nombre obligatorio'),
  descripcion: z.string().trim().optional().default(''),
  categoria: z.string().trim().min(2, 'Categoría obligatoria'),
  marca: z.string().trim().min(2, 'Marca obligatoria'),
  stock: z.coerce.number().int().min(0),
  stockMinimo: z.coerce.number().int().min(0),
  precioCompra: z.coerce.number().min(0),
  precioVenta: z.coerce.number().min(0.01, 'Precio de venta > 0'),
  supplierId: z.string().min(1, 'Selecciona un proveedor'),
  ubicacion: z.string().trim().optional().default('A1-01'),
});

export const inventoryMovementSchema = z.object({
  productId: z.string().min(1),
  tipo: z.enum(['entrada', 'salida', 'ajuste']),
  cantidad: z.coerce.number().int().min(0),
  motivo: z.string().trim().min(3, 'Indica el motivo'),
  referencia: z.string().optional().default(''),
});

export const serviceSchema = z.object({
  codigo: z.string().trim().min(2, 'Código obligatorio'),
  nombre: z.string().trim().min(3, 'Nombre obligatorio'),
  categoria: z.enum([
    'Mecánica general',
    'Electricidad',
    'Electrónica',
    'Chapa',
    'Pintura',
    'Neumáticos',
    'Mantenimiento preventivo',
    'Climatización',
  ]),
  descripcion: z.string().trim().min(5, 'Descripción breve obligatoria'),
  duracionMinutos: z.coerce.number().int().min(15).max(2400),
  precioBase: z.coerce.number().min(5),
  especialidadRequerida: z.enum([
    'Mecánica general',
    'Electricidad',
    'Electrónica y diagnóstico',
    'Chapa',
    'Pintura',
    'Neumáticos',
    'Aire acondicionado',
  ]),
});

export const workOrderCreateSchema = z.object({
  clientId: z.string().min(1, 'Selecciona un cliente'),
  vehicleId: z.string().min(1, 'Selecciona un vehículo'),
  mecanicoId: z.string().min(1, 'Asigna un mecánico'),
  prioridad: z.enum(['Baja', 'Media', 'Alta', 'Urgente']),
  especialidadPrincipal: z.enum([
    'Mecánica general',
    'Electricidad',
    'Electrónica y diagnóstico',
    'Chapa',
    'Pintura',
    'Neumáticos',
    'Aire acondicionado',
  ]),
  fechaEntregaEstimada: z.string().min(10, 'Fecha obligatoria'),
  kilometraje: z.coerce.number().int().min(0),
  nivelCombustible: z.coerce.number().min(0).max(100),
  estadoExterior: z.string().trim().optional().default('Sin daños visibles'),
  problemaReportado: z.string().trim().min(5, 'Describe el problema reportado'),
  observacionesRecepcion: z.string().optional().default(''),
});

export const appointmentSchema = z.object({
  clientId: z.string().min(1, 'Selecciona un cliente'),
  vehicleId: z.string().min(1, 'Selecciona un vehículo'),
  mecanicoId: z.string().min(1, 'Selecciona un mecánico'),
  serviceId: z.string().min(1, 'Selecciona un servicio'),
  fecha: z.string().min(10, 'Fecha obligatoria'),
  horaInicio: z.string().min(4, 'Hora obligatoria'),
  duracionMinutos: z.coerce.number().int().min(15).max(480),
  estado: z.enum([
    'Pendiente de confirmación',
    'Confirmada',
    'Reprogramada',
    'En recepción',
    'En servicio',
    'Completada',
    'Atendida',
    'Cancelada',
  ]),
  motivo: z.string().trim().min(3, 'Indica el motivo de la cita'),
  notas: z.string().optional().default(''),
});

export const paymentSchema = z.object({
  importe: z.coerce.number().min(0.01, 'El importe debe ser mayor que 0'),
  metodo: z.enum(['Tarjeta', 'Transferencia', 'Efectivo', 'Financiación']),
  fecha: z.string().min(10),
  referencia: z.string().optional().default(''),
  notas: z.string().optional().default(''),
});

export const configSchema = z.object({
  nombre: z.string().trim().min(2),
  razonSocial: z.string().trim().min(2),
  cif: z.string().trim().min(5),
  telefono: z.string().trim().min(7),
  email: z.string().trim().email(),
  direccion: z.string().trim().min(4),
  ciudad: z.string().trim().min(2),
  codigoPostal: z.string().trim().min(4),
  web: z.string().trim().optional().default(''),
  idioma: z.enum(['es', 'en']),
  moneda: z.enum(['EUR', 'USD', 'GBP', 'MXN']),
  impuestoPorDefecto: z.coerce.number().min(0).max(40),
  tarifaHoraPorDefecto: z.coerce.number().min(15).max(200),
  horario: z.string().trim().min(3),
  densidadCompacta: z.boolean(),
  sidebarContraida: z.boolean(),
  prefijoOrden: z.string().trim().min(1).max(6),
  prefijoPresupuesto: z.string().trim().min(1).max(6),
  prefijoFactura: z.string().trim().min(1).max(6),
  notaPieDocumentos: z.string().optional().default(''),
});
