import * as React from 'react';
import {
  Car,
  ClipboardList,
  Wrench,
  CheckCircle2,
  Calendar,
  Euro,
  Clock,
  AlertTriangle,
  Plus,
  ArrowRight,
  Globe,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import {
  calculateDashboardMetrics,
  calculateMechanicPerformance,
  calculateMonthlyRevenue,
  calculateOrdersByStatus,
  getLowStockProducts,
} from '../utils/calculations';
import { calculatePortalBookingStats } from '../utils/booking';
import { toInputDate } from '../utils/format';
import { KpiStat } from '../components/shared/KpiStat';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { StatusText, orderStatusTone } from '../components/ui/feedback';

const STATUS_COLORS: Record<string, string> = {
  Recibida: '#64748B',
  'En diagnóstico': '#0EA5E9',
  'Presupuesto pendiente': '#D97706',
  'En reparación': '#1D4ED8',
  Terminada: '#16A34A',
  Entregada: '#0B1F3A',
  Cancelada: '#DC2626',
};

export function DashboardPage() {
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const appointments = useWorkshopStore((s) => s.appointments);
  const invoices = useWorkshopStore((s) => s.invoices);
  const products = useWorkshopStore((s) => s.products);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const services = useWorkshopStore((s) => s.services);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const navigate = useWorkshopStore((s) => s.navigate);

  const { t, money, moneyCompact, date, dateTime, tOrderStatus, tPriority, tAppointmentStatus } =
    useI18n();
  const todayIso = toInputDate();

  const metrics = React.useMemo(
    () => calculateDashboardMetrics({ workOrders, appointments, invoices, products, todayIso }),
    [workOrders, appointments, invoices, products, todayIso]
  );

  const portalStats = React.useMemo(
    () => calculatePortalBookingStats(appointments),
    [appointments]
  );

  const monthlyRevenue = React.useMemo(() => calculateMonthlyRevenue(invoices, new Date(), 6), [invoices]);

  const statusData = React.useMemo(
    () =>
      calculateOrdersByStatus(workOrders).map((item) => ({
        ...item,
        label: tOrderStatus(item.estado),
        color: STATUS_COLORS[item.estado] ?? '#64748B',
      })),
    [workOrders, tOrderStatus]
  );

  const mechanicPerf = React.useMemo(
    () => calculateMechanicPerformance(mechanics, workOrders),
    [mechanics, workOrders]
  );

  const topServices = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const apt of appointments) {
      if (apt.estado === 'Cancelada') continue;
      counts.set(apt.serviceId, (counts.get(apt.serviceId) ?? 0) + 1);
    }
    for (const ord of workOrders) {
      for (const tsk of ord.tareas) {
        if (tsk.serviceId) counts.set(tsk.serviceId, (counts.get(tsk.serviceId) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([id, total]) => {
        const srv = services.find((s) => s.id === id);
        return {
          name: srv ? (srv.nombre.length > 22 ? srv.nombre.slice(0, 22) + '…' : srv.nombre) : id,
          fullName: srv?.nombre ?? id,
          total,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [appointments, workOrders, services]);

  const upcomingAppointments = React.useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            a.fecha >= todayIso &&
            a.estado !== 'Cancelada' &&
            a.estado !== 'Completada' &&
            a.estado !== 'Atendida'
        )
        .sort((a, b) => `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`))
        .slice(0, 5),
    [appointments, todayIso]
  );

  const urgentOrders = React.useMemo(
    () =>
      workOrders
        .filter(
          (o) =>
            (o.prioridad === 'Urgente' || o.prioridad === 'Alta') &&
            o.estado !== 'Entregada' &&
            o.estado !== 'Cancelada'
        )
        .sort((a, b) => (a.prioridad === 'Urgente' ? -1 : 1) - (b.prioridad === 'Urgente' ? -1 : 1))
        .slice(0, 5),
    [workOrders]
  );

  const lowStockItems = React.useMemo(() => getLowStockProducts(products).slice(0, 5), [products]);

  const recentActivity = React.useMemo(() => {
    const events = workOrders.flatMap((o) =>
      o.timeline.slice(0, 2).map((ev) => ({
        ...ev,
        orderId: o.id,
        orderNumero: o.numero,
      }))
    );
    return events.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
  }, [workOrders]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => navigate('agenda')}>
            <Calendar className="h-4 w-4" />
            {t.dashboard.newAppointment}
          </Button>
          <Button size="sm" onClick={() => navigate('ordenes')}>
            <Plus className="h-4 w-4" />
            {t.dashboard.newOrder}
          </Button>
        </div>
      </div>

      {/* KPI Grid (8 live metrics in 2 clean rows of 4 on xl) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiStat
          label={t.dashboard.kpiVehiclesInShop}
          value={metrics.vehiculosEnTaller}
          icon={Car}
          tone="navy"
          onClick={() => navigate('vehiculos')}
        />
        <KpiStat
          label={t.dashboard.kpiOpenOrders}
          value={metrics.ordenesAbiertas}
          icon={ClipboardList}
          tone="blue"
          onClick={() => navigate('ordenes')}
        />
        <KpiStat
          label={t.dashboard.kpiInRepair}
          value={metrics.reparacionesEnCurso}
          icon={Wrench}
          tone="blue"
          onClick={() => navigate('ordenes')}
        />
        <KpiStat
          label={t.dashboard.kpiReady}
          value={metrics.listosParaEntregar}
          icon={CheckCircle2}
          tone="green"
          onClick={() => navigate('ordenes')}
        />
        <KpiStat
          label={t.dashboard.kpiAppointmentsToday}
          value={metrics.citasHoy}
          icon={Calendar}
          tone="amber"
          onClick={() => navigate('agenda')}
        />
        <KpiStat
          label={t.dashboard.kpiMonthlyRevenue}
          value={moneyCompact(metrics.facturacionMensual)}
          icon={Euro}
          tone="green"
          onClick={() => navigate('facturas')}
        />
        <KpiStat
          label={t.dashboard.kpiPendingCollections}
          value={moneyCompact(metrics.cobrosPendientes)}
          icon={Clock}
          tone="amber"
          onClick={() => navigate('facturas')}
        />
        <KpiStat
          label={t.dashboard.kpiLowStock}
          value={metrics.stockBajoCount}
          icon={AlertTriangle}
          tone={metrics.stockBajoCount > 0 ? 'red' : 'green'}
          onClick={() => navigate('inventario')}
        />
      </div>

      {/* Public Portal Bookings Summary */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[#1D4ED8]">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {t.clientPortal.adminPortalCardTitle}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                <span>
                  {t.clientPortal.adminPortalReceived}:{' '}
                  <strong className="text-slate-900">{portalStats.total}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  {t.clientPortal.adminPortalPending}:{' '}
                  <strong className={portalStats.pendientes > 0 ? 'text-amber-700' : 'text-slate-900'}>
                    {portalStats.pendientes}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  {t.clientPortal.adminPortalConfirmed}:{' '}
                  <strong className="text-emerald-700">{portalStats.confirmadas}</strong>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.history.pushState({}, '', '/clientes');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
            >
              {t.clientPortal.adminOpenClientPortal}
            </Button>
            <Button size="sm" onClick={() => navigate('agenda')}>
              {t.nav.agenda}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>{t.dashboard.chartRevenue}</CardTitle>
              <CardDescription>{t.dashboard.chartRevenueSub}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenue} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => moneyCompact(v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      money(Number(val ?? 0)),
                      name === 'ingresos' ? t.dashboard.chartBilled : t.dashboard.chartCollected,
                    ]}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ingresos"
                    stroke="#1D4ED8"
                    strokeWidth={2.2}
                    fill="url(#revGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cobrado"
                    stroke="#16A34A"
                    strokeWidth={2}
                    fill="url(#colGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1D4ED8]" aria-hidden="true" />
                {t.dashboard.chartBilled}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" aria-hidden="true" />
                {t.dashboard.chartCollected}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>{t.dashboard.chartOrdersStatus}</CardTitle>
              <CardDescription>{t.dashboard.chartOrdersStatusSub}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="cantidad"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.estado} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [`${val}`, String(name)]}
                      contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-xs">
                {statusData.map((item) => (
                  <li key={item.estado} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="text-slate-700 truncate">{item.label}</span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">{item.cantidad}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t.dashboard.chartMechanics}</CardTitle>
              <CardDescription>{t.dashboard.chartMechanicsSub}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mechanicPerf} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="nombreCorto"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 110]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <Tooltip
                    formatter={(val) => [`${val}%`, t.mechanics.productivity]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="productividad" fill="#0B1F3A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t.dashboard.chartServices}</CardTitle>
              <CardDescription>{t.dashboard.chartServicesSub}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topServices}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={170}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [val, t.common.quantity]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="total" fill="#1D4ED8" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Operational Lists Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Urgent Jobs */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t.dashboard.urgentJobs}</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('ordenes')}>
              {t.dashboard.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {urgentOrders.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{t.dashboard.noUrgent}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {urgentOrders.map((o) => {
                  const veh = vehicles.find((v) => v.id === o.vehicleId);
                  const cli = clients.find((c) => c.id === o.clientId);
                  return (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => navigate('orden-detalle', o.id)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50/70 rounded px-1 -mx-1 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-900">{o.numero}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-600 truncate">
                              {veh ? `${veh.marca} ${veh.modelo}` : '—'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 truncate">
                            {cli ? `${cli.nombre} ${cli.apellidos}`.trim() : ''} · {o.problemaReportado}
                          </p>
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <StatusText label={tPriority(o.prioridad)} tone={orderStatusTone(o.prioridad)} />
                          <p className="text-[11px] text-slate-500">{tOrderStatus(o.estado)}</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Appointments */}
        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.upcomingAppointments}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('agenda')}>
              {t.dashboard.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingAppointments.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{t.dashboard.noUpcoming}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingAppointments.map((apt) => {
                  const veh = vehicles.find((v) => v.id === apt.vehicleId);
                  const cli = clients.find((c) => c.id === apt.clientId);
                  return (
                    <li
                      key={apt.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {apt.motivo}
                        </p>
                        <p className="mt-0.5 text-slate-500 truncate">
                          {cli ? `${cli.nombre} ${cli.apellidos}`.trim() : '—'} ·{' '}
                          {veh ? `${veh.marca} ${veh.modelo} (${veh.matricula})` : '—'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-semibold text-slate-800">
                          {date(apt.fecha, 'dd MMM')} · {apt.horaInicio}
                        </p>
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

        {/* Inventory Alerts */}
        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.inventoryAlerts}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('inventario')}>
              {t.dashboard.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {lowStockItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{t.dashboard.noLowStock}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockItems.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{p.nombre}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {p.sku} · {p.marca}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <StatusText
                        label={
                          p.stock === 0
                            ? t.inventory.outOfStock
                            : `${p.stock} / ${p.stockMinimo} ${t.common.units}`
                        }
                        tone={p.stock === 0 ? 'red' : 'amber'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.recentActivity}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100">
              {recentActivity.map((ev) => (
                <li key={ev.id}>
                  <button
                    type="button"
                    onClick={() => navigate('orden-detalle', ev.orderId)}
                    className="flex w-full items-start justify-between gap-3 py-2.5 text-left hover:bg-slate-50/70 rounded px-1 -mx-1 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 truncate">{ev.titulo}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                        <span className="font-mono font-medium text-slate-700">
                          {ev.orderNumero}
                        </span>{' '}
                        · {ev.descripcion}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {dateTime(ev.fecha)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
