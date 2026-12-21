import * as React from 'react';
import { addDays } from 'date-fns';
import { Plus, Search, Printer, Check, XCircle, Trash2, Send } from 'lucide-react';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { calculateDocumentTotals } from '../utils/calculations';
import { toInputDate } from '../utils/format';
import type { DocumentLine, LineItemKind, Quote, QuoteStatus } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog, StatusText, orderStatusTone } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { PrintDocumentModal } from '../components/shared/PrintDocumentModal';

const QUOTE_STATUSES: QuoteStatus[] = ['Borrador', 'Enviado', 'Aprobado', 'Rechazado', 'Expirado'];

export function QuotesPage() {
  const quotes = useWorkshopStore((s) => s.quotes);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const config = useWorkshopStore((s) => s.config);
  const addQuote = useWorkshopStore((s) => s.addQuote);
  const setQuoteStatus = useWorkshopStore((s) => s.setQuoteStatus);
  const deleteQuote = useWorkshopStore((s) => s.deleteQuote);

  const { t, money, date, tQuoteStatus, tLineKind } = useI18n();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [printQuote, setPrintQuote] = React.useState<Quote | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Quote | null>(null);

  // Builder state
  const [clientId, setClientId] = React.useState(clients[0]?.id ?? '');
  const [vehicleId, setVehicleId] = React.useState(vehicles[0]?.id ?? '');
  const [validUntil, setValidUntil] = React.useState(toInputDate(addDays(new Date(), 30)));
  const [discount, setDiscount] = React.useState('0');
  const [notes, setNotes] = React.useState('');
  const [lines, setLines] = React.useState<DocumentLine[]>([
    { id: 'ql-init-1', tipo: 'servicio', descripcion: 'Revisión integral y diagnosis', cantidad: 1, precioUnitario: 120 },
  ]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((qu) => {
      if (statusFilter !== 'all' && qu.estado !== statusFilter) return false;
      if (!q) return true;
      const c = clients.find((x) => x.id === qu.clientId);
      const v = vehicles.find((x) => x.id === qu.vehicleId);
      return (
        qu.numero.toLowerCase().includes(q) ||
        (c && `${c.nombre} ${c.apellidos}`.toLowerCase().includes(q)) ||
        (v && v.matricula.toLowerCase().includes(q))
      );
    });
  }, [quotes, clients, vehicles, search, statusFilter]);

  const draftTotals = React.useMemo(
    () => calculateDocumentTotals(lines, Number(discount) || 0, config.impuestoPorDefecto),
    [lines, discount, config.impuestoPorDefecto]
  );

  const openCreate = () => {
    const c = clients[0];
    const v = vehicles.find((x) => x.clientId === c?.id) ?? vehicles[0];
    setClientId(c?.id ?? '');
    setVehicleId(v?.id ?? '');
    setValidUntil(toInputDate(addDays(new Date(), 30)));
    setDiscount('0');
    setNotes(config.notaPieDocumentos);
    setLines([
      { id: `l-${Date.now()}`, tipo: 'servicio', descripcion: 'Mantenimiento preventivo', cantidad: 1, precioUnitario: 145 },
    ]);
    setCreateOpen(true);
  };

  const handleSaveQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) return;
    addQuote({
      clientId,
      vehicleId,
      fecha: toInputDate(),
      validoHasta: validUntil,
      estado: 'Borrador',
      lineas: lines.filter((l) => l.descripcion.trim().length > 0),
      descuentoPorcentaje: Math.min(100, Math.max(0, Number(discount) || 0)),
      impuestoPorcentaje: config.impuestoPorDefecto,
      notas: notes,
    });
    setCreateOpen(false);
  };

  const columns = React.useMemo<ColumnDef<Quote>[]>(
    () => [
      {
        key: 'numero',
        header: t.quotes.quoteNumber,
        sortable: true,
        sortValue: (q) => q.numero,
        render: (q) => <span className="font-mono font-semibold text-[#0B1F3A]">{q.numero}</span>,
      },
      {
        key: 'client',
        header: t.common.client,
        render: (q) => {
          const c = clients.find((x) => x.id === q.clientId);
          return <span className="font-medium text-slate-900">{c ? `${c.nombre} ${c.apellidos}`.trim() : '—'}</span>;
        },
      },
      {
        key: 'vehicle',
        header: t.common.vehicle,
        render: (q) => {
          const v = vehicles.find((x) => x.id === q.vehicleId);
          return v ? (
            <span className="text-xs text-slate-700">
              {v.marca} {v.modelo} · <span className="font-mono text-slate-500">{v.matricula}</span>
            </span>
          ) : (
            '—'
          );
        },
      },
      {
        key: 'validoHasta',
        header: t.quotes.validUntil,
        sortable: true,
        sortValue: (q) => q.validoHasta,
        render: (q) => <span className="tabular-nums text-xs text-slate-600">{date(q.validoHasta)}</span>,
      },
      {
        key: 'estado',
        header: t.common.status,
        render: (q) => <StatusText label={tQuoteStatus(q.estado)} tone={orderStatusTone(q.estado)} />,
      },
      {
        key: 'total',
        header: t.common.total,
        align: 'right',
        sortable: true,
        sortValue: (q) => calculateDocumentTotals(q.lineas, q.descuentoPorcentaje, q.impuestoPorcentaje).total,
        render: (q) => (
          <span className="font-mono font-semibold tabular-nums text-slate-900">
            {money(calculateDocumentTotals(q.lineas, q.descuentoPorcentaje, q.impuestoPorcentaje).total)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (q) => (
          <div className="flex items-center justify-end gap-1">
            {q.estado === 'Borrador' && (
              <Button variant="ghost" size="iconSm" onClick={() => setQuoteStatus(q.id, 'Enviado')} title={t.quotes.markSent} aria-label={t.quotes.markSent}>
                <Send className="h-3.5 w-3.5 text-blue-700" />
              </Button>
            )}
            {(q.estado === 'Borrador' || q.estado === 'Enviado') && (
              <>
                <Button variant="ghost" size="iconSm" onClick={() => setQuoteStatus(q.id, 'Aprobado')} title={t.quotes.markApproved} aria-label={t.quotes.markApproved}>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                </Button>
                <Button variant="ghost" size="iconSm" onClick={() => setQuoteStatus(q.id, 'Rechazado')} title={t.quotes.markRejected} aria-label={t.quotes.markRejected}>
                  <XCircle className="h-3.5 w-3.5 text-amber-700" />
                </Button>
              </>
            )}
            <Button variant="ghost" size="iconSm" onClick={() => setPrintQuote(q)} title={t.common.print} aria-label={t.common.print}>
              <Printer className="h-3.5 w-3.5 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(q)} aria-label={t.common.delete}>
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [clients, vehicles, t, money, date, tQuoteStatus, setQuoteStatus]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.quotes.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.quotes.subtitle}</p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t.quotes.newQuote}
        </Button>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.quotes.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[160px]">
            <option value="all">{t.common.all}</option>
            {QUOTE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tQuoteStatus(s)}
              </option>
            ))}
          </Select>
        </div>
        <DataTable data={filtered} columns={columns} pageSize={10} />
      </Card>

      {/* Builder Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title={t.quotes.newQuote} size="lg">
        <form onSubmit={handleSaveQuote} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>{t.common.client}</Label>
              <Select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  const first = vehicles.find((v) => v.clientId === e.target.value);
                  if (first) setVehicleId(first.id);
                }}
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.apellidos}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.vehicle}</Label>
              <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.matricula} · {v.marca} {v.modelo}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.quotes.validUntil}</Label>
              <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <Label>{t.quotes.lines}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { id: `l-${Date.now()}`, tipo: 'repuesto', descripcion: '', cantidad: 1, precioUnitario: 0 },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {t.quotes.addLine}
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-3">
                    <Select
                      value={line.tipo}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, tipo: e.target.value as LineItemKind } : l))
                        )
                      }
                    >
                      <option value="servicio">{tLineKind('servicio')}</option>
                      <option value="mano_obra">{tLineKind('mano_obra')}</option>
                      <option value="repuesto">{tLineKind('repuesto')}</option>
                      <option value="externo">{tLineKind('externo')}</option>
                    </Select>
                  </div>
                  <div className="col-span-4">
                    <Input
                      value={line.descripcion}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, descripcion: e.target.value } : l)))
                      }
                      placeholder={t.common.description}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      min="0.25"
                      step="0.25"
                      value={line.cantidad}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, cantidad: Number(e.target.value) || 0 } : l))
                        )
                      }
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.5"
                      value={line.precioUnitario}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, precioUnitario: Number(e.target.value) || 0 } : l))
                        )
                      }
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                      aria-label={t.common.delete}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t.orders.discountPct}</Label>
                <Input type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.common.notes}</Label>
                <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div className="rounded-md bg-slate-50 p-4 space-y-1.5 text-xs tabular-nums self-end">
              <div className="flex justify-between text-slate-600">
                <span>{t.common.subtotal}</span>
                <span>{money(draftTotals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {t.common.tax} ({config.impuestoPorDefecto}%)
                </span>
                <span>{money(draftTotals.impuestos)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-[#0B1F3A]">
                <span>{t.common.total}</span>
                <span>{money(draftTotals.total)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>

      <PrintDocumentModal
        open={Boolean(printQuote)}
        onClose={() => setPrintQuote(null)}
        kind="quote"
        doc={printQuote}
        client={clients.find((c) => c.id === printQuote?.clientId)}
        vehicle={vehicles.find((v) => v.id === printQuote?.vehicleId)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteQuote(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.numero ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
