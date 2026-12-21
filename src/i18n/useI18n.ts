import { useWorkshopStore } from '../store/useWorkshopStore';
import { getDict } from './dictionary';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  formatDateTime,
  formatNumber,
} from '../utils/format';
import type {
  AppointmentStatus,
  ClientType,
  FuelType,
  InventoryMovementType,
  InvoiceStatus,
  LineItemKind,
  MechanicAvailability,
  MechanicLevel,
  PaymentMethod,
  Priority,
  QuoteStatus,
  ServiceCategory,
  Specialty,
  WorkOrderStatus,
  WorkflowStage,
} from '../models/types';

export function useI18n() {
  const lang = useWorkshopStore((s) => s.config.idioma);
  const currency = useWorkshopStore((s) => s.config.moneda);
  const setLanguage = useWorkshopStore((s) => s.setLanguage);
  const t = getDict(lang);

  return {
    lang,
    currency,
    setLanguage,
    t,
    money: (val: number) => formatCurrency(val, currency, lang),
    moneyCompact: (val: number) => formatCurrencyCompact(val, currency, lang),
    date: (str?: string, pattern?: string) => formatDate(str, pattern, lang),
    dateTime: (str?: string) => formatDateTime(str, lang),
    num: (val: number) => formatNumber(val, lang),
    tOrderStatus: (s: WorkOrderStatus) => t.enums.workOrderStatus[s] ?? s,
    tStage: (s: WorkflowStage) => t.enums.workflowStage[s] ?? s,
    tPriority: (p: Priority) => t.enums.priority[p] ?? p,
    tSpecialty: (sp: Specialty) => t.enums.specialty[sp] ?? sp,
    tCategory: (c: ServiceCategory) => t.enums.serviceCategory[c] ?? c,
    tAvailability: (a: MechanicAvailability) => t.enums.availability[a] ?? a,
    tLevel: (l: MechanicLevel) => t.enums.mechanicLevel[l] ?? l,
    tAppointmentStatus: (s: AppointmentStatus) => t.enums.appointmentStatus[s] ?? s,
    tQuoteStatus: (s: QuoteStatus) => t.enums.quoteStatus[s] ?? s,
    tInvoiceStatus: (s: InvoiceStatus) => t.enums.invoiceStatus[s] ?? s,
    tPaymentMethod: (m: PaymentMethod) => t.enums.paymentMethod[m] ?? m,
    tFuel: (f: FuelType) => t.enums.fuel[f] ?? f,
    tClientType: (ct: ClientType) => t.enums.clientType[ct] ?? ct,
    tLineKind: (lk: LineItemKind) => t.enums.lineKind[lk] ?? lk,
    tMovementType: (mt: InventoryMovementType) => t.enums.movementType[mt] ?? mt,
  };
}
