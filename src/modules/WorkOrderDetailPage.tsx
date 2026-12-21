import * as React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileSpreadsheet,
  Receipt,
  Printer,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  User,
  Car,
  Users,
  Clock,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import {
  calculateMechanicPerformance,
  calculateWorkOrderCosts,
  getNextWorkflowStage,
} from '../utils/calculations';
import type { PartRestockRequest, WorkOrderStatus } from '../models/types';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { StatusText, orderStatusTone } from '../components/ui/feedback';
import { WorkflowStepper } from '../components/shared/WorkflowStepper';
import { PrintDocumentModal } from '../components/shared/PrintDocumentModal';
import { cn } from '../utils/cn';

type DetailTab = 'resumen' | 'recepcion' | 'diagnostico' | 'reparacion' | 'costos' | 'timeline';

const ORDER_STATUSES: WorkOrderStatus[] = [
  'Recibida',
  'En diagnóstico',
  'Presupuesto pendiente',
  'En reparación',
  'Terminada',
  'Entregada',
  'Cancelada',
];

export function WorkOrderDetailPage() {
  const orderId = useWorkshopStore((s) => s.selectedOrderId);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const products = useWorkshopStore((s) => s.products);
  const services = useWorkshopStore((s) => s.services);
  const quotes = useWorkshopStore((s) => s.quotes);
  const invoices = useWorkshopStore((s) => s.invoices);

  const navigate = useWorkshopStore((s) => s.navigate);
  const setStatus = useWorkshopStore((s) => s.setWorkOrderStatus);
  const setStage = useWorkshopStore((s) => s.setWorkOrderStage);
  const updateOrder = useWorkshopStore((s) => s.updateWorkOrder);
  const addTask = useWorkshopStore((s) => s.addWorkOrderTask);
  const toggleTask = useWorkshopStore((s) => s.toggleWorkOrderTask);
  const removeTask = useWorkshopStore((s) => s.removeWorkOrderTask);
  const addPart = useWorkshopStore((s) => s.addWorkOrderPart);
  const removePart = useWorkshopStore((s) => s.removeWorkOrderPart);
  const addExternal = useWorkshopStore((s) => s.addWorkOrderExternal);
  const removeExternal = useWorkshopStore((s) => s.removeWorkOrderExternal);
  const addNote = useWorkshopStore((s) => s.addWorkOrderNote);
  const reassignMechanics = useWorkshopStore((s) => s.reassignWorkOrderMechanics);
  const updateRestockStatus = useWorkshopStore((s) => s.updateRestockRequestStatus);
  const createQuoteFromOrder = useWorkshopStore((s) => s.createQuoteFromOrder);
  const createInvoiceFromOrder = useWorkshopStore((s) => s.createInvoiceFromOrder);

  const { t, lang, money, date, dateTime, num, tOrderStatus, tPriority, tSpecialty, tStage, tFuel } = useI18n();
  const mp = t.mechanicPortal;

  const order = workOrders.find((o) => o.id === orderId) ?? null;
  const [tab, setTab] = React.useState<DetailTab>('resumen');
  const [printDoc, setPrintDoc] = React.useState<{ kind: 'quote' | 'invoice'; id: string } | null>(null);

  // Diagnostics local draft
  const [sintomas, setSintomas] = React.useState('');
  const [diagnosticoTecnico, setDiagnosticoTecnico] = React.useState('');
  const [recomendaciones, setRecomendaciones] = React.useState('');
  const [newFault, setNewFault] = React.useState('');

  // Repair forms
  const [taskDesc, setTaskDesc] = React.useState('');
  const [taskServiceId, setTaskServiceId] = React.useState('');
  const [taskHours, setTaskHours] = React.useState('1.5');
  const [taskRate, setTaskRate] = React.useState('58');

  const [partProductId, setPartProductId] = React.useState('');
  const [partQty, setPartQty] = React.useState('1');

  const [extProvider, setExtProvider] = React.useState('');
  const [extDesc, setExtDesc] = React.useState('');
  const [extCost, setExtCost] = React.useState('');

  // Timeline note
  const [noteText, setNoteText] = React.useState('');

  // Mechanic assignment draft
  const [draftLeadId, setDraftLeadId] = React.useState('');
  const [draftParticipants, setDraftParticipants] = React.useState<string[]>([]);
  const [assignNote, setAssignNote] = React.useState('');

  const mechanicWorkload = React.useMemo(
    () => calculateMechanicPerformance(mechanics, workOrders),
    [mechanics, workOrders]
  );

  React.useEffect(() => {
    if (order) {
      setSintomas(order.sintomas);
      setDiagnosticoTecnico(order.diagnosticoTecnico);
      setRecomendaciones(order.recomendaciones);
      setDraftLeadId(order.mecanicoId);
      setDraftParticipants(
        Array.from(new Set([order.mecanicoId, ...order.mecanicosParticipantes]))
      );
      setAssignNote('');
      const mech = mechanics.find((m) => m.id === order.mecanicoId);
      if (mech) setTaskRate(String(mech.tarifaHora));
    }
  }, [order?.id, order?.mecanicoId, order?.mecanicosParticipantes.join(',')]);

  if (!order) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-semibold text-slate-800">{t.orders.notFound}</p>
        <Button className="mt-4" size="sm" onClick={() => navigate('ordenes')}>
          <ArrowLeft className="h-4 w-4" />
          {t.orders.backToOrders}
        </Button>
      </Card>
    );
  }

  const client = clients.find((c) => c.id === order.clientId);
  const vehicle = vehicles.find((v) => v.id === order.vehicleId);
  const mechanic = mechanics.find((m) => m.id === order.mecanicoId);
  const costs = calculateWorkOrderCosts(order);
  const nextStage = getNextWorkflowStage(order.etapaActual);
  const linkedQuotes = quotes.filter((q) => q.workOrderId === order.id);
  const linkedInvoices = invoices.filter((i) => i.workOrderId === order.id);

  const tabs: Array<{ key: DetailTab; label: string }> = [
    { key: 'resumen', label: t.orders.tabSummary },
    { key: 'recepcion', label: t.orders.tabReception },
    { key: 'diagnostico', label: t.orders.tabDiagnostics },
    { key: 'reparacion', label: t.orders.tabRepair },
    { key: 'costos', label: t.orders.tabCosts },
    { key: 'timeline', label: t.orders.tabTimeline },
  ];

  const handleSaveDiagnostics = () => {
    updateOrder(order.id, { sintomas, diagnosticoTecnico, recomendaciones });
  };

  const handleAddFault = () => {
    const val = newFault.trim();
    if (!val) return;
    updateOrder(order.id, { averias: [...order.averias, val] });
    setNewFault('');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = taskDesc.trim();
    if (!desc) return;
    addTask(order.id, {
      serviceId: taskServiceId || undefined,
      descripcion: desc,
      especialidad: order.especialidadPrincipal,
      mecanicoId: order.mecanicoId,
      horas: Math.max(0.25, Number(taskHours) || 1),
      tarifaHora: Math.max(1, Number(taskRate) || 58),
      completada: false,
    });
    setTaskDesc('');
    setTaskServiceId('');
  };

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === partProductId);
    if (!prod) return;
    addPart(order.id, {
      productId: prod.id,
      sku: prod.sku,
      descripcion: prod.nombre,
      cantidad: Math.max(1, Number(partQty) || 1),
      precioUnitario: prod.precioVenta,
    });
    setPartProductId('');
    setPartQty('1');
  };

  const handleAddExternal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extProvider.trim() || !extDesc.trim()) return;
    addExternal(order.id, {
      proveedor: extProvider.trim(),
      descripcion: extDesc.trim(),
      costo: Math.max(0, Number(extCost) || 0),
    });
    setExtProvider('');
    setExtDesc('');
    setExtCost('');
  };

  const activePrintQuote = printDoc?.kind === 'quote' ? quotes.find((q) => q.id === printDoc.id) ?? null : null;
  const activePrintInvoice = printDoc?.kind === 'invoice' ? invoices.find((i) => i.id === printDoc.id) ?? null : null;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Button variant="outline" size="iconSm" onClick={() => navigate('ordenes')} aria-label={t.common.back}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap">
                {order.numero}
              </h1>
              <StatusText label={tOrderStatus(order.estado)} tone={orderStatusTone(order.estado)} />
              <span className="text-slate-300" aria-hidden="true">·</span>
              <StatusText label={tPriority(order.prioridad)} tone={orderStatusTone(order.prioridad)} />
            </div>
            <p className="mt-1 text-xs text-slate-500 truncate">
              {vehicle ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.matricula})` : '—'} ·{' '}
              {client ? `${client.nombre} ${client.apellidos}`.trim() : '—'} ·{' '}
              {tSpecialty(order.especialidadPrincipal)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <select
            value={order.estado}
            onChange={(e) => setStatus(order.id, e.target.value as WorkOrderStatus)}
            aria-label={t.orders.changeStatus}
            className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none cursor-pointer"
          >
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {tOrderStatus(st)}
              </option>
            ))}
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const q = createQuoteFromOrder(order.id);
              if (q) setPrintDoc({ kind: 'quote', id: q.id });
            }}
          >
            <FileSpreadsheet className="h-4 w-4" />
            {t.orders.generateQuote}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const inv = createInvoiceFromOrder(order.id);
              if (inv) setPrintDoc({ kind: 'invoice', id: inv.id });
            }}
          >
            <Receipt className="h-4 w-4" />
            {t.orders.generateInvoice}
          </Button>

          {nextStage && order.estado !== 'Cancelada' && (
            <Button size="sm" onClick={() => setStage(order.id, nextStage)}>
              {tStage(nextStage)}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* 10-Step Visual Workflow */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t.orders.workflowTitle}</CardTitle>
          <span className="text-xs text-slate-500">{tStage(order.etapaActual)}</span>
        </CardHeader>
        <CardContent>
          <WorkflowStepper
            currentStage={order.etapaActual}
            onSelectStage={(stage) => setStage(order.id, stage)}
          />
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 gap-1">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={cn(
              'px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer',
              tab === tb.key
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* TAB: RESUMEN */}
      {tab === 'resumen' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t.orders.generalData}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500">{t.orders.receptionDate}</span>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{date(order.fechaRecepcion)}</p>
                </div>
                <div>
                  <span className="text-slate-500">{t.orders.estimatedDelivery}</span>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{date(order.fechaEntregaEstimada)}</p>
                </div>
                <div>
                  <span className="text-slate-500">{t.orders.responsibleMechanic}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {mechanic ? `${mechanic.nombre} ${mechanic.apellidos}` : '—'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">{t.mechanics.specialties}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">{tSpecialty(order.especialidadPrincipal)}</p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">{t.orders.reportedIssue}</p>
                <p className="mt-1 text-sm text-slate-800">{order.problemaReportado}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => client && navigate('clientes', client.id)}
                  className="flex items-start gap-3 rounded-md border border-slate-200 p-3 text-left hover:border-blue-300 cursor-pointer"
                >
                  <User className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
                  <div className="min-w-0 text-xs">
                    <p className="text-slate-500">{t.common.client}</p>
                    <p className="font-semibold text-slate-900 truncate">
                      {client ? `${client.nombre} ${client.apellidos}`.trim() : '—'}
                    </p>
                    <p className="text-slate-500 mt-0.5">{client?.telefono}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => vehicle && navigate('vehiculos', vehicle.id)}
                  className="flex items-start gap-3 rounded-md border border-slate-200 p-3 text-left hover:border-blue-300 cursor-pointer"
                >
                  <Car className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
                  <div className="min-w-0 text-xs">
                    <p className="text-slate-500">{t.common.vehicle}</p>
                    <p className="font-semibold text-slate-900 truncate">
                      {vehicle ? `${vehicle.marca} ${vehicle.modelo}` : '—'}
                    </p>
                    <p className="font-mono text-slate-500 mt-0.5">
                      {vehicle?.matricula} · {vehicle ? tFuel(vehicle.combustible) : ''}
                    </p>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {/* Mechanic Assignment & Collaboration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-[#1D4ED8]" />
                  {mp.assignmentTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="space-y-1">
                  <Label>{mp.leadMechanicLabel}</Label>
                  <Select
                    value={draftLeadId}
                    onChange={(e) => {
                      const nextLead = e.target.value;
                      setDraftLeadId(nextLead);
                      setDraftParticipants((prev) => Array.from(new Set([nextLead, ...prev])));
                    }}
                  >
                    {mechanics.map((m) => {
                      const wl = mechanicWorkload.find((w) => w.id === m.id);
                      return (
                        <option key={m.id} value={m.id}>
                          {m.nombre} {m.apellidos} ({wl?.pendientes ?? 0} {mp.workloadLabel})
                        </option>
                      );
                    })}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{mp.collaboratorsLabel}</Label>
                  <div className="max-h-44 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                    {mechanics.map((m) => {
                      const wl = mechanicWorkload.find((w) => w.id === m.id);
                      const isLead = m.id === draftLeadId;
                      const checked = isLead || draftParticipants.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className={cn(
                            'flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50',
                            isLead && 'bg-blue-50/50 cursor-default'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isLead}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setDraftParticipants((prev) => Array.from(new Set([...prev, m.id])));
                                } else {
                                  setDraftParticipants((prev) => prev.filter((id) => id !== m.id));
                                }
                              }}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8]"
                            />
                            <span className="truncate font-medium text-slate-800">
                              {m.nombre} {m.apellidos}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                            {wl?.pendientes ?? 0} {mp.workloadLabel}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <Input
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder={mp.reassignmentNote}
                />

                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    reassignMechanics(order.id, draftLeadId, draftParticipants, assignNote);
                    setAssignNote('');
                  }}
                >
                  {mp.saveAssignment}
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t.orders.estimatedTotal}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.orders.laborCost}</span>
                  <span className="font-medium text-slate-900">{money(costs.manoObra)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.orders.partsCost}</span>
                  <span className="font-medium text-slate-900">{money(costs.repuestos)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.orders.externalCost}</span>
                  <span className="font-medium text-slate-900">{money(costs.externos)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#0B1F3A]">
                  <span>{t.common.total}</span>
                  <span>{money(costs.total)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.orders.linkedDocs}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {linkedQuotes.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setPrintDoc({ kind: 'quote', id: q.id })}
                    className="flex w-full items-center justify-between rounded border border-slate-200 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="font-mono font-medium text-slate-800">{q.numero}</span>
                    <Printer className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
                {linkedInvoices.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setPrintDoc({ kind: 'invoice', id: inv.id })}
                    className="flex w-full items-center justify-between rounded border border-slate-200 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="font-mono font-medium text-blue-700">{inv.numero}</span>
                    <Printer className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
                {linkedQuotes.length === 0 && linkedInvoices.length === 0 && (
                  <p className="text-slate-400">{t.common.noData}</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: RECEPCIÓN */}
      {tab === 'recepcion' && (
        <Card>
          <CardHeader>
            <CardTitle>{t.orders.tabReception}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <p className="text-xs text-slate-500">{t.orders.mileage}</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {num(order.kilometraje)} km
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t.orders.fuelLevel}</p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full"
                      style={{ width: `${order.nivelCombustible}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {order.nivelCombustible}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t.orders.accessories}</p>
                <p className="mt-1 text-xs text-slate-800 leading-relaxed">
                  {order.accesoriosEntregados.join(' · ') || '—'}
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">{t.orders.exteriorCondition}</p>
              <p className="mt-1 text-sm text-slate-800">{order.estadoExterior}</p>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">{t.orders.reportedIssue}</p>
              <p className="mt-1 text-sm text-slate-800">{order.problemaReportado}</p>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">{t.orders.receptionNotes}</p>
              <p className="mt-1 text-sm text-slate-800">{order.observacionesRecepcion || '—'}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: DIAGNÓSTICO */}
      {tab === 'diagnostico' && (
        <Card>
          <CardHeader>
            <CardTitle>{t.orders.tabDiagnostics}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t.orders.symptoms}</Label>
              <Textarea rows={2} value={sintomas} onChange={(e) => setSintomas(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.orders.technicalDiagnosis}</Label>
              <Textarea
                rows={3}
                value={diagnosticoTecnico}
                onChange={(e) => setDiagnosticoTecnico(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.orders.recommendations}</Label>
              <Textarea
                rows={2}
                value={recomendaciones}
                onChange={(e) => setRecomendaciones(e.target.value)}
              />
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <Label>{t.orders.faults}</Label>
              <ul className="space-y-1.5">
                {order.averias.map((av, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  >
                    <span>{av}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateOrder(order.id, { averias: order.averias.filter((_, i) => i !== idx) })
                      }
                      className="text-red-600 hover:text-red-800 cursor-pointer"
                      aria-label={t.common.delete}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <Input
                  value={newFault}
                  onChange={(e) => setNewFault(e.target.value)}
                  placeholder={t.orders.addFaultPlaceholder}
                />
                <Button type="button" variant="outline" onClick={handleAddFault}>
                  <Plus className="h-4 w-4" />
                  {t.common.add}
                </Button>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button onClick={handleSaveDiagnostics}>{t.orders.saveDiagnosis}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: REPARACIÓN */}
      {tab === 'reparacion' && (
        <div className="space-y-4">
          {/* Tasks */}
          <Card>
            <CardHeader>
              <CardTitle>{t.orders.tasksTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.tareas.length === 0 ? (
                <p className="text-xs text-slate-500">{t.orders.noTasks}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {order.tareas.map((tsk) => (
                    <li key={tsk.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleTask(order.id, tsk.id)}
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        {tsk.completada ? (
                          <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <span className={cn(tsk.completada && 'line-through text-slate-400', 'font-medium text-slate-900')}>
                          {tsk.descripcion}
                        </span>
                      </button>
                      <div className="flex items-center gap-3 tabular-nums shrink-0">
                        <span className="text-slate-500">
                          {tsk.horas}h × {money(tsk.tarifaHora)}
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {money(tsk.horas * tsk.tarifaHora)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeTask(order.id, tsk.id)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                          aria-label={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-slate-100">
                <div className="sm:col-span-3">
                  <Select
                    value={taskServiceId}
                    onChange={(e) => {
                      setTaskServiceId(e.target.value);
                      const s = services.find((x) => x.id === e.target.value);
                      if (s) {
                        setTaskDesc(s.nombre);
                        setTaskHours(String(Math.max(0.5, Math.round((s.duracionMinutos / 60) * 10) / 10)));
                      }
                    }}
                  >
                    <option value="">{t.orders.selectService}</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-4">
                  <Input
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder={t.common.description}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    step="0.25"
                    min="0.25"
                    value={taskHours}
                    onChange={(e) => setTaskHours(e.target.value)}
                    placeholder={t.orders.hoursLabel}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    step="1"
                    min="1"
                    value={taskRate}
                    onChange={(e) => setTaskRate(e.target.value)}
                    placeholder={t.orders.rateLabel}
                  />
                </div>
                <div className="sm:col-span-1">
                  <Button type="submit" className="w-full" size="icon" aria-label={t.orders.addTask}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Parts */}
          <Card>
            <CardHeader>
              <CardTitle>{t.orders.partsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.repuestos.length === 0 ? (
                <p className="text-xs text-slate-500">{t.orders.noParts}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {order.repuestos.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono text-slate-500 mr-2">{p.sku}</span>
                        <span className="font-medium text-slate-900">{p.descripcion}</span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums shrink-0">
                        <span className="text-slate-500">
                          {p.cantidad} × {money(p.precioUnitario)}
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {money(p.cantidad * p.precioUnitario)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removePart(order.id, p.id)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                          aria-label={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddPart} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-slate-100">
                <div className="sm:col-span-9">
                  <Select value={partProductId} onChange={(e) => setPartProductId(e.target.value)}>
                    <option value="">{t.orders.selectProduct}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} · {p.nombre} ({p.stock} {t.common.units}) — {money(p.precioVenta)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    min="1"
                    value={partQty}
                    onChange={(e) => setPartQty(e.target.value)}
                    placeholder={t.common.quantity}
                  />
                </div>
                <div className="sm:col-span-1">
                  <Button type="submit" className="w-full" size="icon" aria-label={t.orders.addPart}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* External Services */}
          <Card>
            <CardHeader>
              <CardTitle>{t.orders.externalTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.serviciosExternos.length === 0 ? (
                <p className="text-xs text-slate-500">{t.orders.noExternal}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {order.serviciosExternos.map((ex) => (
                    <li key={ex.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <span className="font-medium text-slate-900">{ex.descripcion}</span>
                        <span className="ml-2 text-slate-500">· {ex.proveedor}</span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="font-mono font-semibold text-slate-900">{money(ex.costo)}</span>
                        <button
                          type="button"
                          onClick={() => removeExternal(order.id, ex.id)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                          aria-label={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddExternal} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-slate-100">
                <div className="sm:col-span-4">
                  <Input
                    value={extProvider}
                    onChange={(e) => setExtProvider(e.target.value)}
                    placeholder={t.common.supplier}
                  />
                </div>
                <div className="sm:col-span-5">
                  <Input
                    value={extDesc}
                    onChange={(e) => setExtDesc(e.target.value)}
                    placeholder={t.common.description}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={extCost}
                    onChange={(e) => setExtCost(e.target.value)}
                    placeholder={t.common.amount}
                  />
                </div>
                <div className="sm:col-span-1">
                  <Button type="submit" className="w-full" size="icon" aria-label={t.orders.addExternal}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Mechanic Portal Sync: Time Logs, Restock Requests, QC Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-[#1D4ED8]" />
                  {mp.adminTimeLogsSection}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                {(order.registrosTiempo ?? []).length === 0 ? (
                  <p className="text-slate-500">{mp.noTimeLogs}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(order.registrosTiempo ?? []).map((entry) => (
                      <li key={entry.id} className="py-2 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{entry.descripcion}</p>
                          <p className="text-[11px] text-slate-500">
                            {entry.mecanicoNombre} · {dateTime(entry.fecha)}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums shrink-0">
                          {entry.horas}h
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  {mp.adminRestockSection}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                {(order.solicitudesReposicion ?? []).length === 0 ? (
                  <p className="text-slate-500">{mp.noRestock}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(order.solicitudesReposicion ?? []).map((req) => (
                      <li key={req.id} className="py-2.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium text-slate-900">
                            {req.cantidad}× {req.descripcion}
                          </span>
                          <select
                            value={req.estado}
                            onChange={(e) =>
                              updateRestockStatus(
                                order.id,
                                req.id,
                                e.target.value as PartRestockRequest['estado']
                              )
                            }
                            aria-label={req.descripcion}
                            className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-800"
                          >
                            <option value="Pendiente">{lang === 'en' ? 'Pending' : 'Pendiente'}</option>
                            <option value="Solicitada">{lang === 'en' ? 'Ordered' : 'Solicitada'}</option>
                            <option value="Recibida">{lang === 'en' ? 'Received' : 'Recibida'}</option>
                          </select>
                        </div>
                        {req.notas && <p className="text-slate-600">{req.notas}</p>}
                        <p className="text-[11px] text-slate-400">
                          {req.mecanicoNombre} · {dateTime(req.fecha)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  {mp.adminQcSection}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                {order.notasControlCalidad ? (
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-800">
                    {order.notasControlCalidad}
                  </p>
                ) : (
                  <p className="text-slate-500">{mp.noQcNotes}</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: COSTOS */}
      {tab === 'costos' && (
        <Card>
          <CardHeader>
            <CardTitle>{t.orders.tabCosts}</CardTitle>
          </CardHeader>
          <CardContent className="max-w-lg space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t.orders.discountPct}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={order.descuentoPorcentaje}
                  onChange={(e) =>
                    updateOrder(order.id, { descuentoPorcentaje: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t.orders.taxPct}</Label>
                <Input
                  type="number"
                  min={0}
                  max={40}
                  value={order.impuestoPorcentaje}
                  onChange={(e) =>
                    updateOrder(order.id, { impuestoPorcentaje: Math.min(40, Math.max(0, Number(e.target.value) || 0)) })
                  }
                />
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-4 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-600">{t.orders.laborCost}</span>
                <span>{money(costs.manoObra)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.orders.partsCost}</span>
                <span>{money(costs.repuestos)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.orders.externalCost}</span>
                <span>{money(costs.externos)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="text-slate-600">{t.common.subtotal}</span>
                <span>{money(costs.subtotal)}</span>
              </div>
              <div className="flex justify-between text-amber-700">
                <span>
                  {t.common.discount} ({order.descuentoPorcentaje}%)
                </span>
                <span>-{money(costs.descuentoImporte)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.common.taxBase}</span>
                <span>{money(costs.baseImponible)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  {t.common.tax} ({order.impuestoPorcentaje}%)
                </span>
                <span>{money(costs.impuestos)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-[#0B1F3A] pt-3 text-lg font-bold text-[#0B1F3A]">
                <span>{t.orders.estimatedTotal}</span>
                <span>{money(costs.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: TIMELINE */}
      {tab === 'timeline' && (
        <Card>
          <CardHeader>
            <CardTitle>{t.orders.tabTimeline}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteText.trim()) return;
                addNote(order.id, noteText.trim());
                setNoteText('');
              }}
              className="flex gap-2"
            >
              <Input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={t.orders.addNotePlaceholder}
              />
              <Button type="submit" size="sm">
                {t.orders.addNote}
              </Button>
            </form>
            <ol className="space-y-4 border-l border-slate-200 pl-5">
              {order.timeline.map((ev) => (
                <li key={ev.id} className="relative text-xs">
                  <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-[#1D4ED8] ring-4 ring-white" />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      {ev.accion ? `${ev.accion} — ` : ''}
                      {ev.titulo}
                    </p>
                    <span className="text-[11px] text-slate-400 tabular-nums">{dateTime(ev.fecha)}</span>
                  </div>
                  {ev.estadoAnterior && ev.estadoNuevo && ev.estadoAnterior !== ev.estadoNuevo && (
                    <p className="mt-0.5 text-[11px] font-medium text-[#1D4ED8]">
                      {mp.statusPrevNext}: {tOrderStatus(ev.estadoAnterior)} → {tOrderStatus(ev.estadoNuevo)}
                    </p>
                  )}
                  <p className="mt-0.5 text-slate-600">{ev.descripcion}</p>
                  {ev.observacion && ev.observacion !== ev.descripcion && (
                    <p className="mt-1 rounded bg-slate-50 px-2.5 py-1.5 text-slate-700">
                      {ev.observacion}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-slate-400">{ev.usuario}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Print Preview Modal */}
      <PrintDocumentModal
        open={Boolean(printDoc)}
        onClose={() => setPrintDoc(null)}
        kind={printDoc?.kind ?? 'quote'}
        doc={printDoc?.kind === 'invoice' ? activePrintInvoice : activePrintQuote}
        client={client}
        vehicle={vehicle}
      />
    </div>
  );
}
