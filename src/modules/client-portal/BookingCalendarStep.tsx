import * as React from 'react';
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { es, enUS } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { Appointment, Mechanic, PublicPortalConfig, Specialty } from '../../models/types';
import {
  formatIsoDateLocal,
  getAvailableSlotsForDate,
  getDateAvailabilitySummary,
  parseIsoDateLocal,
} from '../../utils/booking';
import { cn } from '../../utils/cn';
import { useI18n } from '../../i18n/useI18n';

interface BookingCalendarStepProps {
  durationMinutes: number;
  requiredSpecialties: Specialty[];
  appointments: Appointment[];
  mechanics: Mechanic[];
  portalConfig: PublicPortalConfig;
  selectedDate: string;
  selectedTime: string;
  excludeAppointmentId?: string;
  onSelectDate: (dateIso: string) => void;
  onSelectTime: (horaInicio: string) => void;
}

export function BookingCalendarStep({
  durationMinutes,
  requiredSpecialties,
  appointments,
  mechanics,
  portalConfig,
  selectedDate,
  selectedTime,
  excludeAppointmentId,
  onSelectDate,
  onSelectTime,
}: BookingCalendarStepProps) {
  const { t, lang } = useI18n();
  const locale = lang === 'en' ? enUS : es;
  const [cursorMonth, setCursorMonth] = React.useState<Date>(() =>
    selectedDate ? parseIsoDateLocal(selectedDate) : new Date()
  );

  const monthDays = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorMonth), { weekStartsOn: 1 });
    const list: Date[] = [];
    let d = new Date(start);
    while (d <= end) {
      list.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    return list;
  }, [cursorMonth]);

  const weekHeaders = React.useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return format(d, 'EEE', { locale });
    });
  }, [locale]);

  const slots = React.useMemo(() => {
    if (!selectedDate) return [];
    return getAvailableSlotsForDate({
      dateIso: selectedDate,
      durationMinutes,
      requiredSpecialties,
      appointments,
      mechanics,
      portalConfig,
      excludeAppointmentId,
    });
  }, [selectedDate, durationMinutes, requiredSpecialties, appointments, mechanics, portalConfig, excludeAppointmentId]);

  const todayMonthStart = startOfMonth(new Date());
  const canPrev = cursorMonth > todayMonthStart;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Interactive Calendar */}
      <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 capitalize">
            {format(cursorMonth, 'MMMM yyyy', { locale })}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setCursorMonth((m) => subMonths(m, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              aria-label={t.common.previous}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorMonth((m) => addMonths(m, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label={t.common.next}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1.5 text-center text-[11px] font-medium text-slate-500 capitalize">
          {weekHeaders.map((lbl, idx) => (
            <div key={idx} className="py-1">
              {lbl}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {monthDays.map((day) => {
            const iso = formatIsoDateLocal(day);
            const inMonth = isSameMonth(day, cursorMonth);
            const info = getDateAvailabilitySummary({
              dateIso: iso,
              durationMinutes,
              requiredSpecialties,
              appointments,
              mechanics,
              portalConfig,
              excludeAppointmentId,
            });
            const disabled = !inMonth || info.slotCount === 0;
            const isSelected = selectedDate === iso;

            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                onClick={() => {
                  onSelectDate(iso);
                  onSelectTime('');
                }}
                aria-label={`${iso} - ${
                  info.status === 'holiday'
                    ? t.clientPortal.holidayDay
                    : info.status === 'closed'
                      ? t.clientPortal.closedDay
                      : info.status === 'full'
                        ? t.clientPortal.fullDay
                        : `${info.slotCount} ${t.clientPortal.chooseSlot}`
                }`}
                className={cn(
                  'relative flex flex-col items-center justify-center min-h-[44px] rounded-md border text-xs transition-colors tabular-nums',
                  !inMonth && 'opacity-25 border-transparent',
                  inMonth && disabled && 'border-transparent bg-slate-50 text-slate-300 cursor-not-allowed',
                  inMonth && !disabled && !isSelected && 'border-slate-200 bg-white text-slate-800 hover:border-[#1D4ED8] hover:bg-blue-50/40 cursor-pointer',
                  isSelected && 'border-[#1D4ED8] bg-[#1D4ED8] text-white font-semibold cursor-pointer'
                )}
              >
                <span>{format(day, 'd')}</span>
                {inMonth && info.status === 'limited' && !isSelected && (
                  <span className="text-[9px] font-medium text-amber-700 leading-none mt-0.5">
                    {info.slotCount}
                  </span>
                )}
                {inMonth && info.status === 'holiday' && (
                  <span className="text-[9px] text-slate-400 leading-none mt-0.5">
                    {lang === 'en' ? 'Hol' : 'Fest'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          <span>{t.clientPortal.availableDay}</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700">{t.clientPortal.limitedDay}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-400">{t.clientPortal.holidayDay} / {t.clientPortal.closedDay}</span>
        </div>
      </div>

      {/* Time Slot Picker */}
      <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            {t.clientPortal.chooseSlot}
          </h3>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 tabular-nums whitespace-nowrap">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {durationMinutes} {t.common.minutes}
          </span>
        </div>

        {!selectedDate ? (
          <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center text-xs text-slate-500">
            {t.clientPortal.selectDateFirst}
          </div>
        ) : slots.length === 0 ? (
          <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center text-xs text-slate-500">
            {t.clientPortal.noSlotsForDate}
          </div>
        ) : (
          <>
            <p className="mb-3 text-xs text-slate-500 capitalize">
              {format(parseIsoDateLocal(selectedDate), 'EEEE, dd MMMM yyyy', { locale })}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {slots.map((slot) => {
                const active = selectedTime === slot.horaInicio;
                return (
                  <button
                    key={slot.horaInicio}
                    type="button"
                    onClick={() => onSelectTime(slot.horaInicio)}
                    className={cn(
                      'min-h-[44px] rounded-md border px-2 py-2 text-center font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer',
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-[#1D4ED8] hover:bg-blue-50/50'
                    )}
                  >
                    {slot.horaInicio}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
