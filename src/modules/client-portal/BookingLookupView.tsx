import * as React from 'react';
import { ArrowLeft, Calendar, Clock, Search, XCircle } from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import {
  canCancelDirectly,
  getEffectivePortalConfig,
  lookupReservationByCodeAndContact,
} from '../../utils/booking';
import { Button } from '../../components/ui/button';
import { Input, Label, Textarea } from '../../components/ui/controls';
import { StatusText, orderStatusTone } from '../../components/ui/feedback';
import { BookingCalendarStep } from './BookingCalendarStep';

interface BookingLookupViewProps {
  initialCode?: string;
  initialContact?: string;
  onBackHome: () => void;
}

export function BookingLookupView({
  initialCode = '',
  initialContact = '',
  onBackHome,
}: BookingLookupViewProps) {
  const appointments = useWorkshopStore((s) => s.appointments);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const services = useWorkshopStore((s) => s.services);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const config = useWorkshopStore((s) => s.config);
  const clientCancelReservation = useWorkshopStore((s) => s.clientCancelReservation);
  const clientRequestReschedule = useWorkshopStore((s) => s.clientRequestReschedule);

  const { t, lang, money, date, tAppointmentStatus } = useI18n();
  const portalConfig = React.useMemo(() => getEffectivePortalConfig(config), [config]);

  const [code, setCode] = React.useState(initialCode);
  const [contact, setContact] = React.useState(initialContact);
  const [searchedKey, setSearchedKey] = React.useState<{ code: string; contact: string } | null>(
    initialCode && initialContact ? { code: initialCode, contact: initialContact } : null
  );
  const [notFound, setNotFound] = React.useState(false);

  const [showCancelForm, setShowCancelForm] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState('');

  const [showReschedule, setShowReschedule] = React.useState(false);
  const [newDate, setNewDate] = React.useState('');
  const [newTime, setNewTime] = React.useState('');
  const [rescheduleError, setRescheduleError] = React.useState('');

  // Keep matched reservation live from store so admin/client updates reflect immediately
  const foundApt = React.useMemo(() => {
    if (!searchedKey) return null;
    return lookupReservationByCodeAndContact({
      code: searchedKey.code,
      contact: searchedKey.contact,
      appointments,
      clients,
    });
  }, [searchedKey, appointments, clients]);

  const matchedVehicle = foundApt
    ? vehicles.find((v) => v.id === foundApt.vehicleId)
    : undefined;
  const matchedClient = foundApt
    ? clients.find((c) => c.id === foundApt.clientId)
    : undefined;
  const matchedSpecialties = React.useMemo(() => {
    if (!foundApt) return [];
    const ids = foundApt.serviceIds?.length ? foundApt.serviceIds : [foundApt.serviceId];
    return Array.from(
      new Set(
        ids
          .map((id) => services.find((s) => s.id === id)?.especialidadRequerida)
          .filter((sp): sp is NonNullable<typeof sp> => Boolean(sp))
      )
    );
  }, [foundApt, services]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowCancelForm(false);
    setShowReschedule(false);
    setRescheduleError('');
    const result = lookupReservationByCodeAndContact({
      code,
      contact,
      appointments,
      clients,
    });
    if (!result) {
      setSearchedKey(null);
      setNotFound(true);
    } else {
      setNotFound(false);
      setSearchedKey({ code: code.trim(), contact: contact.trim() });
    }
  };

  const canModify =
    foundApt &&
    foundApt.estado !== 'Cancelada' &&
    foundApt.estado !== 'Completada' &&
    foundApt.estado !== 'Atendida';

  const isDirectCancel = foundApt ? canCancelDirectly(foundApt, portalConfig) : false;

  const handleConfirmCancel = () => {
    if (!foundApt) return;
    clientCancelReservation({ appointmentId: foundApt.id, motivo: cancelReason });
    setShowCancelForm(false);
    setCancelReason('');
  };

  const handleConfirmReschedule = () => {
    if (!foundApt) return;
    if (!newDate || !newTime) {
      setRescheduleError(
        lang === 'en' ? 'Choose a new available date and time.' : 'Elige una nueva fecha y hora libre.'
      );
      return;
    }
    const res = clientRequestReschedule({
      appointmentId: foundApt.id,
      fecha: newDate,
      horaInicio: newTime,
    });
    if (!res.ok) {
      setRescheduleError(res.error);
      return;
    }
    setShowReschedule(false);
    setNewDate('');
    setNewTime('');
    setRescheduleError('');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-3 cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.clientPortal.wizardBackHome}
      </button>

      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        {t.clientPortal.lookupTitle}
      </h1>
      <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
        {t.clientPortal.lookupSubtitle}
      </p>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="lookup-code">{t.clientPortal.lookupCodeLabel}</Label>
            <Input
              id="lookup-code"
              placeholder="Ej. RES-2026-4102"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="min-h-[44px] font-mono uppercase"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lookup-contact">{t.clientPortal.lookupContactLabel}</Label>
            <Input
              id="lookup-contact"
              placeholder="correo@ejemplo.es / +34 6..."
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="min-h-[44px]"
              required
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500">{t.clientPortal.lookupPrivacyNote}</p>
          <Button type="submit" className="min-h-[44px] shrink-0">
            <Search className="h-4 w-4" />
            {t.clientPortal.lookupBtn}
          </Button>
        </div>
      </form>

      {notFound && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          {t.clientPortal.lookupNotFound}
        </div>
      )}

      {/* Found Booking Details */}
      {foundApt && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-slate-500">{t.clientPortal.bookingCodeLabel}</p>
              <p className="font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                {foundApt.codigoReserva}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500">{t.clientPortal.statusLabel}</p>
              <StatusText
                label={tAppointmentStatus(foundApt.estado)}
                tone={orderStatusTone(foundApt.estado)}
                className="text-sm"
              />
            </div>
          </div>

          {foundApt.solicitudCliente && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              {t.clientPortal.pendingRequestNote}
              {foundApt.solicitudCliente.motivo ? ` · ${foundApt.solicitudCliente.motivo}` : ''}
            </div>
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryServices}</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{foundApt.motivo}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryDateTime}</dt>
              <dd className="mt-0.5 font-semibold text-slate-900 inline-flex items-center gap-2 tabular-nums">
                <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {date(foundApt.fecha, 'dd MMM yyyy')} · {foundApt.horaInicio}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryVehicle}</dt>
              <dd className="mt-0.5 text-slate-900">
                {matchedVehicle
                  ? `${matchedVehicle.marca} ${matchedVehicle.modelo} (${matchedVehicle.anio}) · ${matchedVehicle.matricula}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.totalDuration}</dt>
              <dd className="mt-0.5 text-slate-900 inline-flex items-center gap-2 tabular-nums">
                <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {foundApt.duracionMinutos} {t.common.minutes}
                {typeof foundApt.precioOrientativo === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{money(foundApt.precioOrientativo)}</span>
                  </>
                )}
              </dd>
            </div>
            {matchedClient && (
              <div>
                <dt className="text-xs text-slate-500">{t.clientPortal.summaryClient}</dt>
                <dd className="mt-0.5 text-slate-900">
                  {matchedClient.nombre} {matchedClient.apellidos}
                </dd>
              </div>
            )}
            {foundApt.notasCliente && (
              <div>
                <dt className="text-xs text-slate-500">{t.clientPortal.workshopNotesLabel}</dt>
                <dd className="mt-0.5 text-slate-700">{foundApt.notasCliente}</dd>
              </div>
            )}
          </dl>

          {canModify && !showCancelForm && !showReschedule && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 border-t border-slate-100 pt-5">
              <Button
                variant="outline"
                onClick={() => {
                  setShowReschedule(true);
                  setShowCancelForm(false);
                }}
                className="min-h-[44px]"
              >
                <Calendar className="h-4 w-4" />
                {t.clientPortal.rescheduleBtn}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowCancelForm(true);
                  setShowReschedule(false);
                }}
                className="min-h-[44px] text-red-700 hover:bg-red-50 hover:text-red-800"
              >
                <XCircle className="h-4 w-4" />
                {isDirectCancel ? t.clientPortal.cancelBtn : t.clientPortal.requestCancelBtn}
              </Button>
            </div>
          )}

          {/* Cancel panel */}
          {showCancelForm && (
            <div className="rounded-lg border border-red-200 bg-red-50/50 p-4 space-y-3">
              <p className="text-xs text-slate-700">
                {isDirectCancel
                  ? t.clientPortal.cancelPolicyDirect
                  : t.clientPortal.cancelPolicyRequest}
              </p>
              <Textarea
                rows={2}
                placeholder={t.clientPortal.cancelReasonPlaceholder}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowCancelForm(false)}>
                  {t.common.back}
                </Button>
                <Button variant="destructive" size="sm" onClick={handleConfirmCancel}>
                  {isDirectCancel
                    ? t.clientPortal.confirmCancelBtn
                    : t.clientPortal.requestCancelBtn}
                </Button>
              </div>
            </div>
          )}

          {/* Reschedule panel */}
          {showReschedule && (
            <div className="border-t border-slate-100 pt-5 space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {t.clientPortal.rescheduleTitle}
              </h3>
              {rescheduleError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                  {rescheduleError}
                </p>
              )}
              <BookingCalendarStep
                durationMinutes={foundApt.duracionMinutos}
                requiredSpecialties={matchedSpecialties}
                appointments={appointments}
                mechanics={mechanics}
                portalConfig={portalConfig}
                selectedDate={newDate}
                selectedTime={newTime}
                excludeAppointmentId={foundApt.id}
                onSelectDate={setNewDate}
                onSelectTime={setNewTime}
              />
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" onClick={() => setShowReschedule(false)}>
                  {t.common.cancel}
                </Button>
                <Button onClick={handleConfirmReschedule}>
                  {t.clientPortal.saveRescheduleBtn}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
