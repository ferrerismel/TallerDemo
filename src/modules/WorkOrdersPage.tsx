import * as React from 'react';
import { addDays } from 'date-fns';
import { Plus, Download, Search, Eye, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { workOrderCreateSchema } from '../validations/schemas';
import { calculateWorkOrderCosts } from '../utils/calculations';
import { exportToCsv, toInputDate } from '../utils/format';
import type { Priority, Specialty, WorkOrder, WorkOrderStatus } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog, EmptyState, StatusText, orderStatusTone } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';

type CreateOrderValues = z.input<typeof workOrderCreateSchema>;

const ORDER_STATUSES: WorkOrderStatus[] = [
  'Recibida',
  'En diagnóstico',
  'Presupuesto pendiente',
  'En reparación',
  'Terminada',
  'Entregada',
  'Cancelada',
];

const PRIORITIES: Priority[] = ['Baja', 'Media', 'Alta', 'Urgente'];
const SPECIALTIES: Specialty[] = [
  'Mecánica general',
  'Electricidad',
  'Electrónica y diagnóstico',
  'Chapa',
  'Pintura',
  'Neumáticos',
  'Aire acondicionado',
];

export function WorkOrdersPage() {
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const addWorkOrder = useWorkshopStore((s) => s.addWorkOrder);
  const deleteWorkOrder = useWorkshopStore((s) => s.deleteWorkOrder);
  const setWorkOrderStatus = useWorkshopStore((s) => s.setWorkOrderStatus);
  const navigate = useWorkshopStore((s) => s.navigate);

  const { t, money, date, tOrderStatus, tPriority, tSpecialty, tStage } = useI18n();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [priorityFilter, setPriorityFilter] = React.useState<string>('all');
  const [mechanicFilter, setMechanicFilter] = React.useState<string>('all');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<WorkOrder | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return workOrders.filter((o) => {
      if (statusFilter !== 'all' && o.estado !== statusFilter) return false;
      if (priorityFilter !== 'all' && o.prioridad !== priorityFilter) return false;
      if (
        mechanicFilter !== 'all' &&
        o.mecanicoId !== mechanicFilter &&
        !o.mecanicosParticipantes.includes(mechanicFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const cli = clients.find((c) => c.id === o.clientId);
      const veh = vehicles.find((v) => v.id === o.vehicleId);
      return (
        o.numero.toLowerCase().includes(q) ||
        o.problemaReportado.toLowerCase().includes(q) ||
        (cli && `${cli.nombre} ${cli.apellidos}`.toLowerCase().includes(q)) ||
        (veh && (veh.matricula.toLowerCase().includes(q) || `${veh.marca} ${veh.modelo}`.toLowerCase().includes(q)))
      );
    });
  }, [workOrders, clients, vehicles, search, statusFilter, priorityFilter, mechanicFilter]);

  const form = useForm<CreateOrderValues>({
    resolver: zodResolver(workOrderCreateSchema),
    defaultValues: {
      clientId: clients[0]?.id ?? '',
      vehicleId: vehicles[0]?.id ?? '',
      mecanicoId: mechanics[0]?.id ?? '',
      prioridad: 'Media',
      especialidadPrincipal: 'Mecánica general',
      fechaEntregaEstimada: toInputDate(addDays(new Date(), 3)),
      kilometraje: vehicles[0]?.kilometraje ?? 0,
      nivelCombustible: 50,
      estadoExterior: 'Sin daños visibles',
      problemaReportado: '',
      observacionesRecepcion: '',
    },
  });

  const watchedClientId = form.watch('clientId');
  const clientVehicles = React.useMemo(
    () => vehicles.filter((v) => v.clientId === watchedClientId),
    [vehicles, watchedClientId]
  );

  const openCreate = () => {
    const c = clients[0];
    const v = vehicles.find((veh) => veh.clientId === c?.id) ?? vehicles[0];
    form.reset({
      clientId: c?.id ?? '',
      vehicleId: v?.id ?? '',
      mecanicoId: mechanics[0]?.id ?? '',
      prioridad: 'Media',
      especialidadPrincipal: 'Mecánica general',
      fechaEntregaEstimada: toInputDate(addDays(new Date(), 3)),
      kilometraje: v?.kilometraje ?? 0,
      nivelCombustible: 50,
      estadoExterior: 'Sin daños apreciables en carrocería',
      problemaReportado: '',
      observacionesRecepcion: '',
    });
    setCreateOpen(true);
  };

  const onSubmit = (values: CreateOrderValues) => {
    const parsed = workOrderCreateSchema.parse(values);
    const created = addWorkOrder(parsed);
    setCreateOpen(false);
    navigate('orden-detalle', created.id);
  };

  const handleExport = () => {
    exportToCsv(
      'ordenes-trabajo.csv',
      [
        t.orders.orderNumber,
        t.common.client,
        t.common.vehicle,
        t.vehicles.plate,
        t.common.mechanic,
        t.orders.receptionDate,
        t.common.priority,
        t.common.status,
        t.common.total,
      ],
      filtered.map((o) => {
        const c = clients.find((x) => x.id === o.clientId);
        const v = vehicles.find((x) => x.id === o.vehicleId);
        const m = mechanics.find((x) => x.id === o.mecanicoId);
        return [
          o.numero,
          c ? `${c.nombre} ${c.apellidos}`.trim() : '',
          v ? `${v.marca} ${v.modelo}` : '',
          v?.matricula ?? '',
          m ? `${m.nombre} ${m.apellidos}` : '',
          o.fechaRecepcion,
          tPriority(o.prioridad),
          tOrderStatus(o.estado),
          calculateWorkOrderCosts(o).total.toFixed(2),
        ];
      })
    );
  };

  const columns = React.useMemo<ColumnDef<WorkOrder>[]>(
    () => [
      {
        key: 'numero',
        header: t.orders.orderNumber,
        sortable: true,
        sortValue: (o) => o.numero,
        render: (o) => (
          <div>
            <span className="font-mono font-semibold text-[#0B1F3A]">{o.numero}</span>
            <p className="text-[11px] text-slate-500 whitespace-nowrap">{tStage(o.etapaActual)}</p>
          </div>
        ),
      },
      {
        key: 'cliente',
        header: t.common.client,
        sortable: true,
        sortValue: (o) => clients.find((c) => c.id === o.clientId)?.nombre ?? '',
        render: (o) => {
          const c = clients.find((x) => x.id === o.clientId);
          return <span className="font-medium text-slate-900">{c ? `${c.nombre} ${c.apellidos}`.trim() : '—'}</span>;
        },
      },
      {
        key: 'vehiculo',
        header: t.common.vehicle,
        render: (o) => {
          const v = vehicles.find((x) => x.id === o.vehicleId);
          return v ? (
            <div>
              <p className="text-slate-900 whitespace-nowrap">
                {v.marca} {v.modelo}
              </p>
              <p className="font-mono text-[11px] text-slate-500">{v.matricula}</p>
            </div>
          ) : (
            '—'
          );
        },
      },
      {
        key: 'mecanico',
        header: t.common.mechanic,
        render: (o) => {
          const m = mechanics.find((x) => x.id === o.mecanicoId);
          const extraCount = o.mecanicosParticipantes.filter((id) => id !== o.mecanicoId).length;
          return (
            <span className="text-slate-700 whitespace-nowrap">
              {m ? `${m.nombre} ${m.apellidos}` : '—'}
              {extraCount > 0 && (
                <span className="ml-1.5 text-[11px] font-semibold text-[#1D4ED8]">
                  +{extraCount}
                </span>
              )}
            </span>
          );
        },
      },
      {
        key: 'fechaRecepcion',
        header: t.orders.receptionDate,
        sortable: true,
        sortValue: (o) => o.fechaRecepcion,
        render: (o) => <span className="tabular-nums whitespace-nowrap text-slate-600">{date(o.fechaRecepcion, 'dd MMM')}</span>,
      },
      {
        key: 'prioridad',
        header: t.common.priority,
        sortable: true,
        sortValue: (o) => PRIORITIES.indexOf(o.prioridad),
        render: (o) => <StatusText label={tPriority(o.prioridad)} tone={orderStatusTone(o.prioridad)} />,
      },
      {
        key: 'estado',
        header: t.common.status,
        sortable: true,
        sortValue: (o) => o.estado,
        render: (o) => (
          <div onClick={(e) => e.stopPropagation()}>
            <select
              value={o.estado}
              onChange={(e) => setWorkOrderStatus(o.id, e.target.value as WorkOrderStatus)}
              aria-label={`${t.orders.changeStatus} ${o.numero}`}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none cursor-pointer"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {tOrderStatus(st)}
                </option>
              ))}
            </select>
          </div>
        ),
      },
      {
        key: 'total',
        header: t.common.total,
        align: 'right',
        sortable: true,
        sortValue: (o) => calculateWorkOrderCosts(o).total,
        render: (o) => (
          <span className="font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
            {money(calculateWorkOrderCosts(o).total)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (o) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => navigate('orden-detalle', o.id)}
              aria-label={`${t.common.view} ${o.numero}`}
            >
              <Eye className="h-4 w-4 text-slate-600" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => setDeleteTarget(o)}
              aria-label={`${t.common.delete} ${o.numero}`}
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [clients, vehicles, mechanics, t, money, date, tOrderStatus, tPriority, tStage, navigate, setWorkOrderStatus]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.orders.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.orders.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t.orders.newOrder}
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card>
        <div className="flex flex-col lg:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.orders.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-auto min-w-[160px]"
              aria-label={t.orders.filterStatus}
            >
              <option value="all">{t.common.allF} ({workOrders.length})</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {tOrderStatus(st)}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-auto min-w-[130px]"
              aria-label={t.orders.filterPriority}
            >
              <option value="all">{t.orders.filterPriority}</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {tPriority(p)}
                </option>
              ))}
            </Select>
            <Select
              value={mechanicFilter}
              onChange={(e) => setMechanicFilter(e.target.value)}
              className="w-auto min-w-[155px]"
              aria-label={t.orders.filterMechanic}
            >
              <option value="all">{t.agenda.allMechanics}</option>
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} {m.apellidos}
                </option>
              ))}
            </Select>
            {(search || statusFilter !== 'all' || priorityFilter !== 'all' || mechanicFilter !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setMechanicFilter('all');
                }}
              >
                {t.common.clearFilters}
              </Button>
            )}
          </div>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(o) => navigate('orden-detalle', o.id)}
          emptyState={
            <div className="p-6">
              <EmptyState
                title={t.orders.emptyTitle}
                description={t.orders.emptyDesc}
                actionLabel={t.orders.newOrder}
                onAction={openCreate}
              />
            </div>
          }
        />
      </Card>

      {/* Create Work Order Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.orders.newOrder}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="wo-client">{t.common.client}</Label>
              <Select
                id="wo-client"
                {...form.register('clientId')}
                onChange={(e) => {
                  form.setValue('clientId', e.target.value);
                  const first = vehicles.find((v) => v.clientId === e.target.value);
                  if (first) {
                    form.setValue('vehicleId', first.id);
                    form.setValue('kilometraje', first.kilometraje);
                  }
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
              <Label htmlFor="wo-vehicle">{t.common.vehicle}</Label>
              <Select
                id="wo-vehicle"
                {...form.register('vehicleId')}
                onChange={(e) => {
                  form.setValue('vehicleId', e.target.value);
                  const v = vehicles.find((x) => x.id === e.target.value);
                  if (v) form.setValue('kilometraje', v.kilometraje);
                }}
              >
                {(clientVehicles.length > 0 ? clientVehicles : vehicles).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.matricula} · {v.marca} {v.modelo}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-mech">{t.orders.responsibleMechanic}</Label>
              <Select id="wo-mech" {...form.register('mecanicoId')}>
                {mechanics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} {m.apellidos}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-spec">{t.mechanics.specialties}</Label>
              <Select id="wo-spec" {...form.register('especialidadPrincipal')}>
                {SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {tSpecialty(sp)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-prio">{t.common.priority}</Label>
              <Select id="wo-prio" {...form.register('prioridad')}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {tPriority(p)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-delivery">{t.orders.estimatedDelivery}</Label>
              <Input id="wo-delivery" type="date" {...form.register('fechaEntregaEstimada')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-km">{t.orders.mileage}</Label>
              <Input id="wo-km" type="number" min={0} {...form.register('kilometraje')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-fuel">{t.orders.fuelLevel} (%)</Label>
              <Input id="wo-fuel" type="number" min={0} max={100} {...form.register('nivelCombustible')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wo-ext">{t.orders.exteriorCondition}</Label>
            <Input id="wo-ext" {...form.register('estadoExterior')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wo-issue">{t.orders.reportedIssue}</Label>
            <Textarea id="wo-issue" rows={3} {...form.register('problemaReportado')} />
            {form.formState.errors.problemaReportado && (
              <p className="text-[11px] text-red-600">{form.formState.errors.problemaReportado.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wo-notes">{t.orders.receptionNotes}</Label>
            <Textarea id="wo-notes" rows={2} {...form.register('observacionesRecepcion')} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteWorkOrder(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.numero ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
