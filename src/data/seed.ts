import type {
  Appointment,
  AppointmentStatus,
  Client,
  DocumentLine,
  FuelType,
  InventoryMovement,
  Invoice,
  Mechanic,
  NotificationItem,
  Priority,
  Product,
  Quote,
  QuoteStatus,
  ServiceCategory,
  ServiceItem,
  Specialty,
  Supplier,
  Vehicle,
  WorkOrder,
  WorkOrderStatus,
  WorkOrderTimelineEvent,
  WorkflowStage,
  WorkshopConfig,
  WorkshopDataset,
} from '../models/types';
import { CURRENT_DATASET_VERSION } from '../repositories/storage';
import { calculateDocumentTotals, deriveInvoiceStatus } from '../utils/calculations';

export const DIRECTOR_PROFILE = {
  nombre: 'Miguel Vargas',
  email: 'm.vargas@autoworkshoppro.es',
  avatarUrl: '/src/assets/images/avatar_director_taller_1797816177099.jpg',
};

function isoDateOffset(base: Date, daysOffset: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoDateTimeOffset(base: Date, daysOffset: number, hour: number, minute = 0): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset, hour, minute);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}:00`;
}

function monthOffsetDate(base: Date, monthsBack: number, dayOfMonth: number): string {
  const target = new Date(base.getFullYear(), base.getMonth() - monthsBack, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(dayOfMonth, maxDay);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(safeDay).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createSeedDataset(referenceDate: Date = new Date()): WorkshopDataset {
  const todayIso = isoDateOffset(referenceDate, 0);

  const config: WorkshopConfig = {
    nombre: 'AutoWorkshop Pro',
    razonSocial: 'AutoWorkshop Pro Servicios Automotrices S.L.',
    cif: 'B87451239',
    telefono: '+34 914 820 340',
    email: 'recepcion@autoworkshoppro.es',
    direccion: 'Av. de la Industria 48, Nave 4',
    ciudad: 'Madrid',
    codigoPostal: '28041',
    web: 'www.autoworkshoppro.es',
    idioma: 'es',
    moneda: 'EUR',
    impuestoPorDefecto: 21,
    tarifaHoraPorDefecto: 58,
    horario: 'Lun–Vie 08:00–19:00 · Sáb 09:00–13:30',
    densidadCompacta: false,
    sidebarContraida: false,
    prefijoOrden: 'OT',
    prefijoPresupuesto: 'PRE',
    prefijoFactura: 'FAC',
    notaPieDocumentos:
      'Garantía de 6 meses o 10.000 km en mano de obra según normativa vigente. Los repuestos conservan la garantía oficial del fabricante.',
    portalConfig: {
      diasLaborales: [1, 2, 3, 4, 5, 6],
      horaAperturaSemana: '08:00',
      horaCierreSemana: '19:00',
      horaAperturaSabado: '09:00',
      horaCierreSabado: '13:30',
      intervaloSlotsMin: 30,
      capacidadSimultanea: 4,
      festivos: [
        `${referenceDate.getFullYear()}-01-01`,
        `${referenceDate.getFullYear()}-05-01`,
        `${referenceDate.getFullYear()}-10-12`,
        `${referenceDate.getFullYear()}-12-25`,
      ],
      horasAntelacionCancelacion: 24,
      diasMaximosReserva: 45,
    },
  };

  // ── 8 MECÁNICOS ────────────────────────────────────────────────────────────
  const mechanics: Mechanic[] = [
    {
      id: 'mec-1',
      nombre: 'Jorge',
      apellidos: 'Ramírez',
      email: 'j.ramirez@autoworkshoppro.es',
      telefono: '+34 612 340 101',
      avatarUrl: '/src/assets/images/avatar_mecanico_carlos_1797816179757.jpg',
      especialidades: ['Mecánica general', 'Neumáticos'],
      nivel: 'Jefe de taller',
      disponibilidad: 'Ocupado',
      fechaIngreso: '2018-03-12',
      tarifaHora: 65,
      horasMesObjetivo: 160,
      horasTrabajadasMes: 152,
    },
    {
      id: 'mec-2',
      nombre: 'Elena',
      apellidos: 'Ramírez',
      email: 'e.ramirez@autoworkshoppro.es',
      telefono: '+34 612 340 102',
      avatarUrl: '/src/assets/images/avatar_mecanica_elena_1797816178481.jpg',
      especialidades: ['Electrónica y diagnóstico', 'Electricidad'],
      nivel: 'Especialista',
      disponibilidad: 'Ocupado',
      fechaIngreso: '2019-09-01',
      tarifaHora: 68,
      horasMesObjetivo: 160,
      horasTrabajadasMes: 148,
    },
    {
      id: 'mec-3',
      nombre: 'Javier',
      apellidos: 'Morales',
      email: 'j.morales@autoworkshoppro.es',
      telefono: '+34 612 340 103',
      avatarUrl: '/src/assets/images/avatar_mecanico_javier_1797816177532.jpg',
      especialidades: ['Electrónica y diagnóstico', 'Aire acondicionado'],
      nivel: 'Oficial 1ª',
      disponibilidad: 'Disponible',
      fechaIngreso: '2020-02-15',
      tarifaHora: 60,
      horasMesObjetivo: 160,
      horasTrabajadasMes: 138,
    },
    {
      id: 'mec-4',
      nombre: 'Lucía',
      apellidos: 'Navarro',
      email: 'l.navarro@autoworkshoppro.es',
      telefono: '+34 612 340 104',
      avatarUrl: '/src/assets/images/avatar_mecanica_lucia_1797816177934.jpg',
      especialidades: ['Chapa', 'Pintura'],
      nivel: 'Especialista',
      disponibilidad: 'Ocupado',
      fechaIngreso: '2021-01-10',
      tarifaHora: 62,
      horasMesObjetivo: 160,
      horasTrabajadasMes: 144,
    },
    {
      id: 'mec-5',
      nombre: 'Diego',
      apellidos: 'Serrano',
      email: 'd.serrano@autoworkshoppro.es',
      telefono: '+34 612 340 105',
      especialidades: ['Mecánica general', 'Aire acondicionado'],
      nivel: 'Oficial 1ª',
      disponibilidad: 'Ocupado',
      fechaIngreso: '2020-07-04',
      tarifaHora: 58,
      horasMesObjetivo: 160,
      horasTrabajadasMes: 141,
    },
    {
      id: 'mec-6',
      nombre: 'Sofía',
      apellidos: 'Castro',
      email: 's.castro@autoworkshoppro.es',
      telefono: '+34 612 340 106',
      especialidades: ['Electricidad', 'Aire acondicionado'],
      nivel: 'Oficial 2ª',
      disponibilidad: 'Disponible',
      fechaIngreso: '2022-05-18',
      tarifaHora: 54,
      horasMesObjetivo: 150,
      horasTrabajadasMes: 126,
    },
    {
      id: 'mec-7',
      nombre: 'Andrés',
      apellidos: 'Herrera',
      email: 'a.herrera@autoworkshoppro.es',
      telefono: '+34 612 340 107',
      especialidades: ['Neumáticos', 'Mecánica general'],
      nivel: 'Oficial 2ª',
      disponibilidad: 'En pausa',
      fechaIngreso: '2023-03-06',
      tarifaHora: 52,
      horasMesObjetivo: 150,
      horasTrabajadasMes: 132,
    },
    {
      id: 'mec-8',
      nombre: 'Raúl',
      apellidos: 'Domínguez',
      email: 'r.dominguez@autoworkshoppro.es',
      telefono: '+34 612 340 108',
      especialidades: ['Chapa', 'Pintura'],
      nivel: 'Junior',
      disponibilidad: 'Disponible',
      fechaIngreso: '2024-02-01',
      tarifaHora: 46,
      horasMesObjetivo: 140,
      horasTrabajadasMes: 109,
    },
  ];

  // ── 10 PROVEEDORES ─────────────────────────────────────────────────────────
  const suppliers: Supplier[] = [
    { id: 'sup-1', nombre: 'Recambios Bosch Iberia', cif: 'A28019442', contacto: 'Fernando Gil', telefono: '+34 912 300 410', email: 'pedidos@boschiberia.es', categoria: 'Electricidad y filtros', ciudad: 'Madrid', plazoEntregaDias: 1 },
    { id: 'sup-2', nombre: 'Valeo Distribución S.A.', cif: 'A08441239', contacto: 'Carmen Ruiz', telefono: '+34 934 221 090', email: 'ventas@valeodist.es', categoria: 'Embragues e iluminación', ciudad: 'Barcelona', plazoEntregaDias: 2 },
    { id: 'sup-3', nombre: 'Brembo Parts España', cif: 'B83920111', contacto: 'Álvaro León', telefono: '+34 916 550 280', email: 'b2b@bremboparts.es', categoria: 'Frenos', ciudad: 'Getafe', plazoEntregaDias: 1 },
    { id: 'sup-4', nombre: 'Lubricantes Castrol Pro', cif: 'A78440219', contacto: 'Beatriz Mora', telefono: '+34 913 780 115', email: 'flotas@castrolpro.es', categoria: 'Aceites y fluidos', ciudad: 'Alcobendas', plazoEntregaDias: 1 },
    { id: 'sup-5', nombre: 'Michelin Neumáticos Centro', cif: 'A47009182', contacto: 'Hugo Pardo', telefono: '+34 983 410 550', email: 'taller@michelincentro.es', categoria: 'Neumáticos', ciudad: 'Valladolid', plazoEntregaDias: 2 },
    { id: 'sup-6', nombre: 'NGK & Denso Ignition', cif: 'B65018293', contacto: 'Nuria Vega', telefono: '+34 935 129 880', email: 'orders@ngkdenso.es', categoria: 'Encendido y sensores', ciudad: 'Terrassa', plazoEntregaDias: 2 },
    { id: 'sup-7', nombre: 'PPG Carrocería y Pintura', cif: 'B46092817', contacto: 'Iván Soler', telefono: '+34 961 340 220', email: 'color@ppgpintura.es', categoria: 'Chapa y pintura', ciudad: 'Valencia', plazoEntregaDias: 3 },
    { id: 'sup-8', nombre: 'Sachs & Bilstein Suspensión', cif: 'B81234901', contacto: 'Patricia Ortiz', telefono: '+34 914 660 770', email: 'pedidos@sachssusp.es', categoria: 'Suspensión y dirección', ciudad: 'Madrid', plazoEntregaDias: 2 },
    { id: 'sup-9', nombre: 'Hella Climatización S.L.', cif: 'B82910455', contacto: 'Rubén Campos', telefono: '+34 918 770 310', email: 'clima@hellaesp.es', categoria: 'Aire acondicionado', ciudad: 'Tres Cantos', plazoEntregaDias: 2 },
    { id: 'sup-10', nombre: 'EuroParts Express', cif: 'B28990123', contacto: 'Marta Blanco', telefono: '+34 910 882 440', email: 'express@europarts.es', categoria: 'Multimarca general', ciudad: 'Coslada', plazoEntregaDias: 1 },
  ];

  // ── 35 CLIENTES ────────────────────────────────────────────────────────────
  const clientSeed: Array<{
    tipo: 'particular' | 'empresa';
    nombre: string;
    apellidos: string;
    doc: string;
    ciudad: string;
  }> = [
    { tipo: 'particular', nombre: 'Carlos', apellidos: 'Mendoza López', doc: '45218934K', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Laura', apellidos: 'Fernández Ruiz', doc: '51904218L', ciudad: 'Madrid' },
    { tipo: 'empresa', nombre: 'Logística Ibérica Norte S.L.', apellidos: '', doc: 'B84512903', ciudad: 'Alcobendas' },
    { tipo: 'particular', nombre: 'Alejandro', apellidos: 'Gómez Navarro', doc: '07823415M', ciudad: 'Getafe' },
    { tipo: 'particular', nombre: 'María', apellidos: 'Sánchez Torres', doc: '49012388P', ciudad: 'Pozuelo' },
    { tipo: 'empresa', nombre: 'Servicios Médicos Delta S.A.', apellidos: '', doc: 'A28903412', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'David', apellidos: 'Romero Díaz', doc: '33489012T', ciudad: 'Leganés' },
    { tipo: 'particular', nombre: 'Isabel', apellidos: 'Vázquez Moreno', doc: '50219844R', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Antonio', apellidos: 'Jiménez Álvarez', doc: '12903488C', ciudad: 'Móstoles' },
    { tipo: 'empresa', nombre: 'Arquitectura y Obras Vega S.L.', apellidos: '', doc: 'B86771234', ciudad: 'Las Rozas' },
    { tipo: 'particular', nombre: 'Cristina', apellidos: 'Muñoz Serrano', doc: '44908123D', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Daniel', apellidos: 'Alonso Gutiérrez', doc: '53019284F', ciudad: 'Alcalá' },
    { tipo: 'particular', nombre: 'Paula', apellidos: 'Ortega Rubio', doc: '48219033G', ciudad: 'Madrid' },
    { tipo: 'empresa', nombre: 'Catering Sabores del Sur S.L.', apellidos: '', doc: 'B85440912', ciudad: 'Coslada' },
    { tipo: 'particular', nombre: 'Sergio', apellidos: 'Delgado Castro', doc: '51829304H', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Marta', apellidos: 'Ortiz Marín', doc: '47102938J', ciudad: 'Alcorcón' },
    { tipo: 'particular', nombre: 'Pablo', apellidos: 'Rubio Sanz', doc: '09128374N', ciudad: 'Madrid' },
    { tipo: 'empresa', nombre: 'Consultoría Soluciones 360 S.L.', apellidos: '', doc: 'B87901245', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Andrea', apellidos: 'Molina Iglesias', doc: '52901834Q', ciudad: 'Majadahonda' },
    { tipo: 'particular', nombre: 'Manuel', apellidos: 'Suárez Medina', doc: '11829304S', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Silvia', apellidos: 'Vargas Garrido', doc: '46019283V', ciudad: 'Rivas' },
    { tipo: 'empresa', nombre: 'Transporte Urbano Eco S.L.', apellidos: '', doc: 'B88234011', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Rubén', apellidos: 'Gil Cortés', doc: '50918273W', ciudad: 'Fuenlabrada' },
    { tipo: 'particular', nombre: 'Beatriz', apellidos: 'León Guerrero', doc: '48901234X', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Álvaro', apellidos: 'Prieto Lozano', doc: '51029384Y', ciudad: 'Boadilla' },
    { tipo: 'empresa', nombre: 'Inmobiliaria Horizonte S.A.', apellidos: '', doc: 'A81239045', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Natalia', apellidos: 'Cano Méndez', doc: '47281930Z', ciudad: 'Tres Cantos' },
    { tipo: 'particular', nombre: 'Adrián', apellidos: 'Cruz Herrera', doc: '53901284B', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Rocío', apellidos: 'Flores Peña', doc: '49201834K', ciudad: 'Getafe' },
    { tipo: 'empresa', nombre: 'Instalaciones ClimaPro S.L.', apellidos: '', doc: 'B87123489', ciudad: 'Leganés' },
    { tipo: 'particular', nombre: 'Óscar', apellidos: 'Cabrera Vidal', doc: '45901283L', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Irene', apellidos: 'Campos Nieto', doc: '52019283M', ciudad: 'Madrid' },
    { tipo: 'particular', nombre: 'Víctor', apellidos: 'Reyes Aguilar', doc: '48019283N', ciudad: 'Alcobendas' },
    { tipo: 'particular', nombre: 'Alicia', apellidos: 'Pascual Bravo', doc: '50192834P', ciudad: 'Madrid' },
    { tipo: 'empresa', nombre: 'Distribuciones Rápidas Centro S.L.', apellidos: '', doc: 'B86112299', ciudad: 'Coslada' },
  ];

  const streets = [
    'Calle de Alcalá 142',
    'Paseo de la Castellana 89',
    'Calle de Serrano 54',
    'Av. de América 28',
    'Calle de Bravo Murillo 196',
    'Av. del Mediterráneo 15',
    'Calle de Princesa 72',
    'Calle de Arturo Soria 210',
  ];

  const clients: Client[] = clientSeed.map((c, idx) => {
    const emailSlug = (c.nombre + (c.apellidos.split(' ')[0] || ''))
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '.');
    return {
      id: `cli-${idx + 1}`,
      tipo: c.tipo,
      nombre: c.nombre,
      apellidos: c.apellidos,
      documentoFiscal: c.doc,
      telefono: `+34 6${String(10 + idx).padStart(2, '0')} ${String(210 + idx * 17).slice(0, 3)} ${String(410 + idx * 13).slice(0, 3)}`,
      email: c.tipo === 'empresa' ? `administracion@${emailSlug.slice(0, 14)}.es` : `${emailSlug.slice(0, 18)}@correo.es`,
      direccion: `${streets[idx % streets.length]}`,
      ciudad: c.ciudad,
      fechaRegistro: monthOffsetDate(referenceDate, 14 - (idx % 12), 5 + (idx % 20)),
      notas: c.tipo === 'empresa' ? 'Cuenta corporativa con facturación a 30 días.' : undefined,
    };
  });

  // ── 48 VEHÍCULOS ───────────────────────────────────────────────────────────
  const catalogModels: Array<{ marca: string; modelo: string; combustible: FuelType }> = [
    { marca: 'Toyota', modelo: 'Corolla Touring', combustible: 'Híbrido' },
    { marca: 'Toyota', modelo: 'RAV4 Hybrid', combustible: 'Híbrido' },
    { marca: 'Toyota', modelo: 'Yaris Cross', combustible: 'Híbrido' },
    { marca: 'Toyota', modelo: 'C-HR', combustible: 'Híbrido' },
    { marca: 'Toyota', modelo: 'Hilux', combustible: 'Diésel' },
    { marca: 'Hyundai', modelo: 'Tucson', combustible: 'Híbrido' },
    { marca: 'Hyundai', modelo: 'i30', combustible: 'Gasolina' },
    { marca: 'Hyundai', modelo: 'Kona Electric', combustible: 'Eléctrico' },
    { marca: 'Hyundai', modelo: 'Santa Fe', combustible: 'Diésel' },
    { marca: 'Hyundai', modelo: 'i20', combustible: 'Gasolina' },
    { marca: 'Kia', modelo: 'Sportage', combustible: 'Híbrido' },
    { marca: 'Kia', modelo: 'Ceed', combustible: 'Gasolina' },
    { marca: 'Kia', modelo: 'Niro EV', combustible: 'Eléctrico' },
    { marca: 'Kia', modelo: 'Sorento', combustible: 'Diésel' },
    { marca: 'Volkswagen', modelo: 'Golf VIII', combustible: 'Gasolina' },
    { marca: 'Volkswagen', modelo: 'Tiguan', combustible: 'Diésel' },
    { marca: 'Volkswagen', modelo: 'Passat Variant', combustible: 'Diésel' },
    { marca: 'Volkswagen', modelo: 'T-Roc', combustible: 'Gasolina' },
    { marca: 'Volkswagen', modelo: 'ID.4', combustible: 'Eléctrico' },
    { marca: 'BMW', modelo: 'Serie 3 320d', combustible: 'Diésel' },
    { marca: 'BMW', modelo: 'X3 xDrive20i', combustible: 'Gasolina' },
    { marca: 'BMW', modelo: 'Serie 1 118i', combustible: 'Gasolina' },
    { marca: 'BMW', modelo: 'X1 sDrive18d', combustible: 'Diésel' },
    { marca: 'BMW', modelo: 'iX1', combustible: 'Eléctrico' },
    { marca: 'Mercedes-Benz', modelo: 'Clase C 220d', combustible: 'Diésel' },
    { marca: 'Mercedes-Benz', modelo: 'GLC 250', combustible: 'Híbrido' },
    { marca: 'Mercedes-Benz', modelo: 'Clase A 200', combustible: 'Gasolina' },
    { marca: 'Mercedes-Benz', modelo: 'Sprinter 314', combustible: 'Diésel' },
    { marca: 'Mercedes-Benz', modelo: 'GLA 200d', combustible: 'Diésel' },
    { marca: 'Peugeot', modelo: '3008', combustible: 'Híbrido' },
    { marca: 'Peugeot', modelo: '208', combustible: 'Gasolina' },
    { marca: 'Peugeot', modelo: '308 SW', combustible: 'Diésel' },
    { marca: 'Peugeot', modelo: 'Partner', combustible: 'Diésel' },
    { marca: 'Peugeot', modelo: '2008', combustible: 'Gasolina' },
    { marca: 'Renault', modelo: 'Megane E-Tech', combustible: 'Eléctrico' },
    { marca: 'Renault', modelo: 'Clio', combustible: 'GLP' },
    { marca: 'Renault', modelo: 'Austral', combustible: 'Híbrido' },
    { marca: 'Renault', modelo: 'Kangoo', combustible: 'Diésel' },
    { marca: 'Renault', modelo: 'Captur', combustible: 'Gasolina' },
    { marca: 'Ford', modelo: 'Focus', combustible: 'Gasolina' },
    { marca: 'Ford', modelo: 'Kuga', combustible: 'Híbrido' },
    { marca: 'Ford', modelo: 'Transit Custom', combustible: 'Diésel' },
    { marca: 'Ford', modelo: 'Puma', combustible: 'Gasolina' },
    { marca: 'Nissan', modelo: 'Qashqai', combustible: 'Híbrido' },
    { marca: 'Nissan', modelo: 'X-Trail', combustible: 'Híbrido' },
    { marca: 'Nissan', modelo: 'Juke', combustible: 'Gasolina' },
    { marca: 'Nissan', modelo: 'Leaf', combustible: 'Eléctrico' },
    { marca: 'Nissan', modelo: 'Navara', combustible: 'Diésel' },
  ];

  const plateLetters = ['KLM', 'LNP', 'MGR', 'JVT', 'KXZ', 'LBD', 'MDF', 'MHK', 'LCW', 'JPR', 'KTY', 'MNS'];
  const colors = ['Blanco glaciar', 'Gris grafito', 'Negro obsidiana', 'Azul marino', 'Plata metálico', 'Rojo carmesí', 'Azul acero'];

  const vehicles: Vehicle[] = catalogModels.map((item, idx) => {
    const clientIndex = idx < 35 ? idx : [2, 5, 9, 13, 17, 21, 25, 29, 34, 0, 4, 8, 12][idx - 35];
    const digits = String(1100 + ((idx * 173) % 8800)).padStart(4, '0');
    const letters = plateLetters[idx % plateLetters.length];
    const anio = 2017 + (idx % 9);
    const vinBrand = item.marca.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'W');
    return {
      id: `veh-${idx + 1}`,
      clientId: clients[clientIndex].id,
      matricula: `${digits} ${letters}`,
      marca: item.marca,
      modelo: item.modelo,
      anio,
      vin: `${vinBrand}ZZZ${String(100000 + idx * 3917)}AB${String(10 + idx)}`,
      combustible: item.combustible,
      kilometraje: 18500 + ((idx * 11400) % 148000),
      color: colors[idx % colors.length],
      fechaUltimaRevision: monthOffsetDate(referenceDate, 2 + (idx % 8), 8 + (idx % 18)),
      observaciones: idx % 5 === 0 ? 'Cliente solicita aviso telefónico antes de superar 300 EUR.' : undefined,
    };
  });

  // ── 30 SERVICIOS ───────────────────────────────────────────────────────────
  const serviceSeed: Array<[string, ServiceCategory, Specialty, number, number, string]> = [
    ['Cambio de aceite y filtro', 'Mantenimiento preventivo', 'Mecánica general', 60, 89, 'Sustitución de aceite sintético homologado y filtro original.'],
    ['Revisión integral 30.000 km', 'Mantenimiento preventivo', 'Mecánica general', 120, 185, 'Control de 45 puntos, filtros, niveles y lectura OBD.'],
    ['Revisión pre-ITV completa', 'Mantenimiento preventivo', 'Mecánica general', 90, 72, 'Verificación de frenos, luces, gases, suspensión y neumáticos.'],
    ['Sustitución kit de distribución', 'Mecánica general', 'Mecánica general', 300, 520, 'Correa/cadena, tensores y bomba de agua con purgado.'],
    ['Cambio pastillas de freno delanteras', 'Mecánica general', 'Mecánica general', 75, 115, 'Sustitución de juego de pastillas y limpieza de pinzas.'],
    ['Cambio discos y pastillas traseros', 'Mecánica general', 'Mecánica general', 120, 240, 'Sustitución completa de discos ventilados y pastillas traseras.'],
    ['Sustitución de embrague completo', 'Mecánica general', 'Mecánica general', 360, 680, 'Kit de embrague, collarín y comprobación de volante bimasa.'],
    ['Sustitución amortiguadores eje delantero', 'Mecánica general', 'Mecánica general', 150, 310, 'Cambio de pareja de amortiguadores y copelas.'],
    ['Reparación de culata y junta', 'Mecánica general', 'Mecánica general', 480, 920, 'Planificado, junta nueva, tornillería y puesta a punto.'],
    ['Alineación y paralelo 3D', 'Neumáticos', 'Neumáticos', 60, 65, 'Ajuste de convergencia, caída y avance en ambos ejes.'],
    ['Montaje y equilibrado 4 neumáticos', 'Neumáticos', 'Neumáticos', 90, 96, 'Desmontaje, válvulas nuevas y equilibrado electrónico.'],
    ['Reparación de pinchazo con parche', 'Neumáticos', 'Neumáticos', 40, 28, 'Vulcanizado interior profesional y comprobación de presión.'],
    ['Rotación y control de TPMS', 'Neumáticos', 'Neumáticos', 45, 42, 'Intercambio de ejes y recalibración de sensores de presión.'],
    ['Sustitución de batería AGM/EFB', 'Electricidad', 'Electricidad', 45, 175, 'Cambio de batería start-stop y registro en centralita BMS.'],
    ['Reparación de alternador', 'Electricidad', 'Electricidad', 180, 340, 'Sustitución o reconstrucción de alternador y correa auxiliar.'],
    ['Sustitución motor de arranque', 'Electricidad', 'Electricidad', 150, 290, 'Desmontaje y montaje de motor de arranque verificado.'],
    ['Instalación faros LED homologados', 'Electricidad', 'Electricidad', 90, 145, 'Montaje, nivelación de haz y verificación eléctrica.'],
    ['Diagnosis electrónica avanzada OBD', 'Electrónica', 'Electrónica y diagnóstico', 60, 68, 'Escaneo completo de módulos, borrado y reporte técnico.'],
    ['Reprogramación centralita ECU', 'Electrónica', 'Electrónica y diagnóstico', 120, 295, 'Actualización de software y calibración de inyección.'],
    ['Diagnóstico y cambio sensor ABS/ESP', 'Electrónica', 'Electrónica y diagnóstico', 90, 160, 'Prueba dinámica en osciloscopio y sustitución de captador.'],
    ['Limpieza y regeneración filtro DPF', 'Electrónica', 'Electrónica y diagnóstico', 150, 260, 'Regeneración forzada, comprobación diferencial y aditivo.'],
    ['Carga de gas aire acondicionado R1234yf', 'Climatización', 'Aire acondicionado', 60, 118, 'Vacío, prueba de estanqueidad y recarga de refrigerante.'],
    ['Sustitución compresor de A/C', 'Climatización', 'Aire acondicionado', 240, 510, 'Cambio de compresor, filtro deshidratador y aceite PAG.'],
    ['Desinfección circuito climatización', 'Climatización', 'Aire acondicionado', 45, 49, 'Tratamiento antibacteriano con ozono y filtro habitáculo.'],
    ['Reparación golpe aleta delantera', 'Chapa', 'Chapa', 240, 320, 'Desabollado, ajuste de líneas y preparación para pintura.'],
    ['Sustitución paragolpes trasero', 'Chapa', 'Chapa', 180, 390, 'Desmontaje, sustitución de absorvedor y alineación.'],
    ['Reparación bancada y chasis leve', 'Chapa', 'Chapa', 420, 740, 'Corrección milimétrica de cotas estructurales.'],
    ['Pintura pieza individual en cabina', 'Pintura', 'Pintura', 240, 280, 'Lijado, imprimación, colorimetría espectrofotométrica y barniz.'],
    ['Pulido y sellado cerámico carrocería', 'Pintura', 'Pintura', 240, 360, 'Corrección de barniz en 2 pasos y protección hidrofóbica.'],
    ['Pintura completa vehículo', 'Pintura', 'Pintura', 960, 1850, 'Repintado integral en cabina presurizada con garantía.'],
  ];

  const services: ServiceItem[] = serviceSeed.map((s, idx) => ({
    id: `srv-${idx + 1}`,
    codigo: `SRV-${String(idx + 1).padStart(3, '0')}`,
    nombre: s[0],
    categoria: s[1],
    especialidadRequerida: s[2],
    duracionMinutos: s[3],
    precioBase: s[4],
    descripcion: s[5],
  }));

  // ── 65 PRODUCTOS ───────────────────────────────────────────────────────────
  const productGroups: Array<{
    cat: string;
    brand: string;
    supId: string;
    items: Array<[string, number, number]>;
  }> = [
    {
      cat: 'Filtros',
      brand: 'Bosch',
      supId: 'sup-1',
      items: [
        ['Filtro de aceite HU 7020', 6.5, 14.9],
        ['Filtro de aire motor AF-410', 9.2, 21.5],
        ['Filtro de habitáculo carbón activo', 11.4, 24.9],
        ['Filtro de combustible diésel KL-88', 16.0, 34.0],
        ['Filtro aceite sintético LongLife', 7.8, 17.5],
        ['Filtro aire alto flujo AF-520', 12.0, 26.9],
        ['Filtro habitáculo antialérgico', 13.5, 29.5],
        ['Filtro transmisión automática', 24.0, 52.0],
      ],
    },
    {
      cat: 'Aceites y fluidos',
      brand: 'Castrol',
      supId: 'sup-4',
      items: [
        ['Aceite Edge 5W-30 LL 5L', 28.0, 56.0],
        ['Aceite Edge 0W-20 Hybrid 5L', 33.0, 64.0],
        ['Aceite Magnatec 5W-40 5L', 23.5, 46.0],
        ['Líquido de frenos DOT 4 1L', 6.8, 15.5],
        ['Anticongelante G12 EVO 5L', 11.5, 24.0],
        ['Aceite caja manual 75W-90 1L', 10.2, 21.0],
        ['Fluido ATF transmisión 4L', 26.0, 54.0],
        ['Aditivo limpiainyectores diésel', 7.5, 18.0],
      ],
    },
    {
      cat: 'Frenos',
      brand: 'Brembo',
      supId: 'sup-3',
      items: [
        ['Pastillas freno delanteras P85', 29.0, 62.0],
        ['Pastillas freno traseras P24', 24.0, 52.0],
        ['Disco freno ventilado 312mm', 42.0, 86.0],
        ['Disco freno macizo trasero 272mm', 31.0, 65.0],
        ['Sensor desgaste pastillas delantero', 6.5, 16.0],
        ['Pinza de freno delantera izq.', 68.0, 138.0],
        ['Latiguillo de freno reforzado', 12.0, 27.0],
        ['Kit muelles zapata trasera', 11.0, 25.0],
      ],
    },
    {
      cat: 'Embrague y motor',
      brand: 'Valeo',
      supId: 'sup-2',
      items: [
        ['Kit de embrague 3 piezas', 142.0, 278.0],
        ['Volante motor bimasa', 235.0, 445.0],
        ['Kit correa distribución + bomba', 98.0, 196.0],
        ['Correa auxiliar Poli-V 6PK1070', 11.0, 25.0],
        ['Tensor automático correa aux.', 24.0, 52.0],
        ['Termostato con carcasa', 28.0, 61.0],
        ['Junta tapa de balancines', 15.0, 34.0],
        ['Bomba de agua reforzada', 36.0, 79.0],
      ],
    },
    {
      cat: 'Neumáticos',
      brand: 'Michelin',
      supId: 'sup-5',
      items: [
        ['Primacy 4+ 205/55 R16 91V', 74.0, 118.0],
        ['Pilot Sport 5 225/45 R17 94Y', 96.0, 152.0],
        ['CrossClimate 2 215/60 R17 96H', 108.0, 169.0],
        ['e.Primacy 235/50 R19 99V', 132.0, 205.0],
        ['Agilis 3 furgoneta 215/65 R16C', 94.0, 148.0],
        ['Sensor presión TPMS universal', 22.0, 48.0],
      ],
    },
    {
      cat: 'Electricidad y sensores',
      brand: 'NGK',
      supId: 'sup-6',
      items: [
        ['Batería AGM 70Ah Start-Stop', 92.0, 168.0],
        ['Batería EFB 60Ah', 68.0, 129.0],
        ['Juego 4 bujías Iridium IX', 34.0, 68.0],
        ['Calentador diésel cerámico', 14.5, 32.0],
        ['Bobina de encendido lápiz', 29.0, 64.0],
        ['Alternador 14V 140A', 155.0, 285.0],
        ['Motor de arranque 12V 2kW', 132.0, 245.0],
        ['Sensor ABS rueda delantero', 19.0, 44.0],
        ['Sonda lambda banda ancha', 58.0, 118.0],
        ['Lámpara LED H7 homologada (par)', 36.0, 74.0],
      ],
    },
    {
      cat: 'Suspensión y dirección',
      brand: 'Sachs',
      supId: 'sup-8',
      items: [
        ['Amortiguador delantero gas', 54.0, 108.0],
        ['Amortiguador trasero monotubo', 42.0, 86.0],
        ['Brazo de suspensión inferior', 48.0, 96.0],
        ['Rótula de dirección axial', 16.0, 36.0],
        ['Bieleta barra estabilizadora', 12.5, 29.0],
        ['Copela amortiguador con rodamiento', 22.0, 48.0],
      ],
    },
    {
      cat: 'Climatización',
      brand: 'Hella',
      supId: 'sup-9',
      items: [
        ['Gas refrigerante R1234yf (kg)', 44.0, 88.0],
        ['Compresor aire acondicionado', 210.0, 389.0],
        ['Condensador de A/C aluminio', 86.0, 168.0],
        ['Filtro deshidratador A/C', 18.0, 41.0],
        ['Válvula de expansión térmica', 22.0, 49.0],
      ],
    },
    {
      cat: 'Chapa y pintura',
      brand: 'PPG',
      supId: 'sup-7',
      items: [
        ['Base bicapa metalizada 1L', 42.0, 86.0],
        ['Barniz acrílico UHS 1L', 29.0, 62.0],
        ['Imprimación aparejo 2K 1L', 21.0, 45.0],
        ['Masilla poliéster universal 1.8kg', 12.0, 27.0],
        ['Kit grapas paragolpes universal', 8.5, 19.0],
        ['Cinta carrocero alta temperatura', 4.2, 9.8],
      ],
    },
  ];

  const products: Product[] = [];
  let prodIdx = 0;
  for (const grp of productGroups) {
    for (const [nombre, compra, venta] of grp.items) {
      prodIdx += 1;
      const skuPrefix = grp.cat.slice(0, 3).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const stockMinimo = prodIdx % 6 === 0 ? 8 : prodIdx % 3 === 0 ? 5 : 4;
      // Intentionally create realistic low stock & out of stock items for alerts
      let stock = 6 + ((prodIdx * 5) % 24);
      if (prodIdx === 3 || prodIdx === 17 || prodIdx === 33 || prodIdx === 48) {
        stock = 2; // low stock
      } else if (prodIdx === 10 || prodIdx === 25 || prodIdx === 54) {
        stock = 0; // out of stock
      } else if (prodIdx === 39 || prodIdx === 61) {
        stock = stockMinimo; // at threshold
      }
      products.push({
        id: `prd-${prodIdx}`,
        sku: `${skuPrefix}-${String(1000 + prodIdx * 7)}`,
        nombre,
        descripcion: `${nombre} · Calidad OEM para taller multiservicios.`,
        categoria: grp.cat,
        marca: grp.brand,
        stock,
        stockMinimo,
        precioCompra: compra,
        precioVenta: venta,
        supplierId: grp.supId,
        ubicacion: `${String.fromCharCode(65 + (prodIdx % 6))}${1 + (prodIdx % 4)}-${String((prodIdx % 12) + 1).padStart(2, '0')}`,
      });
    }
  }

  // ── 32 ÓRDENES DE TRABAJO ──────────────────────────────────────────────────
  // Distribución EXACTA solicitada:
  // 5 recibidas, 4 en diagnóstico, 4 esperando presupuesto, 11 en reparación, 5 terminadas, 3 entregadas
  const statusPlan: Array<{ estado: WorkOrderStatus; etapa: WorkflowStage; prioridad: Priority }> = [
    // 5 Recibida
    { estado: 'Recibida', etapa: 'Recepción', prioridad: 'Media' },
    { estado: 'Recibida', etapa: 'Recepción', prioridad: 'Alta' },
    { estado: 'Recibida', etapa: 'Recepción', prioridad: 'Baja' },
    { estado: 'Recibida', etapa: 'Recepción', prioridad: 'Urgente' },
    { estado: 'Recibida', etapa: 'Recepción', prioridad: 'Media' },
    // 4 En diagnóstico
    { estado: 'En diagnóstico', etapa: 'Diagnóstico', prioridad: 'Alta' },
    { estado: 'En diagnóstico', etapa: 'Diagnóstico', prioridad: 'Urgente' },
    { estado: 'En diagnóstico', etapa: 'Diagnóstico', prioridad: 'Media' },
    { estado: 'En diagnóstico', etapa: 'Diagnóstico', prioridad: 'Alta' },
    // 4 Presupuesto pendiente
    { estado: 'Presupuesto pendiente', etapa: 'Presupuesto', prioridad: 'Media' },
    { estado: 'Presupuesto pendiente', etapa: 'Aprobación', prioridad: 'Alta' },
    { estado: 'Presupuesto pendiente', etapa: 'Presupuesto', prioridad: 'Baja' },
    { estado: 'Presupuesto pendiente', etapa: 'Aprobación', prioridad: 'Media' },
    // 11 En reparación
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Urgente' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Alta' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Media' },
    { estado: 'En reparación', etapa: 'Control de calidad', prioridad: 'Alta' },
    { estado: 'En reparación', etapa: 'Asignación', prioridad: 'Media' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Baja' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Urgente' },
    { estado: 'En reparación', etapa: 'Control de calidad', prioridad: 'Media' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Alta' },
    { estado: 'En reparación', etapa: 'Reparación', prioridad: 'Media' },
    { estado: 'En reparación', etapa: 'Asignación', prioridad: 'Baja' },
    // 5 Terminada
    { estado: 'Terminada', etapa: 'Terminación', prioridad: 'Alta' },
    { estado: 'Terminada', etapa: 'Facturación', prioridad: 'Media' },
    { estado: 'Terminada', etapa: 'Terminación', prioridad: 'Media' },
    { estado: 'Terminada', etapa: 'Facturación', prioridad: 'Baja' },
    { estado: 'Terminada', etapa: 'Terminación', prioridad: 'Alta' },
    // 3 Entregada
    { estado: 'Entregada', etapa: 'Entrega', prioridad: 'Media' },
    { estado: 'Entregada', etapa: 'Entrega', prioridad: 'Baja' },
    { estado: 'Entregada', etapa: 'Entrega', prioridad: 'Alta' },
  ];

  const reportedIssues = [
    'Testigo motor encendido y pérdida de potencia en subida.',
    'Ruido metálico al frenar en el eje delantero.',
    'Revisión periódica de 60.000 km y cambio de filtros.',
    'El aire acondicionado no enfría en trayectos cortos.',
    'Golpe lateral derecho en aparcamiento, precisa chapa y pintura.',
    'Vibración en el volante a partir de 110 km/h.',
    'Batería descargada tras dos días parado.',
    'Pérdida leve de refrigerante bajo el compartimento motor.',
    'Embrague patina al cambiar de tercera a cuarta marcha.',
    'Aviso de presión baja en sensor TPMS rueda trasera.',
    'Dificultad de arranque en frío por las mañanas.',
    'Fallo intermitente en luz de cruce LED derecha.',
  ];

  const specialtiesOrder: Specialty[] = [
    'Mecánica general',
    'Electrónica y diagnóstico',
    'Aire acondicionado',
    'Chapa',
    'Pintura',
    'Neumáticos',
    'Electricidad',
  ];

  const accessoriesPool = ['Llave principal', 'Segunda llave', 'Documentación', 'Triángulos', 'Chaleco', 'Rueda de repuesto', 'Kit antipinchazos', 'Cable carga'];

  const yearStr = String(referenceDate.getFullYear());
  const workOrders: WorkOrder[] = statusPlan.map((plan, idx) => {
    const vehicle = vehicles[idx];
    const client = clients.find((c) => c.id === vehicle.clientId)!;
    const mech = mechanics[idx % mechanics.length];
    const secondaryMech = mechanics[(idx + 2) % mechanics.length];
    const specialty = specialtiesOrder[idx % specialtiesOrder.length];
    const receivedDaysAgo =
      plan.estado === 'Recibida'
        ? idx % 2
        : plan.estado === 'En diagnóstico'
          ? 1 + (idx % 3)
          : plan.estado === 'Presupuesto pendiente'
            ? 2 + (idx % 3)
            : plan.estado === 'En reparación'
              ? 2 + (idx % 5)
              : plan.estado === 'Terminada'
                ? 4 + (idx % 4)
                : 7 + (idx % 10);

    const deliveryOffset =
      plan.estado === 'Entregada'
        ? -2 - (idx % 3)
        : plan.estado === 'Terminada'
          ? 0
          : 1 + (idx % 4);

    const primaryService = services[(idx * 2) % services.length];
    const secondaryService = services[(idx * 3 + 5) % services.length];
    const partA = products[(idx * 2) % products.length];
    const partB = products[(idx * 5 + 3) % products.length];

    const isLateStage =
      plan.estado === 'En reparación' ||
      plan.estado === 'Terminada' ||
      plan.estado === 'Entregada';

    const tareas = [
      {
        id: `t-${idx + 1}-1`,
        serviceId: primaryService.id,
        descripcion: primaryService.nombre,
        especialidad: primaryService.especialidadRequerida,
        mecanicoId: mech.id,
        horas: Math.max(1, Math.round((primaryService.duracionMinutos / 60) * 10) / 10),
        tarifaHora: mech.tarifaHora,
        completada: plan.estado === 'Terminada' || plan.estado === 'Entregada',
      },
      ...(idx % 2 === 0
        ? [
            {
              id: `t-${idx + 1}-2`,
              serviceId: secondaryService.id,
              descripcion: secondaryService.nombre,
              especialidad: secondaryService.especialidadRequerida,
              mecanicoId: secondaryMech.id,
              horas: Math.max(0.5, Math.round((secondaryService.duracionMinutos / 60) * 10) / 10),
              tarifaHora: secondaryMech.tarifaHora,
              completada: plan.estado === 'Terminada' || plan.estado === 'Entregada',
            },
          ]
        : []),
    ];

    const repuestos =
      plan.estado === 'Recibida'
        ? []
        : [
            {
              id: `p-${idx + 1}-1`,
              productId: partA.id,
              sku: partA.sku,
              descripcion: partA.nombre,
              cantidad: idx % 3 === 0 ? 2 : 1,
              precioUnitario: partA.precioVenta,
            },
            ...(idx % 2 === 0
              ? [
                  {
                    id: `p-${idx + 1}-2`,
                    productId: partB.id,
                    sku: partB.sku,
                    descripcion: partB.nombre,
                    cantidad: 1,
                    precioUnitario: partB.precioVenta,
                  },
                ]
              : []),
          ];

    const serviciosExternos =
      idx % 7 === 0
        ? [
            {
              id: `ext-${idx + 1}-1`,
              proveedor: 'Rectificados Madrid S.L.',
              descripcion: 'Comprobación y rectificado en banco especializado',
              costo: 95,
            },
          ]
        : [];

    const timeline: WorkOrderTimelineEvent[] = [
      {
        id: `ev-${idx + 1}-1`,
        fecha: isoDateTimeOffset(referenceDate, -receivedDaysAgo, 8 + (idx % 3), 15),
        titulo: 'Vehículo recibido en taller',
        descripcion: `Ingreso registrado para ${client.nombre}. Km iniciales: ${vehicle.kilometraje.toLocaleString('es-ES')} km.`,
        usuario: 'Miguel Vargas',
        tipo: 'estado' as const,
      },
    ];
    if (plan.estado !== 'Recibida') {
      timeline.push({
        id: `ev-${idx + 1}-2`,
        fecha: isoDateTimeOffset(referenceDate, -Math.max(0, receivedDaysAgo - 1), 10, 30),
        titulo: 'Diagnóstico técnico iniciado',
        descripcion: `Asignado a ${mech.nombre} ${mech.apellidos} (${specialty}).`,
        usuario: `${mech.nombre} ${mech.apellidos}`,
        tipo: 'diagnostico' as const,
      });
    }
    if (isLateStage) {
      timeline.push({
        id: `ev-${idx + 1}-3`,
        fecha: isoDateTimeOffset(referenceDate, -Math.max(0, receivedDaysAgo - 1), 15, 20),
        titulo: 'Reparación autorizada',
        descripcion: 'Cliente aprueba presupuesto y autoriza la intervención técnica.',
        usuario: 'Miguel Vargas',
        tipo: 'presupuesto' as const,
      });
    }
    if (plan.estado === 'Terminada' || plan.estado === 'Entregada') {
      timeline.push({
        id: `ev-${idx + 1}-4`,
        fecha: isoDateTimeOffset(referenceDate, -Math.max(0, deliveryOffset + 1), 16, 45),
        titulo: 'Control de calidad superado',
        descripcion: 'Prueba dinámica y verificación de seguridad completadas sin incidencias.',
        usuario: 'Jorge Ramírez',
        tipo: 'reparacion' as const,
      });
    }
    if (plan.estado === 'Entregada') {
      timeline.push({
        id: `ev-${idx + 1}-5`,
        fecha: isoDateTimeOffset(referenceDate, deliveryOffset, 18, 0),
        titulo: 'Vehículo entregado al cliente',
        descripcion: 'Entrega firmada y factura emitida correctamente.',
        usuario: 'Miguel Vargas',
        tipo: 'estado' as const,
      });
    }

    return {
      id: `ot-${idx + 1}`,
      numero: `OT-${yearStr}-${String(1001 + idx)}`,
      clientId: client.id,
      vehicleId: vehicle.id,
      fechaRecepcion: isoDateOffset(referenceDate, -receivedDaysAgo),
      fechaEntregaEstimada: isoDateOffset(referenceDate, deliveryOffset),
      fechaEntregaReal: plan.estado === 'Entregada' ? isoDateOffset(referenceDate, deliveryOffset) : undefined,
      prioridad: plan.prioridad,
      mecanicoId: mech.id,
      mecanicosParticipantes: idx % 2 === 0 ? [mech.id, secondaryMech.id] : [mech.id],
      estado: plan.estado,
      etapaActual: plan.etapa,
      especialidadPrincipal: specialty,
      kilometraje: vehicle.kilometraje,
      nivelCombustible: [25, 50, 75, 40, 60, 85][idx % 6],
      estadoExterior:
        idx % 4 === 0
          ? 'Pequeño roce en paragolpes delantero derecho.'
          : idx % 5 === 0
            ? 'Ligero arañazo en puerta trasera izquierda.'
            : 'Sin daños apreciables en carrocería ni lunas.',
      accesoriosEntregados: accessoriesPool.slice(0, 3 + (idx % 3)),
      problemaReportado: reportedIssues[idx % reportedIssues.length],
      observacionesRecepcion:
        idx % 3 === 0 ? 'Solicita presupuesto detallado antes de sustituir piezas adicionales.' : 'Revisión estándar autorizada.',
      sintomas:
        plan.estado === 'Recibida'
          ? ''
          : 'Confirmada anomalía durante prueba inicial en elevador y escaneo electrónico.',
      averias:
        plan.estado === 'Recibida'
          ? []
          : [
              idx % 2 === 0 ? 'Desgaste fuera de tolerancia en componente principal' : 'Código de avería activo en lectura OBD-II',
            ],
      diagnosticoTecnico:
        plan.estado === 'Recibida'
          ? ''
          : `Se recomienda ejecutar ${primaryService.nombre.toLowerCase()} y verificar elementos asociados.`,
      recomendaciones:
        plan.estado === 'Recibida'
          ? ''
          : 'Programar próxima revisión preventiva en 15.000 km o 12 meses.',
      tareas,
      repuestos,
      serviciosExternos,
      descuentoPorcentaje: idx % 5 === 0 ? 5 : 0,
      impuestoPorcentaje: 21,
      timeline,
    };
  });

  // ── 18 CITAS ───────────────────────────────────────────────────────────────
  const aptStates: AppointmentStatus[] = [
    'Confirmada',
    'En recepción',
    'En servicio',
    'Confirmada',
    'Pendiente de confirmación',
    'Completada',
    'Confirmada',
    'Pendiente de confirmación',
    'Confirmada',
    'Confirmada',
    'Cancelada',
    'Confirmada',
    'Pendiente de confirmación',
    'Confirmada',
    'Completada',
    'Confirmada',
    'Pendiente de confirmación',
    'Confirmada',
  ];
  const dayOffsets = [0, 0, 0, 0, 0, -1, 1, 1, 2, 2, 3, 4, 5, 6, -3, 8, 10, 14];
  const startHours = ['08:30', '09:30', '10:30', '12:00', '16:00', '09:00', '10:00', '11:30', '09:00', '15:30', '11:00', '10:00', '16:30', '08:30', '12:30', '09:30', '17:00', '11:00'];

  const portalSeeds: Record<number, { code: string; status: AppointmentStatus; note: string; tipoVehiculo: Appointment['tipoVehiculo'] }> = {
    4: {
      code: `RES-${yearStr}-4102`,
      status: 'Pendiente de confirmación',
      note: 'Reserva web: el cliente indica ligero ruido al frenar a baja velocidad.',
      tipoVehiculo: 'Turismo',
    },
    6: {
      code: `RES-${yearStr}-4108`,
      status: 'Confirmada',
      note: 'Reserva web: revisión solicitada antes de viaje largo de fin de semana.',
      tipoVehiculo: 'SUV',
    },
    11: {
      code: `RES-${yearStr}-4115`,
      status: 'Reprogramada',
      note: 'Reprogramada telefónicamente desde recepción a petición del cliente.',
      tipoVehiculo: 'Turismo',
    },
    14: {
      code: `RES-${yearStr}-4121`,
      status: 'Atendida',
      note: 'Reserva web atendida correctamente en recepción.',
      tipoVehiculo: 'Eléctrico / Híbrido',
    },
  };

  const holidays = new Set(config.portalConfig?.festivos ?? []);
  const resolveSeedDate = (baseOffset: number, avoidClosed: boolean): string => {
    let offset = baseOffset;
    if (avoidClosed) {
      for (let i = 0; i < 10; i++) {
        const candidate = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate() + offset);
        const iso = isoDateOffset(referenceDate, offset);
        if (candidate.getDay() !== 0 && !holidays.has(iso)) {
          return iso;
        }
        offset += baseOffset < 0 ? -1 : 1;
      }
    }
    return isoDateOffset(referenceDate, offset);
  };

  const appointments: Appointment[] = aptStates.map((estado, idx) => {
    const vehicle = vehicles[(idx * 2) % vehicles.length];
    const srv = services[(idx * 3) % services.length];
    const mech = mechanics[idx % mechanics.length];
    const portal = portalSeeds[idx];
    return {
      id: `apt-${idx + 1}`,
      clientId: vehicle.clientId,
      vehicleId: vehicle.id,
      mecanicoId: mech.id,
      serviceId: srv.id,
      serviceIds: [srv.id],
      fecha: resolveSeedDate(dayOffsets[idx], Boolean(portal)),
      horaInicio: startHours[idx],
      duracionMinutos: portal ? srv.duracionMinutos : [60, 90, 120, 60, 45, 90][idx % 6],
      estado: portal ? portal.status : estado,
      motivo: srv.nombre,
      notas: idx % 3 === 0 ? 'Cliente espera en sala de recepción.' : undefined,
      ...(portal
        ? {
            origen: 'portal' as const,
            codigoReserva: portal.code,
            notasCliente: portal.note,
            tipoVehiculo: portal.tipoVehiculo,
            kilometrajeAprox: vehicle.kilometraje,
            precioOrientativo: srv.precioBase,
          }
        : { origen: 'interno' as const }),
    };
  });

  // ── 15 PRESUPUESTOS ────────────────────────────────────────────────────────
  const quoteStatuses: QuoteStatus[] = [
    'Aprobado', 'Aprobado', 'Enviado', 'Enviado', 'Borrador',
    'Aprobado', 'Rechazado', 'Enviado', 'Aprobado', 'Borrador',
    'Expirado', 'Aprobado', 'Enviado', 'Borrador', 'Aprobado',
  ];

  const quotes: Quote[] = quoteStatuses.map((estado, idx) => {
    const order = workOrders[(idx + 5) % workOrders.length];
    const lineas: DocumentLine[] = [
      ...order.tareas.map((t, tIdx) => ({
        id: `ql-${idx + 1}-t${tIdx}`,
        tipo: 'mano_obra' as const,
        descripcion: t.descripcion,
        cantidad: t.horas,
        precioUnitario: t.tarifaHora,
      })),
      ...order.repuestos.map((p, pIdx) => ({
        id: `ql-${idx + 1}-p${pIdx}`,
        tipo: 'repuesto' as const,
        descripcion: `${p.descripcion} (${p.sku})`,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario,
      })),
    ];
    if (lineas.length === 0) {
      const srv = services[idx % services.length];
      lineas.push({
        id: `ql-${idx + 1}-s0`,
        tipo: 'servicio',
        descripcion: srv.nombre,
        cantidad: 1,
        precioUnitario: srv.precioBase,
      });
    }
    return {
      id: `quo-${idx + 1}`,
      numero: `PRE-${yearStr}-${String(201 + idx)}`,
      workOrderId: order.id,
      clientId: order.clientId,
      vehicleId: order.vehicleId,
      fecha: isoDateOffset(referenceDate, -(18 - idx)),
      validoHasta: isoDateOffset(referenceDate, 12 + idx),
      estado,
      lineas,
      descuentoPorcentaje: order.descuentoPorcentaje,
      impuestoPorcentaje: 21,
      notas: 'Presupuesto válido durante 30 días naturales salvo variación de tarifa de recambios.',
    };
  });

  // ── 22 FACTURAS ────────────────────────────────────────────────────────────
  // Repartidas en los últimos 6 meses para poblar el gráfico de ingresos de manera realista
  const invoiceMonthPlan = [
    5, 5, 5,
    4, 4, 4,
    3, 3, 3,
    2, 2, 2, 2,
    1, 1, 1, 1,
    0, 0, 0, 0, 0,
  ];

  const invoices: Invoice[] = invoiceMonthPlan.map((monthsBack, idx) => {
    const order = workOrders[(idx + 10) % workOrders.length];
    const srvA = services[(idx * 2 + 1) % services.length];
    const prodA = products[(idx * 3) % products.length];
    const prodB = products[(idx * 4 + 2) % products.length];

    const lineas: DocumentLine[] = [
      {
        id: `il-${idx + 1}-1`,
        tipo: 'mano_obra',
        descripcion: srvA.nombre,
        cantidad: Math.max(1.5, Math.round((srvA.duracionMinutos / 60) * 10) / 10),
        precioUnitario: 58,
      },
      {
        id: `il-${idx + 1}-2`,
        tipo: 'repuesto',
        descripcion: `${prodA.nombre} (${prodA.sku})`,
        cantidad: 1 + (idx % 2),
        precioUnitario: prodA.precioVenta,
      },
      ...(idx % 2 === 0
        ? [
            {
              id: `il-${idx + 1}-3`,
              tipo: 'repuesto' as const,
              descripcion: `${prodB.nombre} (${prodB.sku})`,
              cantidad: 1,
              precioUnitario: prodB.precioVenta,
            },
          ]
        : []),
    ];

    const fechaEmision = monthOffsetDate(referenceDate, monthsBack, 4 + ((idx * 5) % 21));
    const emisionDate = new Date(fechaEmision);
    const fechaVencimiento = isoDateOffset(emisionDate, 15);
    const totals = calculateDocumentTotals(lineas, idx % 6 === 0 ? 5 : 0, 21);

    // Determine payments coherently
    const pagos = [];
    if (monthsBack >= 2) {
      // Mostly paid in older months, 2 overdue
      if (idx === 7 || idx === 11) {
        // unpaid overdue
      } else if (idx === 10) {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: isoDateOffset(emisionDate, 5),
          importe: Math.round(totals.total * 0.5 * 100) / 100,
          metodo: 'Transferencia' as const,
          referencia: `TRF-${1000 + idx}`,
        });
      } else {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: isoDateOffset(emisionDate, 3),
          importe: totals.total,
          metodo: (idx % 3 === 0 ? 'Tarjeta' : idx % 3 === 1 ? 'Transferencia' : 'Efectivo') as 'Tarjeta' | 'Transferencia' | 'Efectivo',
          referencia: `COB-${2000 + idx}`,
        });
      }
    } else if (monthsBack === 1) {
      if (idx % 2 === 0) {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: isoDateOffset(emisionDate, 4),
          importe: totals.total,
          metodo: 'Tarjeta' as const,
          referencia: `TPV-${3000 + idx}`,
        });
      } else if (idx === 15) {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: isoDateOffset(emisionDate, 6),
          importe: Math.round(totals.total * 0.4 * 100) / 100,
          metodo: 'Efectivo' as const,
          referencia: `EFE-${3000 + idx}`,
        });
      }
    } else {
      // Current month: mix of paid, partial, pending
      if (idx === 17 || idx === 18) {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: fechaEmision,
          importe: totals.total,
          metodo: 'Tarjeta' as const,
          referencia: `TPV-${4000 + idx}`,
        });
      } else if (idx === 19) {
        pagos.push({
          id: `pay-${idx + 1}-1`,
          fecha: fechaEmision,
          importe: Math.round(totals.total * 0.5 * 100) / 100,
          metodo: 'Transferencia' as const,
          referencia: `TRF-${4000 + idx}`,
        });
      }
    }

    const baseInv: Invoice = {
      id: `fac-${idx + 1}`,
      numero: `FAC-${yearStr}-${String(301 + idx)}`,
      workOrderId: order.id,
      clientId: order.clientId,
      vehicleId: order.vehicleId,
      fechaEmision,
      fechaVencimiento,
      estado: 'Pendiente',
      lineas,
      descuentoPorcentaje: idx % 6 === 0 ? 5 : 0,
      impuestoPorcentaje: 21,
      pagos,
      notas: 'Gracias por confiar en AutoWorkshop Pro.',
    };
    baseInv.estado = deriveInvoiceStatus(baseInv, todayIso);
    return baseInv;
  });

  // ── MOVIMIENTOS DE INVENTARIO INICIALES ────────────────────────────────────
  const inventoryMovements: InventoryMovement[] = [
    {
      id: 'mov-1',
      productId: 'prd-1',
      tipo: 'entrada',
      cantidad: 20,
      stockAnterior: 4,
      stockNuevo: 24,
      motivo: 'Reposición de pedido proveedor Bosch',
      referencia: 'ALB-2026-441',
      fecha: isoDateTimeOffset(referenceDate, -5, 10, 0),
      responsable: 'Miguel Vargas',
    },
    {
      id: 'mov-2',
      productId: 'prd-9',
      tipo: 'salida',
      cantidad: 2,
      stockAnterior: 17,
      stockNuevo: 15,
      motivo: 'Imputado a orden OT-' + yearStr + '-1014',
      referencia: 'OT-' + yearStr + '-1014',
      fecha: isoDateTimeOffset(referenceDate, -2, 14, 30),
      responsable: 'Jorge Ramírez',
    },
    {
      id: 'mov-3',
      productId: 'prd-17',
      tipo: 'salida',
      cantidad: 3,
      stockAnterior: 5,
      stockNuevo: 2,
      motivo: 'Consumo de freno en taller',
      referencia: 'OT-' + yearStr + '-1018',
      fecha: isoDateTimeOffset(referenceDate, -1, 11, 15),
      responsable: 'Diego Serrano',
    },
    {
      id: 'mov-4',
      productId: 'prd-25',
      tipo: 'ajuste',
      cantidad: 0,
      stockAnterior: 1,
      stockNuevo: 0,
      motivo: 'Recuento físico mensual - unidad dañada',
      referencia: 'AJ-042',
      fecha: isoDateTimeOffset(referenceDate, -1, 17, 45),
      responsable: 'Miguel Vargas',
    },
    {
      id: 'mov-5',
      productId: 'prd-33',
      tipo: 'salida',
      cantidad: 4,
      stockAnterior: 6,
      stockNuevo: 2,
      motivo: 'Montaje completo cliente flota',
      referencia: 'OT-' + yearStr + '-1021',
      fecha: isoDateTimeOffset(referenceDate, 0, 9, 10),
      responsable: 'Andrés Herrera',
    },
  ];

  // ── NOTIFICACIONES INICIALES ───────────────────────────────────────────────
  const notifications: NotificationItem[] = [
    {
      id: 'not-1',
      titulo: 'Stock crítico detectado',
      mensaje: 'Hay productos agotados o por debajo del mínimo que requieren pedido.',
      fecha: isoDateTimeOffset(referenceDate, 0, 9, 5),
      leida: false,
      tipo: 'danger',
      route: 'inventario',
    },
    {
      id: 'not-2',
      titulo: 'Citas programadas para hoy',
      mensaje: 'Tienes 5 vehículos agendados para recepción en la jornada de hoy.',
      fecha: isoDateTimeOffset(referenceDate, 0, 8, 15),
      leida: false,
      tipo: 'info',
      route: 'agenda',
    },
    {
      id: 'not-3',
      titulo: 'Vehículos listos para entrega',
      mensaje: '5 órdenes están terminadas y pendientes de recogida por el cliente.',
      fecha: isoDateTimeOffset(referenceDate, -1, 17, 20),
      leida: false,
      tipo: 'success',
      route: 'ordenes',
    },
    {
      id: 'not-4',
      titulo: 'Presupuestos pendientes de aprobación',
      mensaje: '4 órdenes esperan respuesta del cliente sobre el presupuesto.',
      fecha: isoDateTimeOffset(referenceDate, -1, 12, 40),
      leida: true,
      tipo: 'warning',
      route: 'presupuestos',
    },
  ];

  return {
    version: CURRENT_DATASET_VERSION,
    config,
    clients,
    vehicles,
    mechanics,
    services,
    suppliers,
    products,
    inventoryMovements,
    workOrders,
    appointments,
    quotes,
    invoices,
    notifications,
  };
}
