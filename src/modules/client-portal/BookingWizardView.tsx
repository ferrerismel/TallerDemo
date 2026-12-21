import * as React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import type { Appointment, PublicVehicleType, ServiceCategory } from '../../models/types';
import {
  calculateServicesSummary,
  formatIsoDateLocal,
  getAvailableSlotsForDate,
  getEffectivePortalConfig,
} from '../../utils/booking';
import { Button } from '../../components/ui/button';
import { Input, Label, Select, Textarea } from '../../components/ui/controls';
import { BookingCalendarStep } from './BookingCalendarStep';
import { cn } from '../../utils/cn';

const VEHICLE_TYPES: PublicVehicleType[] = [
  'Turismo',
  'SUV',
  'Furgoneta',
  'Eléctrico / Híbrido',
  'Motocicleta',
];

const CATEGORIES_ORDER: ServiceCategory[] = [
  'Mantenimiento preventivo',
  'Mecánica general',
  'Electrónica',
  'Electricidad',
  'Neumáticos',
  'Climatización',
  'Chapa',
  'Pintura',
];

interface BookingWizardViewProps {
  initialServiceIds?: string[];
  onBackHome: () => void;
  onGoToLookup: (code?: string, contact?: string) => void;
}

export function BookingWizardView({
  initialServiceIds = [],
  onBackHome,
  onGoToLookup,
}: BookingWizardViewProps) {
  const services = useWorkshopStore((s) => s.services);
  const appointments = useWorkshopStore((s) => s.appointments);
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const config = useWorkshopStore((s) => s.config);
  const createPublicReservation = useWorkshopStore((s) => s.createPublicReservation);

  const { t, lang, money, tCategory, date } = useI18n();
  const portalConfig = React.useMemo(() => getEffectivePortalConfig(config), [config]);

  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5>(1);
  const [categoryFilter, setCategoryFilter] = React.useState<ServiceCategory | 'all'>('all');
  const [selectedServiceIds, setSelectedServiceIds] = React.useState<string[]>(initialServiceIds);

  // Step 2: Vehicle
  const [marca, setMarca] = React.useState('');
  const [modelo, setModelo] = React.useState('');
  const [anio, setAnio] = React.useState(String(new Date().getFullYear() - 3));
  const [matricula, setMatricula] = React.useState('');
  const [tipoVehiculo, setTipoVehiculo] = React.useState<PublicVehicleType>('Turismo');
  const [kilometrajeAprox, setKilometrajeAprox] = React.useState('');

  // Step 3: Client
  const [nombreCompleto, setNombreCompleto] = React.useState('');
  const [telefono, setTelefono] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [observaciones, setObservaciones] = React.useState('');

  // Step 4: Date & Time
  const [selectedDate, setSelectedDate] = React.useState('');
  const [selectedTime, setSelectedTime] = React.useState('');

  // Validation & Result
  const [errorMsg, setErrorMsg] = React.useState('');
  const [createdApt, setCreatedApt] = React.useState<Appointment | null>(null);
  const [copied, setCopied] = React.useState(false);

  const selectedServices = React.useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s.id)),
    [services, selectedServiceIds]
  );

  const summary = React.useMemo(
    () => calculateServicesSummary(selectedServices),
    [selectedServices]
  );

  // Auto-select first genuinely available date when entering Step 4 if empty
  React.useEffect(() => {
    if (step !== 4 || selectedDate) return;
    const now = new Date();
    for (let offset = 1; offset <= 21; offset++) {
      const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const iso = formatIsoDateLocal(candidate);
      const free = getAvailableSlotsForDate({
        dateIso: iso,
        durationMinutes: summary.duracionTotalMin || 60,
        requiredSpecialties: summary.especialidadesRequeridas,
        appointments,
        mechanics,
        portalConfig,
        now,
      });
      if (free.length > 0) {
        setSelectedDate(iso);
        break;
      }
    }
  }, [step, selectedDate, summary, appointments, mechanics, portalConfig]);

  const toggleService = (id: string) => {
    setErrorMsg('');
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredServices = React.useMemo(
    () =>
      services.filter((s) => categoryFilter === 'all' || s.categoria === categoryFilter),
    [services, categoryFilter]
  );

  const validateAndNext = () => {
    setErrorMsg('');
    if (step === 1) {
      if (selectedServiceIds.length === 0) {
        setErrorMsg(
          lang === 'en'
            ? 'Select at least one service to continue.'
            : 'Selecciona al menos un servicio para continuar.'
        );
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const yr = Number(anio);
      if (marca.trim().length < 2) {
        setErrorMsg(lang === 'en' ? 'Enter the vehicle brand.' : 'Indica la marca del vehículo.');
        return;
      }
      if (modelo.trim().length < 1) {
        setErrorMsg(lang === 'en' ? 'Enter the vehicle model.' : 'Indica el modelo del vehículo.');
        return;
      }
      if (!Number.isFinite(yr) || yr < 1970 || yr > new Date().getFullYear() + 1) {
        setErrorMsg(lang === 'en' ? 'Enter a valid year.' : 'Indica un año válido.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (nombreCompleto.trim().length < 3) {
        setErrorMsg(lang === 'en' ? 'Enter your full name.' : 'Indica tu nombre y apellidos.');
        return;
      }
      if (telefono.replace(/\D/g, '').length < 7) {
        setErrorMsg(lang === 'en' ? 'Enter a valid phone number.' : 'Indica un teléfono válido.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg(lang === 'en' ? 'Enter a valid email address.' : 'Indica un correo electrónico válido.');
        return;
      }
      setStep(4);
    } else if (step === 4) {
      if (!selectedDate || !selectedTime) {
        setErrorMsg(
          lang === 'en'
            ? 'Choose an available date and time slot.'
            : 'Selecciona una fecha y una hora disponible.'
        );
        return;
      }
      setStep(5);
    }
  };

  const handleConfirm = () => {
    setErrorMsg('');
    const result = createPublicReservation({
      serviceIds: selectedServiceIds,
      vehicle: {
        marca,
        modelo,
        anio: Number(anio),
        matricula: matricula.trim() || undefined,
        tipoVehiculo,
        kilometrajeAprox: kilometrajeAprox ? Math.max(0, Number(kilometrajeAprox) || 0) : undefined,
      },
      client: {
        nombreCompleto,
        telefono,
        email,
        observaciones,
      },
      fecha: selectedDate,
      horaInicio: selectedTime,
    });

    if (!result.ok) {
      setErrorMsg(result.error);
      setStep(4);
      return;
    }
    setCreatedApt(result.appointment);
  };

  const copyCode = async () => {
    if (!createdApt?.codigoReserva) return;
    try {
      await navigator.clipboard.writeText(createdApt.codigoReserva);
      setCopied(true);
      toast.success(t.clientPortal.codeCopied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const stepsMeta = [
    { num: 1 as const, label: t.clientPortal.step1 },
    { num: 2 as const, label: t.clientPortal.step2 },
    { num: 3 as const, label: t.clientPortal.step3 },
    { num: 4 as const, label: t.clientPortal.step4 },
    { num: 5 as const, label: t.clientPortal.step5 },
  ];

  // Success screen
  if (createdApt) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12 sm:py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 mb-5">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.clientPortal.successTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            {t.clientPortal.successSubtitle}
          </p>

          <div className="mt-7 rounded-lg border border-slate-200 bg-slate-50 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-center sm:text-left">
              <p className="text-xs text-slate-500">{t.clientPortal.bookingCodeLabel}</p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-wide text-[#0B1F3A] tabular-nums">
                {createdApt.codigoReserva}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={copyCode} className="min-h-[40px]">
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? t.clientPortal.codeCopied : t.clientPortal.copyCode}
            </Button>
          </div>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left border-t border-slate-100 pt-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryServices}</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{createdApt.motivo}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryDateTime}</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {date(createdApt.fecha, 'dd MMM yyyy')} · {createdApt.horaInicio}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.summaryVehicle}</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {marca} {modelo} ({anio}) {matricula ? `· ${matricula.toUpperCase()}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.clientPortal.totalEstimate}</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {money(createdApt.precioOrientativo ?? summary.precioOrientativoTotal)} ·{' '}
                {createdApt.duracionMinutos} {t.common.minutes}
              </dd>
            </div>
          </dl>

          <p className="mt-6 text-xs text-slate-500">{t.clientPortal.demoNotice}</p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              onClick={() => onGoToLookup(createdApt.codigoReserva, email)}
              className="w-full sm:w-auto min-h-[44px]"
            >
              <Search className="h-4 w-4" />
              {t.clientPortal.lookupThisBooking}
            </Button>
            <Button
              variant="outline"
              onClick={onBackHome}
              className="w-full sm:w-auto min-h-[44px]"
            >
              {t.clientPortal.wizardBackHome}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.clientPortal.wizardBackHome}
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.clientPortal.wizardTitle}
          </h1>
        </div>
        {selectedServices.length > 0 && (
          <div className="hidden sm:block text-right text-xs text-slate-600 tabular-nums">
            <p className="font-semibold text-slate-900">
              {selectedServices.length}{' '}
              {selectedServices.length === 1
                ? lang === 'en'
                  ? 'selected'
                  : 'seleccionado'
                : t.clientPortal.selectedCount}{' '}
              · {summary.duracionTotalMin} {t.common.minutes}
            </p>
            <p>{t.clientPortal.totalEstimate}: {money(summary.precioOrientativoTotal)}</p>
          </div>
        )}
      </div>

      {/* Stepper */}
      <ol className="mb-8 grid grid-cols-5 gap-2 border-b border-slate-200 pb-4">
        {stepsMeta.map((item) => {
          const isCurrent = step === item.num;
          const isDone = step > item.num;
          return (
            <li key={item.num}>
              <button
                type="button"
                disabled={item.num > step}
                onClick={() => item.num < step && setStep(item.num)}
                className={cn(
                  'w-full flex flex-col sm:flex-row sm:items-center gap-1.5 text-left transition-colors',
                  item.num < step ? 'cursor-pointer' : 'cursor-default'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    isCurrent && 'bg-[#1D4ED8] text-white',
                    isDone && 'bg-[#0B1F3A] text-white',
                    !isCurrent && !isDone && 'bg-slate-200 text-slate-600'
                  )}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : item.num}
                </span>
                <span
                  className={cn(
                    'text-[11px] sm:text-xs font-medium truncate',
                    isCurrent ? 'text-[#0B1F3A]' : isDone ? 'text-slate-700' : 'text-slate-400'
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Error feedback */}
      {errorMsg && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Select Services */}
      {step === 1 && (
        <div className="space-y-5">
          <p className="text-sm text-slate-600">{t.clientPortal.selectServicesHelp}</p>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                categoryFilter === 'all'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              )}
            >
              {t.clientPortal.allCategories}
            </button>
            {CATEGORIES_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  categoryFilter === cat
                    ? 'bg-[#0B1F3A] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                )}
              >
                {tCategory(cat)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredServices.map((srv) => {
              const selected = selectedServiceIds.includes(srv.id);
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => toggleService(srv.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex items-start justify-between gap-4 rounded-lg border p-4 text-left transition-colors cursor-pointer min-h-[76px]',
                    selected
                      ? 'border-[#1D4ED8] bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">{tCategory(srv.categoria)}</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{srv.nombre}</p>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{srv.descripcion}</p>
                    <p className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {srv.duracionMinutos} {t.common.minutes}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800">
                        {t.clientPortal.fromPrice} {money(srv.precioBase)}
                      </span>
                    </p>
                  </div>
                  <span
                    className={cn(
                      'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border',
                      selected
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-slate-300 bg-white'
                    )}
                    aria-hidden="true"
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2: Vehicle Info */}
      {step === 2 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="cp-brand">{t.clientPortal.vehicleBrand} *</Label>
              <Input
                id="cp-brand"
                placeholder="Ej. Toyota, Volkswagen, BMW..."
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-model">{t.clientPortal.vehicleModel} *</Label>
              <Input
                id="cp-model"
                placeholder="Ej. Corolla, Golf, Serie 3..."
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-year">{t.clientPortal.vehicleYear} *</Label>
              <Input
                id="cp-year"
                type="number"
                min={1970}
                max={new Date().getFullYear() + 1}
                value={anio}
                onChange={(e) => setAnio(e.target.value)}
                className="min-h-[44px] tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-plate">{t.clientPortal.vehiclePlate}</Label>
              <Input
                id="cp-plate"
                placeholder="Ej. 4521 KLM"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value.toUpperCase())}
                className="min-h-[44px] font-mono uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-type">{t.clientPortal.vehicleType}</Label>
              <Select
                id="cp-type"
                value={tipoVehiculo}
                onChange={(e) => setTipoVehiculo(e.target.value as PublicVehicleType)}
                className="min-h-[44px]"
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-mileage">{t.clientPortal.vehicleMileage}</Label>
              <Input
                id="cp-mileage"
                type="number"
                min={0}
                placeholder="Ej. 65000"
                value={kilometrajeAprox}
                onChange={(e) => setKilometrajeAprox(e.target.value)}
                className="min-h-[44px] tabular-nums"
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Client Details */}
      {step === 3 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cp-name">{t.clientPortal.clientName} *</Label>
              <Input
                id="cp-name"
                placeholder="Ej. Lucía Martínez Pérez"
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-phone">{t.clientPortal.clientPhone} *</Label>
              <Input
                id="cp-phone"
                type="tel"
                placeholder="+34 612 345 678"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-email">{t.clientPortal.clientEmail} *</Label>
              <Input
                id="cp-email"
                type="email"
                placeholder="tu.nombre@correo.es"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cp-notes">{t.clientPortal.clientNotes}</Label>
              <Textarea
                id="cp-notes"
                rows={3}
                placeholder={t.clientPortal.clientNotesPlaceholder}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Date & Time */}
      {step === 4 && (
        <div className="space-y-4">
          <BookingCalendarStep
            durationMinutes={summary.duracionTotalMin || 60}
            requiredSpecialties={summary.especialidadesRequeridas}
            appointments={appointments}
            mechanics={mechanics}
            portalConfig={portalConfig}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onSelectDate={setSelectedDate}
            onSelectTime={setSelectedTime}
          />
        </div>
      )}

      {/* STEP 5: Summary Confirmation */}
      {step === 5 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-7 space-y-6">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {t.clientPortal.summaryTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm border-t border-slate-100 pt-5">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">
                {t.clientPortal.summaryServices}
              </p>
              <ul className="space-y-1.5">
                {selectedServices.map((srv) => (
                  <li key={srv.id} className="flex items-center justify-between gap-2 text-slate-800">
                    <span className="truncate">{srv.nombre}</span>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0">
                      {money(srv.precioBase)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-900 tabular-nums">
                <span>{t.clientPortal.totalDuration}: {summary.duracionTotalMin} {t.common.minutes}</span>
                <span>{t.clientPortal.totalEstimate}: {money(summary.precioOrientativoTotal)}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500">{t.clientPortal.summaryDateTime}</p>
                <p className="mt-0.5 font-semibold text-[#0B1F3A] tabular-nums">
                  {date(selectedDate, 'EEEE, dd MMMM yyyy')} · {selectedTime}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">{t.clientPortal.summaryVehicle}</p>
                <p className="mt-0.5 text-slate-900">
                  {marca} {modelo} ({anio}) · {tipoVehiculo}
                  {matricula ? ` · ${matricula.toUpperCase()}` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">{t.clientPortal.summaryClient}</p>
                <p className="mt-0.5 text-slate-900">{nombreCompleto}</p>
                <p className="text-xs text-slate-600">{telefono} · {email}</p>
                {observaciones.trim() && (
                  <p className="mt-1 text-xs text-slate-500">{observaciones.trim()}</p>
                )}
              </div>
            </div>
          </div>

          <p className="rounded-md bg-slate-50 px-4 py-3 text-xs text-slate-600">
            {t.clientPortal.summaryNoteDemo}
          </p>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="mt-7 flex items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <Button
          variant="outline"
          onClick={() => (step === 1 ? onBackHome() : setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5))}
          className="min-h-[44px]"
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 1 ? t.clientPortal.wizardBackHome : t.clientPortal.backBtn}
        </Button>

        {step < 5 ? (
          <Button onClick={validateAndNext} className="min-h-[44px]">
            {t.clientPortal.continueBtn}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={handleConfirm} className="min-h-[44px]">
            <Check className="h-4 w-4" />
            {t.clientPortal.confirmBookingBtn}
          </Button>
        )}
      </div>
    </div>
  );
}
