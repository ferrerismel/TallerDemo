import * as React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Clock,
  Lock,
  Package,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import {
  canMechanicSetStatus,
  getOrderEstimatedHours,
  getOrderLoggedHours,
} from '../../utils/calculations';
import type { Mechanic, WorkOrder, WorkOrderStatus, WorkflowStage } from '../../models/types';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input, Label, Select, Textarea } from '../../components/ui/controls';
import { StatusText, orderStatusTone } from '../../components/ui/feedback';
import { cn } from '../../utils/cn';

type PortalTab = 'overview' | 'diagnosis' | 'tasks' | 'parts' | 'quality' | 'history';

interface MechanicOrderViewProps {
  order: WorkOrder;
  mechanic: Mechanic;
  onBack: () => void;
}

export function MechanicOrderView({ order, mechanic, onBack }: MechanicOrderViewProps) {
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const products = useWorkshopStore((s) => s.products);

  const mechanicUpdateOrderStatus = useWorkshopStore((s) => s.mechanicUpdateOrderStatus);
  const mechanicAddObservation = useWorkshopStore((s) => s.mechanicAddObservation);
  const mechanicSaveDiagnosis = useWorkshopStore((s) => s.mechanicSaveDiagnosis);
  const mechanicAddTask = useWorkshopStore((s) => s.mechanicAddTask);
  const mechanicToggleTask = useWorkshopStore((s) => s.mechanicToggleTask);
  const mechanicAddPart = useWorkshopStore((s) => s.mechanicAddPart);
  const mechanicRequestRestock = useWorkshopStore((s) => s.mechanicRequestRestock);
  const mechanicLogTime = useWorkshopStore((s) => s.mechanicLogTime);
  const mechanicSaveQualityNotes = useWorkshopStore((s) => s.mechanicSaveQualityNotes);

  const { t, lang, date, dateTime, num, tOrderStatus, tPriority, tSpecialty, tStage, tFuel } = useI18n();
  const mp = t.mechanicPortal;

  const [tab, setTab] = React.useState<PortalTab>('overview');

  // Diagnosis state
  const [sintomas, setSintomas] = React.useState(order.sintomas);
  const [diagnosticoTecnico, setDiagnosticoTecnico] = React.useState(order.diagnosticoTecnico);
  const [recomendaciones, setRecomendaciones] = React.useState(order.recomendaciones);
  const [averias, setAverias] = React.useState<string[]>(order.averias);
  const [newFault, setNewFault] = React.useState('');

  // Quick observation
  const [obsText, setObsText] = React.useState('');

  // Tasks & time
  const [taskDesc, setTaskDesc] = React.useState('');
  const [taskHours, setTaskHours] = React.useState('1');
  const [timeHours, setTimeHours] = React.useState('1');
  const [timeDesc, setTimeDesc] = React.useState('');

  // Parts & restock
  const [partProductId, setPartProductId] = React.useState('');
  const [partQty, setPartQty] = React.useState('1');
  const [restockProductId, setRestockProductId] = React.useState('');
  const [restockDesc, setRestockDesc] = React.useState('');
  const [restockQty, setRestockQty] = React.useState('1');
  const [restockNotes, setRestockNotes] = React.useState('');

  // QC notes
  const [qcNotes, setQcNotes] = React.useState(order.notasControlCalidad ?? '');

  React.useEffect(() => {
    setSintomas(order.sintomas);
    setDiagnosticoTecnico(order.diagnosticoTecnico);
    setRecomendaciones(order.recomendaciones);
    setAverias(order.averias);
    setQcNotes(order.notasControlCalidad ?? '');
  }, [order.id, order.sintomas, order.diagnosticoTecnico, order.recomendaciones, order.averias, order.notasControlCalidad]);

  const client = clients.find((c) => c.id === order.clientId);
  const vehicle = vehicles.find((v) => v.id === order.vehicleId);
  const estHours = getOrderEstimatedHours(order);
  const loggedHours = getOrderLoggedHours(order);
  const isLocked = !canMechanicSetStatus(order.estado);

  const participantList = order.mecanicosParticipantes
    .map((id) => mechanics.find((m) => m.id === id))
    .filter((m): m is Mechanic => Boolean(m));

  const workflowButtons: Array<{
    key: string;
    label: string;
    status: WorkOrderStatus;
    stage: WorkflowStage;
    active: boolean;
  }> = [
    {
      key: 'asignada',
      label: mp.btnAssigned,
      status: 'Recibida',
      stage: 'Asignación',
      active: order.estado === 'Recibida',
    },
    {
      key: 'diagnostico',
      label: mp.btnDiagnostics,
      status: 'En diagnóstico',
      stage: 'Diagnóstico',
      active: order.estado === 'En diagnóstico',
    },
    {
      key: 'espera',
      label: mp.btnWaiting,
      status: 'Presupuesto pendiente',
      stage: 'Presupuesto',
      active: order.estado === 'Presupuesto pendiente',
    },
    {
      key: 'reparacion',
      label: mp.btnRepair,
      status: 'En reparación',
      stage: 'Reparación',
      active: order.estado === 'En reparación' && order.etapaActual !== 'Control de calidad',
    },
    {
      key: 'qc',
      label: mp.btnQc,
      status: 'En reparación',
      stage: 'Control de calidad',
      active: order.estado === 'En reparación' && order.etapaActual === 'Control de calidad',
    },
    {
      key: 'terminada',
      label: mp.btnCompleted,
      status: 'Terminada',
      stage: 'Terminación',
      active: order.estado === 'Terminada',
    },
  ];

  const tabs: Array<{ key: PortalTab; label: string }> = [
    { key: 'overview', label: mp.tabOverview },
    { key: 'diagnosis', label: mp.tabDiagnosis },
    { key: 'tasks', label: mp.tabTasksTime },
    { key: 'parts', label: mp.tabParts },
    { key: 'quality', label: mp.tabQuality },
    { key: 'history', label: mp.tabHistory },
  ];

  const handleSaveDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    mechanicSaveDiagnosis(order.id, mechanic.id, {
      sintomas,
      diagnosticoTecnico,
      recomendaciones,
      averias,
    });
  };

  const handleAddFault = () => {
    const val = newFault.trim();
    if (!val) return;
    setAverias((prev) => [...prev, val]);
    setNewFault('');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskDesc.trim()) return;
    const ok = mechanicAddTask(order.id, mechanic.id, taskDesc, Number(taskHours) || 1, false);
    if (ok) {
      setTaskDesc('');
      setTaskHours('1');
    }
  };

  const handleLogTime = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = mechanicLogTime(order.id, mechanic.id, Number(timeHours) || 1, timeDesc);
    if (ok) {
      setTimeDesc('');
      setTimeHours('1');
    }
  };

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partProductId) return;
    const ok = mechanicAddPart(order.id, mechanic.id, partProductId, Number(partQty) || 1);
    if (ok) {
      setPartProductId('');
      setPartQty('1');
    }
  };

  const handleRequestRestock = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === restockProductId);
    const desc = restockDesc.trim() || prod?.nombre || '';
    if (!desc) return;
    const ok = mechanicRequestRestock(order.id, mechanic.id, {
      productId: prod?.id,
      descripcion: desc,
      cantidad: Number(restockQty) || 1,
      notas: restockNotes,
    });
    if (ok) {
      setRestockProductId('');
      setRestockDesc('');
      setRestockQty('1');
      setRestockNotes('');
    }
  };

  const handleAddObs = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsText.trim()) return;
    const ok = mechanicAddObservation(order.id, mechanic.id, obsText);
    if (ok) setObsText('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Button
            variant="outline"
            size="icon"
            onClick={onBack}
            aria-label={mp.backToList}
            className="min-h-[44px] min-w-[44px] shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-[#0B1F3A]">
                {order.numero}
              </h1>
              <StatusText label={tOrderStatus(order.estado)} tone={orderStatusTone(order.estado)} />
              <span className="text-slate-300" aria-hidden="true">·</span>
              <StatusText label={tPriority(order.prioridad)} tone={orderStatusTone(order.prioridad)} />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 truncate">
              {vehicle ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.matricula})` : '—'} ·{' '}
              {client ? `${client.nombre} ${client.apellidos}`.trim() : '—'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums shrink-0">
          <Clock className="h-4 w-4 text-[#1D4ED8]" />
          <span>
            {mp.estimatedTime}: <strong className="text-slate-900">{estHours}h</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {mp.loggedTime}: <strong className="text-slate-900">{loggedHours}h</strong>
          </span>
        </div>
      </div>

      {/* Permissions Notice */}
      <div className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] text-slate-600">
        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span>{mp.permissionsNote}</span>
      </div>

      {/* Large Touch-Friendly Status Controls */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{mp.quickStatusTitle}</CardTitle>
          <span className="text-xs text-slate-500">{tStage(order.etapaActual)}</span>
        </CardHeader>
        <CardContent>
          {isLocked ? (
            <div className="rounded-md bg-slate-50 border border-slate-200 px-4 py-3 text-xs font-medium text-slate-700">
              {order.estado === 'Entregada' ? mp.statusDeliveredLocked : mp.statusCancelledLocked}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {workflowButtons.map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() =>
                    mechanicUpdateOrderStatus(order.id, mechanic.id, btn.status, {
                      stage: btn.stage,
                      accion: btn.label,
                    })
                  }
                  className={cn(
                    'min-h-[48px] rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer text-center leading-tight',
                    btn.active
                      ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                  )}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}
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
              'min-h-[44px] px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer',
              tab === tb.key
                ? 'border-[#1D4ED8] text-[#1D4ED8]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{mp.tabOverview}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-500">{mp.receptionDate}</span>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{date(order.fechaRecepcion)}</p>
                </div>
                <div>
                  <span className="text-slate-500">{mp.deliveryDate}</span>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{date(order.fechaEntregaEstimada)}</p>
                </div>
                <div>
                  <span className="text-slate-500">{t.mechanics.specialties}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">{tSpecialty(order.especialidadPrincipal)}</p>
                </div>
                <div>
                  <span className="text-slate-500">{t.orders.mileage}</span>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {num(order.kilometraje)} km
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">{t.orders.fuelLevel}</span>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{order.nivelCombustible}%</p>
                </div>
                <div>
                  <span className="text-slate-500">{t.vehicles.fuel}</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {vehicle ? tFuel(vehicle.combustible) : '—'}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">{t.orders.reportedIssue}</p>
                <p className="mt-1 text-slate-900 leading-relaxed">{order.problemaReportado}</p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">{t.orders.receptionNotes}</p>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  {order.observacionesRecepcion || '—'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4 text-xs">
                <p className="font-medium text-slate-500">{t.orders.exteriorCondition}</p>
                <p className="mt-1 text-slate-700">{order.estadoExterior}</p>
                <p className="mt-2 font-medium text-slate-500">{t.orders.accessories}</p>
                <p className="mt-1 text-slate-700">{order.accesoriosEntregados.join(' · ') || '—'}</p>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t.orders.participatingMechanics}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {participantList.map((m) => (
                  <p key={m.id} className="font-medium text-slate-800">
                    {m.nombre} {m.apellidos}
                    {m.id === order.mecanicoId && (
                      <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                        ({mp.leadBadge})
                      </span>
                    )}
                  </p>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{mp.observationLabel}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddObs} className="space-y-3">
                  <Textarea
                    rows={3}
                    value={obsText}
                    onChange={(e) => setObsText(e.target.value)}
                    placeholder={mp.observationPlaceholder}
                    disabled={isLocked}
                  />
                  <Button type="submit" className="w-full min-h-[44px]" disabled={isLocked || !obsText.trim()}>
                    {mp.addObservation}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: DIAGNOSIS */}
      {tab === 'diagnosis' && (
        <Card>
          <CardHeader>
            <CardTitle>{mp.tabDiagnosis}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveDiagnosis} className="space-y-4">
              <div className="space-y-1.5">
                <Label>{t.orders.symptoms}</Label>
                <Textarea
                  rows={2}
                  value={sintomas}
                  onChange={(e) => setSintomas(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t.orders.technicalDiagnosis}</Label>
                <Textarea
                  rows={4}
                  value={diagnosticoTecnico}
                  onChange={(e) => setDiagnosticoTecnico(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t.orders.recommendations}</Label>
                <Textarea
                  rows={2}
                  value={recomendaciones}
                  onChange={(e) => setRecomendaciones(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <Label>{t.orders.faults}</Label>
                <ul className="space-y-1.5">
                  {averias.map((av, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs text-slate-800"
                    >
                      <span>{av}</span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => setAverias((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-600 hover:text-red-800 cursor-pointer p-1"
                          aria-label={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {!isLocked && (
                  <div className="flex gap-2">
                    <Input
                      value={newFault}
                      onChange={(e) => setNewFault(e.target.value)}
                      placeholder={t.orders.addFaultPlaceholder}
                      className="min-h-[44px]"
                    />
                    <Button type="button" variant="outline" onClick={handleAddFault} className="min-h-[44px]">
                      <Plus className="h-4 w-4" />
                      {t.common.add}
                    </Button>
                  </div>
                )}
              </div>
              {!isLocked && (
                <div className="flex justify-end pt-2">
                  <Button type="submit" className="min-h-[44px]">
                    {t.orders.saveDiagnosis}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB: TASKS & TIME */}
      {tab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                    <li key={tsk.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => mechanicToggleTask(order.id, mechanic.id, tsk.id)}
                        className="flex items-center gap-3 text-left cursor-pointer disabled:cursor-default min-w-0"
                      >
                        {tsk.completada ? (
                          <CheckSquare className="h-5 w-5 text-emerald-600 shrink-0" />
                        ) : (
                          <Square className="h-5 w-5 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={cn(
                            'font-medium text-slate-900',
                            tsk.completada && 'line-through text-slate-400'
                          )}
                        >
                          {tsk.descripcion}
                        </span>
                      </button>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {tsk.horas}h
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {!isLocked && (
                <form onSubmit={handleAddTask} className="space-y-2.5 border-t border-slate-100 pt-3">
                  <Input
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder={mp.taskPlaceholder}
                    className="min-h-[44px]"
                  />
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      step="0.25"
                      min="0.25"
                      value={taskHours}
                      onChange={(e) => setTaskHours(e.target.value)}
                      className="w-28 min-h-[44px]"
                      aria-label={t.orders.hoursLabel}
                    />
                    <Button type="submit" className="flex-1 min-h-[44px]" disabled={!taskDesc.trim()}>
                      <Plus className="h-4 w-4" />
                      {mp.addTask}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{mp.logTimeTitle}</CardTitle>
              <span className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                {loggedHours}h
              </span>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isLocked && (
                <form onSubmit={handleLogTime} className="space-y-2.5">
                  <Input
                    value={timeDesc}
                    onChange={(e) => setTimeDesc(e.target.value)}
                    placeholder={mp.logTimeDesc}
                    className="min-h-[44px]"
                  />
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      step="0.25"
                      min="0.25"
                      value={timeHours}
                      onChange={(e) => setTimeHours(e.target.value)}
                      className="w-28 min-h-[44px]"
                      aria-label={t.orders.hoursLabel}
                    />
                    <Button type="submit" className="flex-1 min-h-[44px]">
                      <Clock className="h-4 w-4" />
                      {mp.logTimeBtn}
                    </Button>
                  </div>
                </form>
              )}

              <div className="border-t border-slate-100 pt-3">
                {(order.registrosTiempo ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">{mp.noTimeLogs}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {(order.registrosTiempo ?? []).map((entry) => (
                      <li key={entry.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{entry.descripcion}</p>
                          <p className="text-[11px] text-slate-500">
                            {entry.mecanicoNombre} · {dateTime(entry.fecha)}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-[#0B1F3A] tabular-nums shrink-0">
                          {entry.horas}h
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: PARTS & RESTOCK */}
      {tab === 'parts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#1D4ED8]" />
                {mp.partsUsedTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.repuestos.length === 0 ? (
                <p className="text-xs text-slate-500">{t.orders.noParts}</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {order.repuestos.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <span className="font-mono text-slate-500 mr-2">{p.sku}</span>
                        <span className="font-medium text-slate-900">{p.descripcion}</span>
                      </div>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums shrink-0">
                        {p.cantidad} {t.common.units}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {!isLocked && (
                <form onSubmit={handleAddPart} className="space-y-2.5 border-t border-slate-100 pt-3">
                  <Select
                    value={partProductId}
                    onChange={(e) => setPartProductId(e.target.value)}
                    className="min-h-[44px]"
                  >
                    <option value="">{mp.selectPart}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                        {p.sku} · {p.nombre} ({mp.stockAvailable}: {p.stock})
                      </option>
                    ))}
                  </Select>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min="1"
                      value={partQty}
                      onChange={(e) => setPartQty(e.target.value)}
                      className="w-24 min-h-[44px]"
                      aria-label={t.common.quantity}
                    />
                    <Button type="submit" className="flex-1 min-h-[44px]" disabled={!partProductId}>
                      <Plus className="h-4 w-4" />
                      {mp.addPartBtn}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {mp.restockTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isLocked && (
                <form onSubmit={handleRequestRestock} className="space-y-2.5">
                  <Select
                    value={restockProductId}
                    onChange={(e) => {
                      setRestockProductId(e.target.value);
                      const prod = products.find((p) => p.id === e.target.value);
                      if (prod && !restockDesc.trim()) setRestockDesc(prod.nombre);
                    }}
                    className="min-h-[44px]"
                  >
                    <option value="">{mp.selectPart}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} · {p.nombre} ({p.stock} {t.common.units})
                      </option>
                    ))}
                  </Select>
                  <div className="flex gap-2">
                    <Input
                      value={restockDesc}
                      onChange={(e) => setRestockDesc(e.target.value)}
                      placeholder={mp.restockDesc}
                      className="flex-1 min-h-[44px]"
                    />
                    <Input
                      type="number"
                      min="1"
                      value={restockQty}
                      onChange={(e) => setRestockQty(e.target.value)}
                      className="w-20 min-h-[44px]"
                      aria-label={t.common.quantity}
                    />
                  </div>
                  <Input
                    value={restockNotes}
                    onChange={(e) => setRestockNotes(e.target.value)}
                    placeholder={mp.restockNotes}
                    className="min-h-[44px]"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    className="w-full min-h-[44px]"
                    disabled={!restockDesc.trim() && !restockProductId}
                  >
                    {mp.restockBtn}
                  </Button>
                </form>
              )}

              <div className="border-t border-slate-100 pt-3">
                {(order.solicitudesReposicion ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">{mp.noRestock}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {(order.solicitudesReposicion ?? []).map((req) => (
                      <li key={req.id} className="py-2.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">
                            {req.cantidad}× {req.descripcion}
                          </span>
                          <StatusText
                            label={
                              req.estado === 'Recibida'
                                ? lang === 'en' ? 'Received' : 'Recibida'
                                : req.estado === 'Solicitada'
                                  ? lang === 'en' ? 'Ordered' : 'Solicitada'
                                  : lang === 'en' ? 'Pending' : 'Pendiente'
                            }
                            tone={req.estado === 'Recibida' ? 'green' : req.estado === 'Solicitada' ? 'blue' : 'amber'}
                          />
                        </div>
                        {req.notas && <p className="text-slate-600">{req.notas}</p>}
                        <p className="text-[11px] text-slate-400">
                          {req.mecanicoNombre} · {dateTime(req.fecha)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: QUALITY & OBSERVATIONS */}
      {tab === 'quality' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                {mp.qcTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                rows={5}
                value={qcNotes}
                onChange={(e) => setQcNotes(e.target.value)}
                placeholder={mp.qcPlaceholder}
                disabled={isLocked}
              />
              {!isLocked && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 min-h-[44px]"
                    onClick={() => mechanicSaveQualityNotes(order.id, mechanic.id, qcNotes, false)}
                  >
                    {mp.saveQcNotes}
                  </Button>
                  <Button
                    className="flex-1 min-h-[44px]"
                    onClick={() => mechanicSaveQualityNotes(order.id, mechanic.id, qcNotes, true)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {mp.markCompletedQc}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{mp.observationLabel}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddObs} className="space-y-3">
                <Textarea
                  rows={5}
                  value={obsText}
                  onChange={(e) => setObsText(e.target.value)}
                  placeholder={mp.observationPlaceholder}
                  disabled={isLocked}
                />
                <Button type="submit" className="w-full min-h-[44px]" disabled={isLocked || !obsText.trim()}>
                  {mp.addObservation}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: HISTORY */}
      {tab === 'history' && (
        <Card>
          <CardHeader>
            <CardTitle>{mp.tabHistory}</CardTitle>
          </CardHeader>
          <CardContent>
            {order.timeline.length === 0 ? (
              <p className="text-xs text-slate-500">{mp.historyEmpty}</p>
            ) : (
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
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
