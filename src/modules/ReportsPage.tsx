import * as React from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import {
  calculateDocumentTotals,
  calculateInvoicePaidAmount,
  calculateMechanicPerformance,
  calculateMonthlyRevenue,
  calculateOrdersByStatus,
} from '../utils/calculations';
import { exportToCsv, toInputDate } from '../utils/format';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label, Select } from '../components/ui/controls';
import type { Specialty } from '../models/types';

export function ReportsPage() {
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const invoices = useWorkshopStore((s) => s.invoices);
  const clients = useWorkshopStore((s) => s.clients);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const { t, money, moneyCompact, tSpecialty, tOrderStatus } = useI18n();

  const sixMonthsAgo = React.useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return toInputDate(d);
  }, []);

  const [fromDate, setFromDate] = React.useState(sixMonthsAgo);
  const [toDate, setToDate] = React.useState(toInputDate());
  const [specialtyFilter, setSpecialtyFilter] = React.useState('all');

  const filteredOrders = React.useMemo(
    () =>
      workOrders.filter((o) => {
        if (o.fechaRecepcion < fromDate || o.fechaRecepcion > toDate) return false;
        if (specialtyFilter !== 'all' && o.especialidadPrincipal !== specialtyFilter) return false;
        return true;
      }),
    [workOrders, fromDate, toDate, specialtyFilter]
  );

  const filteredInvoices = React.useMemo(
    () =>
      invoices.filter(
        (i) => i.estado !== 'Anulada' && i.fechaEmision >= fromDate && i.fechaEmision <= toDate
      ),
    [invoices, fromDate, toDate]
  );

  const revenueSeries = React.useMemo(() => calculateMonthlyRevenue(invoices, new Date(), 6), [invoices]);

  const bySpecialty = React.useMemo(() => {
    const map = new Map<Specialty, number>();
    for (const o of filteredOrders) {
      map.set(o.especialidadPrincipal, (map.get(o.especialidadPrincipal) ?? 0) + 1);
    }
    return [...map.entries()].map(([spec, count]) => ({
      name: tSpecialty(spec),
      cantidad: count,
    }));
  }, [filteredOrders, tSpecialty]);

  const byStatus = React.useMemo(
    () => calculateOrdersByStatus(filteredOrders).map((x) => ({ name: tOrderStatus(x.estado), cantidad: x.cantidad })),
    [filteredOrders, tOrderStatus]
  );

  const mechPerf = React.useMemo(
    () => calculateMechanicPerformance(mechanics, filteredOrders),
    [mechanics, filteredOrders]
  );

  const topClients = React.useMemo(() => {
    const stats = new Map<string, { visits: number; billed: number }>();
    for (const o of workOrders) {
      const curr = stats.get(o.clientId) ?? { visits: 0, billed: 0 };
      curr.visits += 1;
      stats.set(o.clientId, curr);
    }
    for (const i of invoices) {
      if (i.estado === 'Anulada') continue;
      const curr = stats.get(i.clientId) ?? { visits: 0, billed: 0 };
      curr.billed += calculateDocumentTotals(i.lineas, i.descuentoPorcentaje, i.impuestoPorcentaje).total;
      stats.set(i.clientId, curr);
    }
    return [...stats.entries()]
      .map(([id, s]) => ({
        id,
        name: clients.find((c) => c.id === id)?.nombre ?? id,
        visits: s.visits,
        billed: s.billed,
      }))
      .sort((a, b) => b.billed - a.billed)
      .slice(0, 6);
  }, [workOrders, invoices, clients]);

  const topParts = React.useMemo(() => {
    const map = new Map<string, { desc: string; qty: number; rev: number }>();
    for (const o of filteredOrders) {
      for (const p of o.repuestos) {
        const curr = map.get(p.sku) ?? { desc: p.descripcion, qty: 0, rev: 0 };
        curr.qty += p.cantidad;
        curr.rev += p.cantidad * p.precioUnitario;
        map.set(p.sku, curr);
      }
    }
    return [...map.entries()]
      .map(([sku, val]) => ({ sku, ...val }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  }, [filteredOrders]);

  const topServices = React.useMemo(() => {
    const map = new Map<string, { desc: string; rev: number; count: number }>();
    for (const o of filteredOrders) {
      for (const tsk of o.tareas) {
        const curr = map.get(tsk.descripcion) ?? { desc: tsk.descripcion, rev: 0, count: 0 };
        curr.rev += tsk.horas * tsk.tarifaHora;
        curr.count += 1;
        map.set(tsk.descripcion, curr);
      }
    }
    return [...map.values()].sort((a, b) => b.rev - a.rev).slice(0, 6);
  }, [filteredOrders]);

  const kpiRevenue = filteredInvoices.reduce(
    (s, i) => s + calculateDocumentTotals(i.lineas, i.descuentoPorcentaje, i.impuestoPorcentaje).total,
    0
  );
  const kpiPaid = filteredInvoices.reduce((s, i) => s + calculateInvoicePaidAmount(i), 0);
  const avgTicket = filteredInvoices.length > 0 ? kpiRevenue / filteredInvoices.length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.reports.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.reports.subtitle}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            exportToCsv(
              'informe-ingresos.csv',
              ['Mes', 'Facturas', 'Ingresos', 'Cobrado'],
              revenueSeries.map((r) => [r.mes, r.facturas, r.ingresos.toFixed(2), r.cobrado.toFixed(2)])
            )
          }
        >
          <Download className="h-4 w-4" />
          {t.common.exportCsv}
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>{t.reports.from}</Label>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t.reports.to}</Label>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t.mechanics.specialties}</Label>
            <Select value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)}>
              <option value="all">{t.reports.allCategories}</option>
              {(['Mecánica general', 'Electricidad', 'Electrónica y diagnóstico', 'Chapa', 'Pintura', 'Neumáticos', 'Aire acondicionado'] as Specialty[]).map((sp) => (
                <option key={sp} value={sp}>
                  {tSpecialty(sp)}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{t.reports.totalRevenue}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{moneyCompact(kpiRevenue)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{t.reports.totalPaid}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{moneyCompact(kpiPaid)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{t.reports.avgTicket}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">{money(avgTicket)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{t.reports.vehiclesServiced}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {new Set(filteredOrders.map((o) => o.vehicleId)).size}
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t.reports.revenueByPeriod}</CardTitle>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => moneyCompact(v)} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={60} />
                <Tooltip formatter={(val) => money(Number(val ?? 0))} />
                <Bar dataKey="ingresos" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="cobrado" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.reports.ordersBySpecialty}</CardTitle>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySpecialty} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={145} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="cantidad" fill="#0B1F3A" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.reports.ordersByStatus}</CardTitle>
          </CardHeader>
          <CardContent className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={32} />
                <Tooltip />
                <Bar dataKey="cantidad" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.reports.mechanicProductivity}</CardTitle>
          </CardHeader>
          <CardContent className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mechPerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="nombreCorto" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={44} />
                <Tooltip formatter={(val) => `${val}%`} />
                <Bar dataKey="productividad" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t.reports.topProfitableServices}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100 text-xs">
              {topServices.map((s) => (
                <li key={s.desc} className="flex items-center justify-between py-2.5 gap-2">
                  <span className="text-slate-800 truncate">{s.desc}</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">{money(s.rev)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.reports.recurringClients}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100 text-xs">
              {topClients.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5 gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{c.name}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {c.visits} {t.reports.visits}
                    </p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">{money(c.billed)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.reports.mostUsedParts}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100 text-xs">
              {topParts.map((p) => (
                <li key={p.sku} className="flex items-center justify-between py-2.5 gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{p.desc}</p>
                    <p className="font-mono text-[11px] text-slate-500">{p.sku}</p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                    {p.qty} {t.common.units}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
