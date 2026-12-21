import { useEffect } from 'react';
import { Printer, X, Wrench } from 'lucide-react';
import { Button } from '../ui/button';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import { calculateDocumentTotals, calculateInvoicePaidAmount } from '../../utils/calculations';
import type { Client, DocumentLine, Invoice, Quote, Vehicle } from '../../models/types';

interface PrintDocumentModalProps {
  open: boolean;
  onClose: () => void;
  kind: 'quote' | 'invoice';
  doc: Quote | Invoice | null;
  client?: Client;
  vehicle?: Vehicle;
}

export function PrintDocumentModal({
  open,
  onClose,
  kind,
  doc,
  client,
  vehicle,
}: PrintDocumentModalProps) {
  const config = useWorkshopStore((s) => s.config);
  const { t, money, date, num, tLineKind, tQuoteStatus, tInvoiceStatus } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || !doc) return null;

  const isInvoice = kind === 'invoice';
  const invoice = isInvoice ? (doc as Invoice) : null;
  const quote = !isInvoice ? (doc as Quote) : null;
  const totals = calculateDocumentTotals(
    doc.lineas as DocumentLine[],
    doc.descuentoPorcentaje,
    doc.impuestoPorcentaje
  );
  const paid = invoice ? calculateInvoicePaidAmount(invoice) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] print-only-sheet"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-lg border border-slate-200 bg-white shadow-2xl print-only-sheet">
        {/* Toolbar */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-3.5 bg-slate-50 rounded-t-lg">
          <span className="text-sm font-semibold text-slate-800">{t.print.previewTitle}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              {t.print.printBtn}
            </Button>
            <Button variant="ghost" size="iconSm" onClick={onClose} aria-label={t.common.close}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div className="overflow-y-auto p-8 sm:p-10 text-slate-900 print-only-sheet">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b-2 border-[#0B1F3A] pb-6">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0B1F3A] text-white">
                  <Wrench className="h-4.5 w-4.5" />
                </div>
                <span className="font-display text-xl font-bold tracking-tight text-[#0B1F3A]">
                  {config.nombre}
                </span>
              </div>
              <div className="mt-3 space-y-0.5 text-xs text-slate-600">
                <p className="font-medium text-slate-800">{config.razonSocial}</p>
                <p>CIF: {config.cif}</p>
                <p>
                  {config.direccion}, {config.codigoPostal} {config.ciudad}
                </p>
                <p>
                  {config.telefono} · {config.email}
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="font-display text-2xl font-bold tracking-wide text-[#1D4ED8]">
                {isInvoice ? t.invoices.documentTitle : t.quotes.documentTitle}
              </p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {doc.numero}
              </p>
              <div className="mt-3 space-y-1 text-xs text-slate-600 tabular-nums">
                <p>
                  {t.print.issuedOn}:{' '}
                  <strong className="text-slate-900">
                    {date(isInvoice ? invoice!.fechaEmision : quote!.fecha)}
                  </strong>
                </p>
                <p>
                  {isInvoice ? t.print.dueDate : t.print.validUntil}:{' '}
                  <strong className="text-slate-900">
                    {date(isInvoice ? invoice!.fechaVencimiento : quote!.validoHasta)}
                  </strong>
                </p>
                <p>
                  {t.print.status}:{' '}
                  <strong className="text-slate-900">
                    {isInvoice ? tInvoiceStatus(invoice!.estado) : tQuoteStatus(quote!.estado)}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          {/* Client & Vehicle */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 rounded-md border border-slate-200 bg-slate-50/50 p-4 text-xs">
            <div>
              <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                {t.print.clientData}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">
                {client ? `${client.nombre} ${client.apellidos}`.trim() : '—'}
              </p>
              {client && (
                <div className="mt-1 space-y-0.5 text-slate-600">
                  <p>{client.documentoFiscal}</p>
                  <p>
                    {client.direccion}, {client.ciudad}
                  </p>
                  <p>
                    {client.telefono} · {client.email}
                  </p>
                </div>
              )}
            </div>
            <div>
              <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                {t.print.vehicleData}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">
                {vehicle ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.anio})` : '—'}
              </p>
              {vehicle && (
                <div className="mt-1 space-y-0.5 text-slate-600 tabular-nums">
                  <p>
                    {t.vehicles.plate}: <span className="font-mono font-semibold">{vehicle.matricula}</span>
                  </p>
                  <p>
                    VIN: <span className="font-mono">{vehicle.vin}</span>
                  </p>
                  <p>
                    {t.vehicles.mileage}: {num(vehicle.kilometraje)} km
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Lines Table */}
          <table className="mt-6 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-2.5 text-left font-semibold">{t.print.type}</th>
                <th className="py-2.5 text-left font-semibold">{t.print.concept}</th>
                <th className="py-2.5 text-right font-semibold">{t.print.qty}</th>
                <th className="py-2.5 text-right font-semibold">{t.print.unitPrice}</th>
                <th className="py-2.5 text-right font-semibold">{t.print.amount}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {doc.lineas.map((line) => (
                <tr key={line.id}>
                  <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">
                    {tLineKind(line.tipo)}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-900">{line.descripcion}</td>
                  <td className="py-2.5 text-right tabular-nums text-slate-700">{line.cantidad}</td>
                  <td className="py-2.5 text-right tabular-nums text-slate-700">
                    {money(line.precioUnitario)}
                  </td>
                  <td className="py-2.5 text-right font-medium tabular-nums text-slate-900">
                    {money(line.cantidad * line.precioUnitario)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>{t.common.subtotal}</span>
                <span>{money(totals.subtotal)}</span>
              </div>
              {doc.descuentoPorcentaje > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>
                    {t.common.discount} ({doc.descuentoPorcentaje}%)
                  </span>
                  <span>-{money(totals.descuentoImporte)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>{t.common.taxBase}</span>
                <span>{money(totals.baseImponible)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {t.common.tax} ({doc.impuestoPorcentaje}%)
                </span>
                <span>{money(totals.impuestos)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-900 pt-2 text-base font-bold text-[#0B1F3A]">
                <span>{t.common.total}</span>
                <span>{money(totals.total)}</span>
              </div>
              {isInvoice && (
                <>
                  <div className="flex justify-between pt-1 text-emerald-700">
                    <span>{t.invoices.paidAmount}</span>
                    <span>{money(paid)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>{t.invoices.pendingAmount}</span>
                    <span>{money(Math.max(0, totals.total - paid))}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500">
            <p className="font-medium text-slate-700">{t.print.thankYou}</p>
            <p className="mt-1">{doc.notas || config.notaPieDocumentos}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
