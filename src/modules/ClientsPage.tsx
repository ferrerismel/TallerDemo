import * as React from 'react';
import { Plus, Search, Pencil, Trash2, Download, Eye, Car, ClipboardList, Receipt } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { clientSchema } from '../validations/schemas';
import { calculateDocumentTotals } from '../utils/calculations';
import { exportToCsv } from '../utils/format';
import type { Client } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, Sheet } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog, EmptyState, StatusText, orderStatusTone } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { cn } from '../utils/cn';

type ClientFormValues = z.input<typeof clientSchema>;

export function ClientsPage() {
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const invoices = useWorkshopStore((s) => s.invoices);
  const selectedClientId = useWorkshopStore((s) => s.selectedClientId);
  const addClient = useWorkshopStore((s) => s.addClient);
  const updateClient = useWorkshopStore((s) => s.updateClient);
  const deleteClient = useWorkshopStore((s) => s.deleteClient);
  const navigate = useWorkshopStore((s) => s.navigate);

  const { t, money, date, tClientType, tOrderStatus, tInvoiceStatus } = useI18n();

  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'all' | 'particular' | 'empresa'>('all');
  const [detailId, setDetailId] = React.useState<string | null>(selectedClientId);
  const [detailTab, setDetailTab] = React.useState<'vehicles' | 'orders' | 'invoices'>('vehicles');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Client | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Client | null>(null);

  React.useEffect(() => {
    if (selectedClientId) setDetailId(selectedClientId);
  }, [selectedClientId]);

  const getClientTotalBilled = React.useCallback(
    (clientId: string) =>
      invoices
        .filter((i) => i.clientId === clientId && i.estado !== 'Anulada')
        .reduce(
          (sum, i) => sum + calculateDocumentTotals(i.lineas, i.descuentoPorcentaje, i.impuestoPorcentaje).total,
          0
        ),
    [invoices]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== 'all' && c.tipo !== typeFilter) return false;
      if (!q) return true;
      return (
        `${c.nombre} ${c.apellidos}`.toLowerCase().includes(q) ||
        c.documentoFiscal.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q)
      );
    });
  }, [clients, search, typeFilter]);

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      tipo: 'particular',
      nombre: '',
      apellidos: '',
      documentoFiscal: '',
      telefono: '',
      email: '',
      direccion: '',
      ciudad: 'Madrid',
      notas: '',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      tipo: 'particular',
      nombre: '',
      apellidos: '',
      documentoFiscal: '',
      telefono: '',
      email: '',
      direccion: '',
      ciudad: 'Madrid',
      notas: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    form.reset({
      tipo: c.tipo,
      nombre: c.nombre,
      apellidos: c.apellidos,
      documentoFiscal: c.documentoFiscal,
      telefono: c.telefono,
      email: c.email,
      direccion: c.direccion,
      ciudad: c.ciudad,
      notas: c.notas ?? '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: ClientFormValues) => {
    const parsed = clientSchema.parse(values);
    if (editing) updateClient(editing.id, parsed);
    else addClient(parsed);
    setModalOpen(false);
  };

  const columns = React.useMemo<ColumnDef<Client>[]>(
    () => [
      {
        key: 'nombre',
        header: t.common.client,
        sortable: true,
        sortValue: (c) => `${c.nombre} ${c.apellidos}`,
        render: (c) => (
          <div>
            <p className="font-semibold text-slate-900">{`${c.nombre} ${c.apellidos}`.trim()}</p>
            <p className="text-[11px] text-slate-500">
              {tClientType(c.tipo)} · {c.ciudad}
            </p>
          </div>
        ),
      },
      {
        key: 'documentoFiscal',
        header: t.clients.taxId,
        render: (c) => <span className="font-mono text-xs text-slate-700">{c.documentoFiscal}</span>,
      },
      {
        key: 'contacto',
        header: t.clients.phone,
        render: (c) => (
          <div className="text-xs">
            <p className="text-slate-800 tabular-nums">{c.telefono}</p>
            <p className="text-slate-500 truncate max-w-[190px]">{c.email}</p>
          </div>
        ),
      },
      {
        key: 'vehiculos',
        header: t.clients.vehiclesCount,
        align: 'center',
        sortable: true,
        sortValue: (c) => vehicles.filter((v) => v.clientId === c.id).length,
        render: (c) => (
          <span className="tabular-nums font-medium text-slate-800">
            {vehicles.filter((v) => v.clientId === c.id).length}
          </span>
        ),
      },
      {
        key: 'facturado',
        header: t.clients.totalBilled,
        align: 'right',
        sortable: true,
        sortValue: (c) => getClientTotalBilled(c.id),
        render: (c) => (
          <span className="font-mono font-semibold tabular-nums text-slate-900">
            {money(getClientTotalBilled(c.id))}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (c) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="iconSm" onClick={() => setDetailId(c.id)} aria-label={t.common.view}>
              <Eye className="h-4 w-4 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => openEdit(c)} aria-label={t.common.edit}>
              <Pencil className="h-4 w-4 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(c)} aria-label={t.common.delete}>
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [vehicles, t, money, tClientType, getClientTotalBilled]
  );

  const detailClient = clients.find((c) => c.id === detailId) ?? null;
  const detailVehicles = detailClient ? vehicles.filter((v) => v.clientId === detailClient.id) : [];
  const detailOrders = detailClient ? workOrders.filter((o) => o.clientId === detailClient.id) : [];
  const detailInvoices = detailClient ? invoices.filter((i) => i.clientId === detailClient.id) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.clients.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.clients.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportToCsv(
                'clientes.csv',
                [t.common.client, t.clients.type, t.clients.taxId, t.clients.phone, t.clients.email, t.clients.city, t.clients.totalBilled],
                filtered.map((c) => [
                  `${c.nombre} ${c.apellidos}`.trim(),
                  tClientType(c.tipo),
                  c.documentoFiscal,
                  c.telefono,
                  c.email,
                  c.ciudad,
                  getClientTotalBilled(c.id).toFixed(2),
                ])
              )
            }
          >
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t.clients.newClient}
          </Button>
        </div>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.clients.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <div className="flex items-center rounded-md bg-slate-100 p-0.5 self-start">
            {(['all', 'particular', 'empresa'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={cn(
                  'rounded px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap',
                  typeFilter === tp ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {tp === 'all' ? t.common.all : tClientType(tp)}
              </button>
            ))}
          </div>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(c) => setDetailId(c.id)}
          emptyState={
            <div className="p-6">
              <EmptyState title={t.clients.emptyTitle} description={t.clients.emptyDesc} actionLabel={t.clients.newClient} onAction={openCreate} />
            </div>
          }
        />
      </Card>

      {/* Client Detail Sheet */}
      <Sheet
        open={Boolean(detailClient)}
        onClose={() => setDetailId(null)}
        title={detailClient ? `${detailClient.nombre} ${detailClient.apellidos}`.trim() : ''}
        subtitle={detailClient ? `${tClientType(detailClient.tipo)} · ${detailClient.documentoFiscal}` : ''}
        wide
      >
        {detailClient && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500">{t.clients.phone}</p>
                <p className="mt-0.5 font-medium text-slate-900 tabular-nums">{detailClient.telefono}</p>
              </div>
              <div>
                <p className="text-slate-500">{t.clients.email}</p>
                <p className="mt-0.5 font-medium text-slate-900">{detailClient.email}</p>
              </div>
              <div>
                <p className="text-slate-500">{t.clients.address}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {detailClient.direccion}, {detailClient.ciudad}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{t.clients.totalBilled}</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#0B1F3A] tabular-nums">
                  {money(getClientTotalBilled(detailClient.id))}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{t.clients.registeredAt}</p>
                <p className="mt-0.5 font-medium text-slate-900 tabular-nums">{date(detailClient.fechaRegistro)}</p>
              </div>
            </div>

            <div className="flex border-b border-slate-200 gap-4">
              {([
                ['vehicles', `${t.clients.tabVehicles} (${detailVehicles.length})`],
                ['orders', `${t.clients.tabOrders} (${detailOrders.length})`],
                ['invoices', `${t.clients.tabInvoices} (${detailInvoices.length})`],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDetailTab(k)}
                  className={cn(
                    'pb-2.5 text-xs font-semibold border-b-2 cursor-pointer transition-colors',
                    detailTab === k ? 'border-[#1D4ED8] text-[#1D4ED8]' : 'border-transparent text-slate-500 hover:text-slate-900'
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {detailTab === 'vehicles' && (
              <div className="space-y-2">
                {detailVehicles.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.common.noData}</p>
                ) : (
                  detailVehicles.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setDetailId(null);
                        navigate('vehiculos', v.id);
                      }}
                      className="flex w-full items-center justify-between rounded-md border border-slate-200 p-3 text-left text-xs hover:border-blue-300 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Car className="h-4 w-4 text-slate-400" />
                        <span>
                          <strong className="text-slate-900">
                            {v.marca} {v.modelo}
                          </strong>{' '}
                          <span className="text-slate-500">({v.anio})</span>
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-slate-800">{v.matricula}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            {detailTab === 'orders' && (
              <div className="space-y-2">
                {detailOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.common.noData}</p>
                ) : (
                  detailOrders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setDetailId(null);
                        navigate('orden-detalle', o.id);
                      }}
                      className="flex w-full items-center justify-between rounded-md border border-slate-200 p-3 text-left text-xs hover:border-blue-300 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ClipboardList className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="min-w-0">
                          <span className="font-mono font-semibold text-slate-900">{o.numero}</span>
                          <p className="text-slate-500 truncate">{o.problemaReportado}</p>
                        </span>
                      </span>
                      <StatusText label={tOrderStatus(o.estado)} tone={orderStatusTone(o.estado)} />
                    </button>
                  ))
                )}
              </div>
            )}

            {detailTab === 'invoices' && (
              <div className="space-y-2">
                {detailInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.common.noData}</p>
                ) : (
                  detailInvoices.map((inv) => {
                    const tot = calculateDocumentTotals(inv.lineas, inv.descuentoPorcentaje, inv.impuestoPorcentaje).total;
                    return (
                      <div key={inv.id} className="flex items-center justify-between rounded-md border border-slate-200 p-3 text-xs">
                        <span className="flex items-center gap-2.5">
                          <Receipt className="h-4 w-4 text-slate-400" />
                          <span>
                            <span className="font-mono font-semibold text-slate-900">{inv.numero}</span>
                            <p className="text-slate-500 tabular-nums">{date(inv.fechaEmision)}</p>
                          </span>
                        </span>
                        <div className="text-right tabular-nums">
                          <p className="font-mono font-semibold text-slate-900">{money(tot)}</p>
                          <StatusText label={tInvoiceStatus(inv.estado)} tone={orderStatusTone(inv.estado)} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => openEdit(detailClient)}>
                <Pencil className="h-3.5 w-3.5" />
                {t.clients.editClient}
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      {/* Create/Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.clients.editClient : t.clients.newClient}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t.clients.type}</Label>
              <Select {...form.register('tipo')}>
                <option value="particular">{tClientType('particular')}</option>
                <option value="empresa">{tClientType('empresa')}</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.clients.taxId}</Label>
              <Input {...form.register('documentoFiscal')} />
              {form.formState.errors.documentoFiscal && (
                <p className="text-[11px] text-red-600">{form.formState.errors.documentoFiscal.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t.settings.name}</Label>
              <Input {...form.register('nombre')} />
              {form.formState.errors.nombre && (
                <p className="text-[11px] text-red-600">{form.formState.errors.nombre.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Apellidos / Surname</Label>
              <Input {...form.register('apellidos')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clients.phone}</Label>
              <Input {...form.register('telefono')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clients.email}</Label>
              <Input type="email" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-[11px] text-red-600">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-1">
              <Label>{t.clients.address}</Label>
              <Input {...form.register('direccion')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clients.city}</Label>
              <Input {...form.register('ciudad')} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t.common.notes}</Label>
            <Textarea rows={2} {...form.register('notas')} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteClient(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.nombre ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
