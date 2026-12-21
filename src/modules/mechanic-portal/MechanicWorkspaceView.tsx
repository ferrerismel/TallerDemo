import * as React from 'react';
import { addDays } from 'date-fns';
import {
  Calendar,
  Clock,
  Play,
  ArrowRight,
  Users,
  ClipboardList,
  CheckCircle2,
  Wrench,
  TrendingUp,
} from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import {
  calculateMechanicPortalStats,
  getAppointmentsForMechanic,
  getOrderEstimatedHours,
  getOrderLoggedHours,
  getOrdersForMechanic,
} from '../../utils/calculations';
import { getInitials, toInputDate } from '../../utils/format';
import type { Mechanic, Priority, WorkOrder, WorkOrderStatus } from '../../models/types';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select } from '../../components/ui/controls';
import { EmptyState, StatusText, orderStatusTone } from '../../components/ui/feedback';

const ORDER_STATUSES: WorkOrderStatus[] = [
  'Recibida',
  'En diagnóstico',
  'Presupuesto pendiente',
  'En reparación',
  'Terminada',
  'Entregada',
];

const PRIORITIES: Priority[] = ['Urgente', 'Alta', 'Media', 'Baja'];

export function MechanicWorkspaceView({ mechanic }: { mechanic: Mechanic }) {
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const services = useWorkshopStore((s) => s.services);
  const appointments = useWorkshopStore((s) => s.appointments);
  const setPortalOrderId = useWorkshopStore((s) => s.setPortalOrderId);
  const mechanicUpdateOrderStatus = useWorkshopStore((s) => s.mechanicUpdateOrderStatus);

  const { t, date, tOrderStatus, tPriority, tSpecialty, tLevel, tAvailability, tAppointmentStatus } = useI18n();
  const mp = t.mechanicPortal;

  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [priorityFilter, setPriorityFilter] = React.useState<string>('all');
  const [dateFilter, setDateFilter] = React.useState<'all' | 'today' | 'upcoming' | 'overdue'>('all');

  const todayIso = toInputDate();
  const plus3Iso = toInputDate(addDays(new Date(), 3));

  const myOrders = React.useMemo(
    () => getOrdersForMechanic(workOrders, mechanic.id),
    [workOrders, mechanic.id]
  );

  const stats = React.useMemo(
    () => calculateMechanicPortalStats(mechanic, workOrders),
    [mechanic, workOrders]
  );

  const myAppointments = React.useMemo(
    () => getAppointmentsForMechanic(appointments, mechanic.id, todayIso).slice(0, 5),
    [appointments, mechanic.id, todayIso]
  );

  const filteredOrders = React.useMemo(() => {
    const priorityRank = (p: Priority) => PRIORITIES.indexOf(p);
    return myOrders
      .filter((o) => {
        if (statusFilter !== 'all' && o.estado !== statusFilter) return false;
        if (priorityFilter !== 'all' && o.prioridad !== priorityFilter) return false;
        if (dateFilter === 'today' && o.fechaEntregaEstimada !== todayIso) return false;
        if (dateFilter === 'upcoming' && (o.fechaEntregaEstimada < todayIso || o.fechaEntregaEstimada > plus3Iso)) {
          return false;
        }
        if (
          dateFilter === 'overdue' &&
          (o.fechaEntregaEstimada >= todayIso || o.estado === 'Terminada' || o.estado === 'Entregada' || o.estado === 'Cancelada')
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const activeA = a.estado === 'Entregada' || a.estado === 'Cancelada' ? 1 : 0;
        const activeB = b.estado === 'Entregada' || b.estado === 'Cancelada' ? 1 : 0;
        if (activeA !== activeB) return activeA - activeB;
        return priorityRank(a.prioridad) - priorityRank(b.prioridad);
      });
  }, [myOrders, statusFilter, priorityFilter, dateFilter, todayIso, plus3Iso]);

  const handleQuickStart = (order: WorkOrder) => {
    const nextStatus: WorkOrderStatus = order.estado === 'Recibida' ? 'En diagnóstico' : 'En reparación';
    mechanicUpdateOrderStatus(order.id, mechanic.id, nextStatus, {
      accion: nextStatus === 'En diagnóstico' ? mp.startWork : mp.btnRepair,
    });
  };

  return (
    <div className="space-y-6">
      {/* Personal Profile Banner */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {mechanic.avatarUrl ? (
                <img
                  src={mechanic.avatarUrl}
                  alt={`${mechanic.nombre} ${mechanic.apellidos}`}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] text-lg font-bold text-white">
                  {getInitials(mechanic.nombre, mechanic.apellidos)}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0B1F3A]">
                    {mechanic.nombre} {mechanic.apellidos}
                  </h1>
                  <StatusText
                    label={tAvailability(mechanic.disponibilidad)}
                    tone={orderStatusTone(mechanic.disponibilidad)}
                  />
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                  {tLevel(mechanic.nivel)} · {mechanic.especialidades.map((sp) => tSpecialty(sp)).join(' · ')}
                </p>
              </div>
            </div>

            <div className="w-full md:w-56 shrink-0">
              <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                <span className="font-medium text-slate-600 flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  {mp.productivity}
                </span>
                <span className="font-bold text-[#0B1F3A]">{stats.productividad}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all"
                  style={{ width: `${Math.min(100, stats.productividad)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {stats.horasTrabajadas} / {stats.horasObjetivo}h
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">{mp.assignedOrders}</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
                {stats.asignadas}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-700">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">{mp.pendingJobs}</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
                {stats.pendientes}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-50 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">{mp.inProgressJobs}</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#1D4ED8] tabular-nums">
                {stats.enCurso}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-[#1D4ED8]">
              <Wrench className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">{mp.completedJobs}</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
                {stats.terminadas}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid: Orders + Upcoming Appointments */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              {mp.myOrders} ({filteredOrders.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={mp.filterStatus}
                className="min-h-[40px]"
              >
                <option value="all">{mp.filterStatus}: {t.common.all}</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {tOrderStatus(st)}
                  </option>
                ))}
              </Select>
              <Select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label={mp.filterPriority}
                className="min-h-[40px]"
              >
                <option value="all">{mp.filterPriority}: {t.common.allF}</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {tPriority(p)}
                  </option>
                ))}
              </Select>
              <Select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
                aria-label={mp.filterDate}
                className="min-h-[40px]"
              >
                <option value="all">{mp.dateAll}</option>
                <option value="today">{mp.dateToday}</option>
                <option value="upcoming">{mp.dateUpcoming}</option>
                <option value="overdue">{mp.dateOverdue}</option>
              </Select>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              title={mp.emptyOrders}
              actionLabel={t.common.clearFilters}
              onAction={() => {
                setStatusFilter('all');
                setPriorityFilter('all');
                setDateFilter('all');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredOrders.map((order) => {
                const client = clients.find((c) => c.id === order.clientId);
                const vehicle = vehicles.find((v) => v.id === order.vehicleId);
                const estHours = getOrderEstimatedHours(order);
                const loggedHours = getOrderLoggedHours(order);
                const isLead = order.mecanicoId === mechanic.id;
                const primaryService =
                  order.tareas[0]?.descripcion ?? tSpecialty(order.especialidadPrincipal);
                const canQuickStart =
                  order.estado === 'Recibida' || order.estado === 'Presupuesto pendiente';

                return (
                  <Card key={order.id} className="overflow-hidden transition-colors hover:border-blue-300">
                    <CardContent className="p-4 sm:p-5 space-y-4">
                      {/* Card Header */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span className="font-mono text-base font-bold text-[#0B1F3A]">
                              {order.numero}
                            </span>
                            <StatusText
                              label={tPriority(order.prioridad)}
                              tone={orderStatusTone(order.prioridad)}
                            />
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <StatusText
                              label={tOrderStatus(order.estado)}
                              tone={orderStatusTone(order.estado)}
                            />
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {vehicle ? `${vehicle.marca} ${vehicle.modelo}` : '—'}{' '}
                            <span className="font-mono text-xs font-medium text-slate-500">
                              {vehicle?.matricula}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {client ? `${client.nombre} ${client.apellidos}`.trim() : '—'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          <Users className="h-3.5 w-3.5" />
                          <span>{isLead ? mp.leadBadge : mp.collaboratorBadge}</span>
                        </div>
                      </div>

                      {/* Technical summary grid */}
                      <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                        <div>
                          <span className="text-slate-500">{mp.requestedService}: </span>
                          <span className="font-semibold text-slate-900">{primaryService}</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">{order.problemaReportado}</p>
                        <div className="rounded-md bg-slate-50 px-3 py-2 text-slate-600">
                          <span className="font-semibold text-slate-700">{mp.diagnosisLabel}: </span>
                          {order.diagnosticoTecnico || mp.noDiagnosis}
                        </div>
                      </div>

                      {/* Dates & Hours */}
                      <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs tabular-nums">
                        <div>
                          <p className="text-[11px] text-slate-500">{mp.receptionDate}</p>
                          <p className="font-semibold text-slate-800">{date(order.fechaRecepcion, 'dd MMM')}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">{mp.deliveryDate}</p>
                          <p
                            className={`font-semibold ${
                              order.fechaEntregaEstimada < todayIso &&
                              order.estado !== 'Terminada' &&
                              order.estado !== 'Entregada'
                                ? 'text-red-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {date(order.fechaEntregaEstimada, 'dd MMM')}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">{mp.estimatedTime}</p>
                          <p className="font-semibold text-slate-800">
                            {estHours}h
                            {loggedHours > 0 ? ` (${loggedHours}h)` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Touch-friendly Actions */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          className="flex-1 min-h-[44px]"
                          onClick={() => setPortalOrderId(order.id)}
                        >
                          {mp.openOrder}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                        {canQuickStart && (
                          <Button
                            variant="outline"
                            className="min-h-[44px]"
                            onClick={() => handleQuickStart(order)}
                          >
                            <Play className="h-4 w-4" />
                            {mp.startWork}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Upcoming Appointments */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-[#1D4ED8]" />
                {mp.upcomingAppointments}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {myAppointments.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">{mp.noAppointments}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {myAppointments.map((apt) => {
                    const cli = clients.find((c) => c.id === apt.clientId);
                    const veh = vehicles.find((v) => v.id === apt.vehicleId);
                    const srv = services.find((s) => s.id === apt.serviceId);
                    return (
                      <li key={apt.id} className="px-5 py-3.5 text-xs space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {srv?.nombre ?? apt.motivo}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap tabular-nums">
                            {date(apt.fecha, 'dd MMM')} · {apt.horaInicio}
                          </span>
                        </div>
                        <p className="text-slate-600">
                          {veh ? `${veh.marca} ${veh.modelo} (${veh.matricula})` : '—'}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-slate-500">
                          <span className="truncate">{cli ? `${cli.nombre} ${cli.apellidos}`.trim() : '—'}</span>
                          <StatusText
                            label={tAppointmentStatus(apt.estado)}
                            tone={orderStatusTone(apt.estado)}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
