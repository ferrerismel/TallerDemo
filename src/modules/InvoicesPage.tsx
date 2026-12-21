import * as React from 'react';
import { Search, Printer, CreditCard, Download, Ban } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { paymentSchema } from '../validations/schemas';
import {
  calculateDocumentTotals,
  calculateInvoicePaidAmount,
  calculateInvoicePendingAmount,
} from '../utils/calculations';
import { exportToCsv, toInputDate } from '../utils/format';
import type { Invoice, InvoiceStatus, PaymentMethod } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { StatusText, orderStatusTone } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { PrintDocumentModal } from '../components/shared/PrintDocumentModal';

type PaymentFormValues = z.input<typeof paymentSchema>;

const INVOICE_STATUSES: InvoiceStatus[] = ['Pendiente', 'Parcial', 'Pagada', 'Vencida', 'Anulada'];
const METHODS: PaymentMethod[] = ['Tarjeta', 'Transferencia', 'Efectivo', 'Financiación'];

export function InvoicesPage() {
  const invoices = useWorkshopStore((s) => s.invoices);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const recordPayment = useWorkshopStore((s) => s.recordInvoicePayment);
  const voidInvoice = useWorkshopStore((s) => s.voidInvoice);

  const { t, money, date, tInvoiceStatus, tPaymentMethod } = useI18n();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [printInvoice, setPrintInvoice] = React.useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = React.useState<Invoice | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.estado !== statusFilter) return false;
      if (!q) return true;
      const c = clients.find((x) => x.id === inv.clientId);
      const v = vehicles.find((x) => x.id === inv.vehicleId);
      return (
        inv.numero.toLowerCase().includes(q) ||
        (c && `${c.nombre} ${c.apellidos}`.toLowerCase().includes(q)) ||
        (v && v.matricula.toLowerCase().includes(q))
      );
    });
  }, [invoices, clients, vehicles, search, statusFilter]);

  const totalsSummary = React.useMemo(() => {
    let billed = 0;
    let paid = 0;
    let pending = 0;
    for (const inv of invoices) {
      if (inv.estado === 'Anulada') continue;
      billed += calculateDocumentTotals(inv.lineas, inv.descuentoPorcentaje, inv.impuestoPorcentaje).total;
      paid += calculateInvoicePaidAmount(inv);
      pending += calculateInvoicePendingAmount(inv);
    }
    return { billed, paid, pending };
  }, [invoices]);

  const payForm = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      importe: 0,
      metodo: 'Tarjeta',
      fecha: toInputDate(),
      referencia: '',
      notas: '',
    },
  });

  const openPayment = (inv: Invoice) => {
    const pending = calculateInvoicePendingAmount(inv);
    setPayInvoice(inv);
    payForm.reset({
      importe: pending,
      metodo: 'Tarjeta',
      fecha: toInputDate(),
      referencia: `COB-${Date.now().toString().slice(-4)}`,
      notas: '',
    });
  };

  const onSavePayment = (values: PaymentFormValues) => {
    if (!payInvoice) return;
    const parsed = paymentSchema.parse(values);
    recordPayment(payInvoice.id, parsed);
    setPayInvoice(null);
  };

  const columns = React.useMemo<ColumnDef<Invoice>[]>(
    () => [
      {
        key: 'numero',
        header: t.invoices.invoiceNumber,
        sortable: true,
        sortValue: (i) => i.numero,
        render: (i) => <span className="font-mono font-semibold text-[#0B1F3A]">{i.numero}</span>,
      },
      {
        key: 'client',
        header: t.common.client,
        render: (i) => {
          const c = clients.find((x) => x.id === i.clientId);
          return <span className="font-medium text-slate-900">{c ? `${c.nombre} ${c.apellidos}`.trim() : '—'}</span>;
        },
      },
      {
        key: 'fechaEmision',
        header: t.invoices.issueDate,
        sortable: true,
        sortValue: (i) => i.fechaEmision,
        render: (i) => <span className="tabular-nums text-xs text-slate-600">{date(i.fechaEmision)}</span>,
      },
      {
        key: 'fechaVencimiento',
        header: t.invoices.dueDate,
        render: (i) => <span className="tabular-nums text-xs text-slate-600">{date(i.fechaVencimiento)}</span>,
      },
      {
        key: 'estado',
        header: t.common.status,
        render: (i) => <StatusText label={tInvoiceStatus(i.estado)} tone={orderStatusTone(i.estado)} />,
      },
      {
        key: 'total',
        header: t.common.total,
        align: 'right',
        sortable: true,
        sortValue: (i) => calculateDocumentTotals(i.lineas, i.descuentoPorcentaje, i.impuestoPorcentaje).total,
        render: (i) => (
          <span className="font-mono font-semibold tabular-nums text-slate-900">
            {money(calculateDocumentTotals(i.lineas, i.descuentoPorcentaje, i.impuestoPorcentaje).total)}
          </span>
        ),
      },
      {
        key: 'pending',
        header: t.invoices.pendingAmount,
        align: 'right',
        render: (i) => {
          const p = calculateInvoicePendingAmount(i);
          return (
            <span className={`font-mono tabular-nums ${p > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'}`}>
              {money(p)}
            </span>
          );
        },
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (i) => {
          const pending = calculateInvoicePendingAmount(i);
          return (
            <div className="flex items-center justify-end gap-1">
              {pending > 0 && i.estado !== 'Anulada' && (
                <Button variant="ghost" size="iconSm" onClick={() => openPayment(i)} title={t.invoices.recordPayment} aria-label={t.invoices.recordPayment}>
                  <CreditCard className="h-4 w-4 text-emerald-700" />
                </Button>
              )}
              <Button variant="ghost" size="iconSm" onClick={() => setPrintInvoice(i)} title={t.common.print} aria-label={t.common.print}>
                <Printer className="h-4 w-4 text-slate-600" />
              </Button>
              {i.estado !== 'Anulada' && i.estado !== 'Pagada' && (
                <Button variant="ghost" size="iconSm" onClick={() => voidInvoice(i.id)} title={t.invoices.markVoid} aria-label={t.invoices.markVoid}>
                  <Ban className="h-3.5 w-3.5 text-red-600" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [clients, t, money, date, tInvoiceStatus, voidInvoice]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.invoices.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.invoices.subtitle}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            exportToCsv(
              'facturas.csv',
              [t.invoices.invoiceNumber, t.common.client, t.invoices.issueDate, t.invoices.dueDate, t.common.status, t.common.total, t.invoices.pendingAmount],
              filtered.map((inv) => {
                const c = clients.find((x) => x.id === inv.clientId);
                return [
                  inv.numero,
                  c ? `${c.nombre} ${c.apellidos}`.trim() : '',
                  inv.fechaEmision,
                  inv.fechaVencimiento,
                  tInvoiceStatus(inv.estado),
                  calculateDocumentTotals(inv.lineas, inv.descuentoPorcentaje, inv.impuestoPorcentaje).total.toFixed(2),
                  calculateInvoicePendingAmount(inv).toFixed(2),
                ];
              })
            )
          }
        >
          <Download className="h-4 w-4" />
          {t.common.exportCsv}
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="px-5 py-4">
          <p className="text-xs text-slate-500">{t.dashboard.chartBilled}</p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">{money(totalsSummary.billed)}</p>
        </Card>
        <Card className="px-5 py-4">
          <p className="text-xs text-slate-500">{t.invoices.paidAmount}</p>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">{money(totalsSummary.paid)}</p>
        </Card>
        <Card className="px-5 py-4">
          <p className="text-xs text-slate-500">{t.invoices.pendingAmount}</p>
          <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">{money(totalsSummary.pending)}</p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.invoices.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[160px]">
            <option value="all">{t.common.allF}</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tInvoiceStatus(s)}
              </option>
            ))}
          </Select>
        </div>
        <DataTable data={filtered} columns={columns} pageSize={10} />
      </Card>

      {/* Record Payment Modal */}
      <Dialog
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={payInvoice ? `${t.invoices.recordPayment} · ${payInvoice.numero}` : ''}
        size="sm"
      >
        {payInvoice && (
          <form onSubmit={payForm.handleSubmit(onSavePayment)} className="space-y-4">
            <div className="rounded-md bg-slate-50 px-3 py-2.5 text-xs flex justify-between tabular-nums">
              <span className="text-slate-600">{t.invoices.pendingAmount}</span>
              <strong className="font-mono text-slate-900">
                {money(calculateInvoicePendingAmount(payInvoice))}
              </strong>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t.common.amount}</Label>
                <Input type="number" step="0.01" min="0.01" {...payForm.register('importe')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.common.date}</Label>
                <Input type="date" {...payForm.register('fecha')} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t.invoices.paymentMethod}</Label>
              <Select {...payForm.register('metodo')}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tPaymentMethod(m)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.invoices.reference}</Label>
              <Input {...payForm.register('referencia')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.notes}</Label>
              <Textarea rows={2} {...payForm.register('notas')} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setPayInvoice(null)}>
                {t.common.cancel}
              </Button>
              <Button type="submit">{t.common.save}</Button>
            </div>
          </form>
        )}
      </Dialog>

      <PrintDocumentModal
        open={Boolean(printInvoice)}
        onClose={() => setPrintInvoice(null)}
        kind="invoice"
        doc={printInvoice}
        client={clients.find((c) => c.id === printInvoice?.clientId)}
        vehicle={vehicles.find((v) => v.id === printInvoice?.vehicleId)}
      />
    </div>
  );
}
