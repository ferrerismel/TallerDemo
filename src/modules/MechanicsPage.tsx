import * as React from 'react';
import { Pencil, Mail, Phone, ExternalLink } from 'lucide-react';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { calculateMechanicPerformance } from '../utils/calculations';
import { getInitials } from '../utils/format';
import type { Mechanic, MechanicAvailability, Specialty } from '../models/types';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select } from '../components/ui/controls';
import { StatusText, orderStatusTone } from '../components/ui/feedback';

const AVAILABILITIES: MechanicAvailability[] = ['Disponible', 'Ocupado', 'En pausa', 'Ausente'];
const SPECIALTIES: Specialty[] = [
  'Mecánica general',
  'Electricidad',
  'Electrónica y diagnóstico',
  'Chapa',
  'Pintura',
  'Neumáticos',
  'Aire acondicionado',
];

const MONOGRAM_BG = ['bg-[#0B1F3A]', 'bg-[#1D4ED8]', 'bg-slate-700', 'bg-blue-900'];

export function MechanicsPage() {
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const updateMechanic = useWorkshopStore((s) => s.updateMechanic);
  const loginAsMechanic = useWorkshopStore((s) => s.loginAsMechanic);

  const { t, money, tAvailability, tLevel, tSpecialty } = useI18n();

  const [availFilter, setAvailFilter] = React.useState('all');
  const [specFilter, setSpecFilter] = React.useState('all');
  const [editing, setEditing] = React.useState<Mechanic | null>(null);
  const [draftAvail, setDraftAvail] = React.useState<MechanicAvailability>('Disponible');
  const [draftRate, setDraftRate] = React.useState('58');
  const [draftHours, setDraftHours] = React.useState('140');
  const [draftPhone, setDraftPhone] = React.useState('');

  const perf = React.useMemo(
    () => calculateMechanicPerformance(mechanics, workOrders),
    [mechanics, workOrders]
  );

  const filtered = React.useMemo(
    () =>
      mechanics.filter((m) => {
        if (availFilter !== 'all' && m.disponibilidad !== availFilter) return false;
        if (specFilter !== 'all' && !m.especialidades.includes(specFilter as Specialty)) return false;
        return true;
      }),
    [mechanics, availFilter, specFilter]
  );

  const openEdit = (m: Mechanic) => {
    setEditing(m);
    setDraftAvail(m.disponibilidad);
    setDraftRate(String(m.tarifaHora));
    setDraftHours(String(m.horasTrabajadasMes));
    setDraftPhone(m.telefono);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateMechanic(editing.id, {
      disponibilidad: draftAvail,
      tarifaHora: Math.max(20, Number(draftRate) || editing.tarifaHora),
      horasTrabajadasMes: Math.max(0, Number(draftHours) || 0),
      telefono: draftPhone.trim() || editing.telefono,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.mechanics.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.mechanics.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
            className="w-auto min-w-[160px]"
            aria-label={t.mechanics.availability}
          >
            <option value="all">{t.mechanics.allAvailability}</option>
            {AVAILABILITIES.map((a) => (
              <option key={a} value={a}>
                {tAvailability(a)}
              </option>
            ))}
          </Select>
          <Select
            value={specFilter}
            onChange={(e) => setSpecFilter(e.target.value)}
            className="w-auto min-w-[180px]"
            aria-label={t.mechanics.specialties}
          >
            <option value="all">{t.mechanics.allSpecialties}</option>
            {SPECIALTIES.map((sp) => (
              <option key={sp} value={sp}>
                {tSpecialty(sp)}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              window.history.pushState({}, '', '/mecanicos');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
          >
            <ExternalLink className="h-4 w-4" />
            {t.mechanicPortal.openPortal}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {filtered.map((m, idx) => {
          const stats = perf.find((p) => p.id === m.id);
          return (
            <Card key={m.id} className="overflow-hidden h-full flex flex-col">
              <CardContent className="p-5 flex flex-col flex-1 gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.avatarUrl ? (
                      <img
                        src={m.avatarUrl}
                        alt={`${m.nombre} ${m.apellidos}`}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100"
                      />
                    ) : (
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${MONOGRAM_BG[idx % MONOGRAM_BG.length]}`}
                      >
                        {getInitials(m.nombre, m.apellidos)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-900 truncate">
                        {m.nombre} {m.apellidos}
                      </h2>
                      <p className="text-xs text-slate-500">{tLevel(m.nivel)}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="iconSm"
                    onClick={() => openEdit(m)}
                    aria-label={`${t.mechanics.editMechanic} ${m.nombre}`}
                  >
                    <Pencil className="h-3.5 w-3.5 text-slate-500" />
                  </Button>
                </div>

                <div className="flex items-center justify-between text-xs border-y border-slate-100 py-2.5">
                  <span className="text-slate-500">{t.mechanics.availability}</span>
                  <StatusText label={tAvailability(m.disponibilidad)} tone={orderStatusTone(m.disponibilidad)} />
                </div>

                <div className="text-xs text-slate-600 min-h-[48px]">
                  <p className="font-medium text-slate-500 mb-1">{t.mechanics.specialties}</p>
                  <p className="text-slate-800 leading-relaxed">
                    {m.especialidades.map((sp) => tSpecialty(sp)).join(' · ')}
                  </p>
                </div>

                <div className="mt-auto space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-2.5 text-center tabular-nums">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{stats?.asignadas ?? 0}</p>
                    <p className="text-[10px] text-slate-500">{t.mechanics.assignedOrders}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-700">{stats?.pendientes ?? 0}</p>
                    <p className="text-[10px] text-slate-500">{t.mechanics.pendingJobs}</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-emerald-700">{stats?.terminadas ?? 0}</p>
                    <p className="text-[10px] text-slate-500">{t.mechanics.completedJobs}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="text-slate-500">{t.mechanics.productivity}</span>
                    <span className="font-semibold text-slate-900">{stats?.productividad ?? 0}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8]"
                      style={{ width: `${Math.min(100, stats?.productividad ?? 0)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {m.horasTrabajadasMes} / {m.horasMesObjetivo}h · {money(m.tarifaHora)}/h
                  </p>
                </div>

                <div className="space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <p className="flex items-center gap-1.5 truncate">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{m.email}</span>
                  </p>
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <Phone className="h-3 w-3 shrink-0" />
                    {m.telefono}
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    loginAsMechanic(m.id);
                    window.history.pushState({}, '', '/mecanicos');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.mechanicPortal.loginAs}
                </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Edit Mechanic Modal */}
      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `${editing.nombre} ${editing.apellidos}` : ''}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t.mechanics.availability}</Label>
            <Select value={draftAvail} onChange={(e) => setDraftAvail(e.target.value as MechanicAvailability)}>
              {AVAILABILITIES.map((a) => (
                <option key={a} value={a}>
                  {tAvailability(a)}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t.mechanics.hourlyRate}</Label>
              <Input type="number" value={draftRate} onChange={(e) => setDraftRate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.mechanics.workedHours}</Label>
              <Input type="number" value={draftHours} onChange={(e) => setDraftHours(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t.clients.phone}</Label>
            <Input value={draftPhone} onChange={(e) => setDraftPhone(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
