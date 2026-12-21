import * as React from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { es, enUS } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, ClipboardList, XCircle, Pencil, CheckCircle2, Globe } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { appointmentSchema } from '../validations/schemas';
import { calculatePortalBookingStats } from '../utils/booking';
import type { Appointment, AppointmentStatus } from '../models/types';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { StatusText, orderStatusTone } from '../components/ui/feedback';
import { cn } from '../utils/cn';
import { toInputDate } from '../utils/format';

type CalendarView = 'day' | 'week' | 'month';
type AppointmentFormValues = z.input<typeof appointmentSchema>;

const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Pendiente de confirmación',
  'Confirmada',
  'Reprogramada',
  'En recepción',
  'En servicio',
  'Completada',
  'Atendida',
  'Cancelada',
];

export function AgendaPage() {
  const appointments = useWorkshopStore((s) => s.appointments);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const services = useWorkshopStore((s) => s.services);
  const addAppointment = useWorkshopStore((s) => s.addAppointment);
  const updateAppointment = useWorkshopStore((s) => s.updateAppointment);
  const cancelAppointment = useWorkshopStore((s) => s.cancelAppointment);
  const addWorkOrder = useWorkshopStore((s) => s.addWorkOrder);
  const resolveClientRequest = useWorkshopStore((s) => s.resolveClientRequest);
  const navigate = useWorkshopStore((s) => s.navigate);

  const { t, lang, money, tAppointmentStatus, tAvailability } = useI18n();
  const locale = lang === 'en' ? enUS : es;

  const [view, setView] = React.useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = React.useState<Date>(new Date());
  const [mechanicFilter, setMechanicFilter] = React.useState<string>('all');
  const [originFilter, setOriginFilter] = React.useState<'all' | 'portal' | 'interno'>('all');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Appointment | null>(null);

  const portalStats = React.useMemo(
    () => calculatePortalBookingStats(appointments),
    [appointments]
  );

  const portalAppointments = React.useMemo(
    () =>
      appointments
        .filter((a) => a.origen === 'portal' || Boolean(a.codigoReserva))
        .sort((a, b) => {
          const score = (st: AppointmentStatus) =>
            st === 'Pendiente de confirmación' ? 0 : st === 'Reprogramada' ? 1 : st === 'Confirmada' ? 2 : 3;
          const diff = score(a.estado) - score(b.estado);
          return diff !== 0 ? diff : `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`);
        }),
    [appointments]
  );

  const filtered = React.useMemo(
    () =>
      appointments.filter((a) => {
        const mechOk = mechanicFilter === 'all' || a.mecanicoId === mechanicFilter;
        const isPortal = a.origen === 'portal' || Boolean(a.codigoReserva);
        const originOk =
          originFilter === 'all' || (originFilter === 'portal' ? isPortal : !isPortal);
        return mechOk && originOk;
      }),
    [appointments, mechanicFilter, originFilter]
  );

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      clientId: clients[0]?.id ?? '',
      vehicleId: vehicles[0]?.id ?? '',
      mecanicoId: mechanics[0]?.id ?? '',
      serviceId: services[0]?.id ?? '',
      fecha: toInputDate(),
      horaInicio: '10:00',
      duracionMinutos: 60,
      estado: 'Confirmada',
      motivo: '',
      notas: '',
    },
  });

  const watchedClientId = form.watch('clientId');
  const clientVehicles = React.useMemo(
    () => vehicles.filter((v) => v.clientId === watchedClientId),
    [vehicles, watchedClientId]
  );

  const openCreate = (dateStr?: string) => {
    setEditing(null);
    const firstClient = clients[0];
    const firstVeh = vehicles.find((v) => v.clientId === firstClient?.id) ?? vehicles[0];
    const firstSrv = services[0];
    form.reset({
      clientId: firstClient?.id ?? '',
      vehicleId: firstVeh?.id ?? '',
      mecanicoId: mechanics[0]?.id ?? '',
      serviceId: firstSrv?.id ?? '',
      fecha: dateStr ?? toInputDate(cursorDate),
      horaInicio: '10:00',
      duracionMinutos: firstSrv?.duracionMinutos ?? 60,
      estado: 'Confirmada',
      motivo: firstSrv?.nombre ?? '',
      notas: '',
    });
    setModalOpen(true);
  };

  const openEdit = (apt: Appointment) => {
    setEditing(apt);
    form.reset({
      clientId: apt.clientId,
      vehicleId: apt.vehicleId,
      mecanicoId: apt.mecanicoId,
      serviceId: apt.serviceId,
      fecha: apt.fecha,
      horaInicio: apt.horaInicio,
      duracionMinutos: apt.duracionMinutos,
      estado: apt.estado,
      motivo: apt.motivo,
      notas: apt.notas ?? '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: AppointmentFormValues) => {
    const parsed = appointmentSchema.parse(values);
    if (editing) {
      updateAppointment(editing.id, parsed);
    } else {
      addAppointment(parsed);
    }
    setModalOpen(false);
  };

  const handleConvertToOrder = (apt: Appointment) => {
    const veh = vehicles.find((v) => v.id === apt.vehicleId);
    const srv = services.find((s) => s.id === apt.serviceId);
    const order = addWorkOrder({
      clientId: apt.clientId,
      vehicleId: apt.vehicleId,
      mecanicoId: apt.mecanicoId,
      prioridad: 'Media',
      especialidadPrincipal: srv?.especialidadRequerida ?? 'Mecánica general',
      fechaEntregaEstimada: toInputDate(addDays(new Date(), 2)),
      kilometraje: veh?.kilometraje ?? 0,
      nivelCombustible: 50,
      estadoExterior: 'Sin daños apreciables',
      problemaReportado: apt.motivo,
      observacionesRecepcion: apt.notas ?? '',
    });
    updateAppointment(apt.id, { estado: 'En recepción' });
    navigate('orden-detalle', order.id);
  };

  const shiftDate = (dir: -1 | 1) => {
    if (view === 'day') setCursorDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    else if (view === 'week') setCursorDate((d) => (dir === 1 ? addDays(d, 7) : subDays(d, 7)));
    else setCursorDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
  };

  const periodLabel = React.useMemo(() => {
    if (view === 'day') return format(cursorDate, 'EEEE, dd MMMM yyyy', { locale });
    if (view === 'week') {
      const s = startOfWeek(cursorDate, { weekStartsOn: 1 });
      const e = endOfWeek(cursorDate, { weekStartsOn: 1 });
      return `${format(s, 'dd MMM', { locale })} – ${format(e, 'dd MMM yyyy', { locale })}`;
    }
    return format(cursorDate, 'MMMM yyyy', { locale });
  }, [view, cursorDate, locale]);

  const weekDays = React.useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursorDate]);

  const monthDays = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });
    const list: Date[] = [];
    let curr = start;
    while (curr <= end) {
      list.push(curr);
      curr = addDays(curr, 1);
    }
    return list;
  }, [cursorDate]);

  const dayAppointments = React.useMemo(() => {
    const key = toInputDate(cursorDate);
    return filtered
      .filter((a) => a.fecha === key)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
  }, [filtered, cursorDate]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.agenda.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.agenda.subtitle}</p>
        </div>
        <Button size="sm" onClick={() => openCreate()}>
          <Plus className="h-4 w-4" />
          {t.agenda.newAppointment}
        </Button>
      </div>

      {/* Portal Reservations Queue */}
      {portalAppointments.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5 min-w-0">
              <Globe className="h-4 w-4 text-[#1D4ED8] shrink-0" />
              <CardTitle className="truncate">{t.clientPortal.adminPortalCardTitle}</CardTitle>
              <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
                {portalStats.total} {t.clientPortal.adminPortalReceived.toLowerCase()} ·{' '}
                {portalStats.pendientes} {t.clientPortal.adminPortalPending.toLowerCase()} ·{' '}
                {portalStats.confirmadas} {t.clientPortal.adminPortalConfirmed.toLowerCase()}
              </span>
            </div>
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
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
              {portalAppointments.map((apt) => {
                const cli = clients.find((c) => c.id === apt.clientId);
                const veh = vehicles.find((v) => v.id === apt.vehicleId);
                return (
                  <div
                    key={apt.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                          {apt.codigoReserva}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-medium text-slate-900 truncate">{apt.motivo}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-600 tabular-nums">
                          {apt.fecha} {apt.horaInicio}
                        </span>
                      </div>
                      <p className="text-slate-500 truncate">
                        {cli ? `${cli.nombre} ${cli.apellidos}`.trim() : '—'}
                        {cli?.telefono ? ` · ${cli.telefono}` : ''}
                        {' · '}
                        {veh ? `${veh.marca} ${veh.modelo} (${veh.matricula})` : '—'}
                        {typeof apt.precioOrientativo === 'number'
                          ? ` · ${money(apt.precioOrientativo)}`
                          : ''}
                      </p>
                      {apt.solicitudCliente && (
                        <div className="pt-1 flex flex-wrap items-center gap-2 text-amber-800">
                          <span className="font-medium">
                            {t.clientPortal.adminClientRequest}:{' '}
                            {apt.solicitudCliente.tipo === 'cancelacion'
                              ? t.clientPortal.requestCancelBtn
                              : t.clientPortal.rescheduleBtn}
                            {apt.solicitudCliente.motivo ? ` (${apt.solicitudCliente.motivo})` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => resolveClientRequest(apt.id, true)}
                            className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            {t.clientPortal.adminAcceptRequest}
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveClientRequest(apt.id, false)}
                            className="font-semibold text-slate-600 hover:underline cursor-pointer"
                          >
                            {t.clientPortal.adminDismissRequest}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusText
                        label={tAppointmentStatus(apt.estado)}
                        tone={orderStatusTone(apt.estado)}
                        className="mr-1"
                      />
                      {(apt.estado === 'Pendiente de confirmación' || apt.estado === 'Reprogramada') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateAppointment(apt.id, { estado: 'Confirmada' })}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {t.clientPortal.adminConfirmApt}
                        </Button>
                      )}
                      {apt.estado === 'Confirmada' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateAppointment(apt.id, { estado: 'Atendida' })}
                        >
                          {t.clientPortal.adminMarkAttended}
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openEdit(apt)}>
                        <Pencil className="h-3.5 w-3.5" />
                        {t.common.edit}
                      </Button>
                      {apt.estado !== 'Cancelada' && apt.estado !== 'Atendida' && apt.estado !== 'Completada' && (
                        <Button size="sm" variant="secondary" onClick={() => handleConvertToOrder(apt)}>
                          <ClipboardList className="h-3.5 w-3.5" />
                          {t.agenda.createOrderFromApt}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Controls */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="iconSm" onClick={() => shiftDate(-1)} aria-label={t.common.previous}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCursorDate(new Date())}>
              {t.agenda.today}
            </Button>
            <Button variant="outline" size="iconSm" onClick={() => shiftDate(1)} aria-label={t.common.next}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <h2 className="ml-2 text-sm font-semibold text-slate-900 capitalize">{periodLabel}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value as 'all' | 'portal' | 'interno')}
              className="w-auto min-w-[140px] h-8 text-xs"
              aria-label="Origen de cita"
            >
              <option value="all">{t.clientPortal.adminOriginAll}</option>
              <option value="portal">{t.clientPortal.adminOriginPortal}</option>
              <option value="interno">{t.clientPortal.adminOriginInternal}</option>
            </Select>

            <Select
              value={mechanicFilter}
              onChange={(e) => setMechanicFilter(e.target.value)}
              className="w-auto min-w-[180px] h-8 text-xs"
              aria-label={t.common.mechanic}
            >
              <option value="all">{t.agenda.allMechanics}</option>
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} {m.apellidos}
                </option>
              ))}
            </Select>

            <div className="flex items-center rounded-md bg-slate-100 p-0.5">
              {(['day', 'week', 'month'] as CalendarView[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={cn(
                    'rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    view === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {t.agenda[mode]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* DAY VIEW */}
        {view === 'day' && (
          <div className="p-4">
            {dayAppointments.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                <p>{t.agenda.noAppointmentsDay}</p>
                <Button className="mt-3" size="sm" variant="outline" onClick={() => openCreate(toInputDate(cursorDate))}>
                  {t.agenda.newAppointment}
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {dayAppointments.map((apt) => {
                  const cli = clients.find((c) => c.id === apt.clientId);
                  const veh = vehicles.find((v) => v.id === apt.vehicleId);
                  const mec = mechanics.find((m) => m.id === apt.mecanicoId);
                  return (
                    <div
                      key={apt.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3.5"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-16 shrink-0 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                          {apt.horaInicio}
                          <p className="text-[11px] font-normal text-slate-400">
                            {apt.duracionMinutos} {t.common.minutes}
                          </p>
                        </div>
                        <div className="min-w-0">
                          {(apt.origen === 'portal' || apt.codigoReserva) && (
                            <p className="text-[11px] font-medium text-[#1D4ED8] mb-0.5">
                              {t.clientPortal.adminPortalTag} · <span className="font-mono">{apt.codigoReserva}</span>
                            </p>
                          )}
                          <p className="text-sm font-semibold text-slate-900 truncate">{apt.motivo}</p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {cli ? `${cli.nombre} ${cli.apellidos}`.trim() : '—'} ·{' '}
                            <span className="font-mono">{veh?.matricula}</span>{' '}
                            {veh ? `${veh.marca} ${veh.modelo}` : ''}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {t.common.mechanic}: {mec ? `${mec.nombre} ${mec.apellidos}` : '—'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <StatusText
                          label={tAppointmentStatus(apt.estado)}
                          tone={orderStatusTone(apt.estado)}
                          className="mr-2"
                        />
                        <Button variant="outline" size="sm" onClick={() => openEdit(apt)}>
                          <Pencil className="h-3.5 w-3.5" />
                          {t.common.edit}
                        </Button>
                        {apt.estado !== 'Cancelada' && apt.estado !== 'Completada' && apt.estado !== 'Atendida' && (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleConvertToOrder(apt)}
                            >
                              <ClipboardList className="h-3.5 w-3.5" />
                              {t.agenda.createOrderFromApt}
                            </Button>
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => cancelAppointment(apt.id)}
                              title={t.agenda.cancelAppointment}
                              aria-label={t.agenda.cancelAppointment}
                            >
                              <XCircle className="h-4 w-4 text-red-600" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* WEEK VIEW */}
        {view === 'week' && (
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {weekDays.map((day) => {
              const key = toInputDate(day);
              const isToday = isSameDay(day, new Date());
              const items = filtered
                .filter((a) => a.fecha === key)
                .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
              return (
                <div key={key} className="min-h-[240px] flex flex-col">
                  <div
                    className={cn(
                      'flex items-center justify-between px-3 py-2.5 border-b border-slate-100 text-xs',
                      isToday ? 'bg-blue-50/70' : 'bg-slate-50/50'
                    )}
                  >
                    <span className="font-medium text-slate-600 capitalize">
                      {format(day, 'EEE', { locale })}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCreate(key)}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full font-semibold tabular-nums cursor-pointer',
                        isToday
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-slate-800 hover:bg-slate-200'
                      )}
                      title={t.agenda.newAppointment}
                    >
                      {format(day, 'd')}
                    </button>
                  </div>
                  <div className="flex-1 p-2 space-y-2">
                    {items.map((apt) => {
                      const veh = vehicles.find((v) => v.id === apt.vehicleId);
                      return (
                        <button
                          key={apt.id}
                          type="button"
                          onClick={() => openEdit(apt)}
                          className={cn(
                            'w-full rounded-md border p-2 text-left text-[11px] transition-colors cursor-pointer',
                            apt.estado === 'Cancelada'
                              ? 'border-red-200 bg-red-50/50 text-red-800 line-through opacity-75'
                              : apt.estado === 'Completada' || apt.estado === 'Atendida'
                                ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                                : apt.origen === 'portal'
                                  ? 'border-blue-300 bg-blue-50/40 hover:border-blue-500'
                                  : 'border-slate-200 bg-white hover:border-blue-400'
                          )}
                        >
                          <p className="font-mono font-semibold text-slate-900 tabular-nums">
                            {apt.horaInicio} · {apt.duracionMinutos}m
                          </p>
                          {(apt.origen === 'portal' || apt.codigoReserva) && (
                            <p className="text-[10px] font-medium text-[#1D4ED8] truncate">
                              {t.clientPortal.adminPortalTag} · {apt.codigoReserva}
                            </p>
                          )}
                          <p className="mt-0.5 font-medium text-slate-800 line-clamp-1">
                            {apt.motivo}
                          </p>
                          <p className="text-slate-500 truncate">{veh?.matricula}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MONTH VIEW */}
        {view === 'month' && (
          <div>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
              {weekDays.map((d) => (
                <div key={d.toISOString()} className="px-2 py-2 text-center capitalize">
                  {format(d, 'EEE', { locale })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {monthDays.map((day) => {
                const key = toInputDate(day);
                const inMonth = isSameMonth(day, cursorDate);
                const isToday = isSameDay(day, new Date());
                const items = filtered
                  .filter((a) => a.fecha === key)
                  .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
                return (
                  <div
                    key={key}
                    className={cn(
                      'min-h-[96px] p-1.5 flex flex-col',
                      !inMonth && 'bg-slate-50/60 text-slate-400'
                    )}
                  >
                    <div className="flex items-center justify-between px-1">
                      <button
                        type="button"
                        onClick={() => openCreate(key)}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums cursor-pointer',
                          isToday ? 'bg-[#1D4ED8] text-white' : 'hover:bg-slate-200'
                        )}
                      >
                        {format(day, 'd')}
                      </button>
                      {items.length > 0 && (
                        <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                          {items.length}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 space-y-1">
                      {items.slice(0, 2).map((apt) => (
                        <button
                          key={apt.id}
                          type="button"
                          onClick={() => openEdit(apt)}
                          className={cn(
                            'block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer',
                            apt.estado === 'Cancelada'
                              ? 'bg-red-50 text-red-700 line-through'
                              : apt.estado === 'Completada' || apt.estado === 'Atendida'
                                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : apt.origen === 'portal' || apt.codigoReserva
                                  ? 'bg-blue-50 text-blue-900 ring-1 ring-inset ring-blue-300 hover:bg-blue-100'
                                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
                          )}
                        >
                          {apt.horaInicio} {apt.motivo}
                        </button>
                      ))}
                      {items.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursorDate(parseISO(key));
                            setView('day');
                          }}
                          className="px-1 text-[10px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          +{items.length - 2}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Mechanic Availability Strip */}
      <Card>
        <CardHeader>
          <CardTitle>{t.agenda.availabilityTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {mechanics.map((m) => {
              const count = appointments.filter(
                (a) => a.mecanicoId === m.id && a.fecha === toInputDate(cursorDate) && a.estado !== 'Cancelada'
              ).length;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {m.nombre} {m.apellidos}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {count}{' '}
                      {lang === 'en'
                        ? count === 1
                          ? 'appointment'
                          : 'appointments'
                        : count === 1
                          ? 'cita'
                          : 'citas'}
                    </p>
                  </div>
                  <StatusText
                    label={tAvailability(m.disponibilidad)}
                    tone={orderStatusTone(m.disponibilidad)}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Appointment Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.agenda.editAppointment : t.agenda.newAppointment}
        size="md"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="apt-client">{t.common.client}</Label>
              <Select
                id="apt-client"
                {...form.register('clientId')}
                onChange={(e) => {
                  form.setValue('clientId', e.target.value);
                  const first = vehicles.find((v) => v.clientId === e.target.value);
                  if (first) form.setValue('vehicleId', first.id);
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
              <Label htmlFor="apt-vehicle">{t.common.vehicle}</Label>
              <Select id="apt-vehicle" {...form.register('vehicleId')}>
                {(clientVehicles.length > 0 ? clientVehicles : vehicles).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.matricula} · {v.marca} {v.modelo}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="apt-service">{t.common.service}</Label>
              <Select
                id="apt-service"
                {...form.register('serviceId')}
                onChange={(e) => {
                  form.setValue('serviceId', e.target.value);
                  const srv = services.find((s) => s.id === e.target.value);
                  if (srv) {
                    form.setValue('motivo', srv.nombre);
                    form.setValue('duracionMinutos', srv.duracionMinutos);
                  }
                }}
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="apt-mechanic">{t.common.mechanic}</Label>
              <Select id="apt-mechanic" {...form.register('mecanicoId')}>
                {mechanics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} {m.apellidos}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="apt-date">{t.common.date}</Label>
              <Input id="apt-date" type="date" {...form.register('fecha')} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="apt-time">{t.agenda.startTime}</Label>
                <Input id="apt-time" type="time" {...form.register('horaInicio')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="apt-dur">{t.agenda.duration}</Label>
                <Input id="apt-dur" type="number" min={15} step={15} {...form.register('duracionMinutos')} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="apt-reason">{t.agenda.reason}</Label>
              <Input id="apt-reason" {...form.register('motivo')} />
              {form.formState.errors.motivo && (
                <p className="text-[11px] text-red-600">{form.formState.errors.motivo.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="apt-status">{t.common.status}</Label>
              <Select id="apt-status" {...form.register('estado')}>
                {APPOINTMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {tAppointmentStatus(st)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {editing && (editing.origen === 'portal' || editing.codigoReserva) && (
            <div className="rounded-md border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0B1F3A]">
                  {t.clientPortal.adminPortalTag} ·{' '}
                  <span className="font-mono">{editing.codigoReserva}</span>
                </span>
                {typeof editing.precioOrientativo === 'number' && (
                  <span className="font-medium tabular-nums">{money(editing.precioOrientativo)}</span>
                )}
              </div>
              {editing.notasCliente && (
                <p className="text-slate-600">{editing.notasCliente}</p>
              )}
              {editing.tipoVehiculo && (
                <p className="text-[11px] text-slate-500">
                  {editing.tipoVehiculo}
                  {editing.kilometrajeAprox ? ` · ${editing.kilometrajeAprox} km` : ''}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="apt-notes">{t.common.notes}</Label>
            <Textarea id="apt-notes" rows={2} {...form.register('notas')} />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {editing && editing.estado !== 'Cancelada' && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => {
                    cancelAppointment(editing.id);
                    setModalOpen(false);
                  }}
                >
                  {t.clientPortal.adminRejectApt}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit">{t.common.save}</Button>
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
