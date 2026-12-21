import { ArrowRight, ShieldAlert, Wrench } from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import { calculateMechanicPortalStats } from '../../utils/calculations';
import { getInitials } from '../../utils/format';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { StatusText, orderStatusTone } from '../../components/ui/feedback';

const MONOGRAM_BG = ['bg-[#0B1F3A]', 'bg-[#1D4ED8]', 'bg-slate-700', 'bg-blue-900'];

export function MechanicLoginView() {
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const loginAsMechanic = useWorkshopStore((s) => s.loginAsMechanic);
  const { t, tLevel, tAvailability, tSpecialty } = useI18n();
  const mp = t.mechanicPortal;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="text-center max-w-2xl mx-auto pt-2">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#0B1F3A] text-white">
          <Wrench className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
          {mp.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{mp.subtitle}</p>
      </div>

      {/* Simulated access notice */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{mp.demoDisclaimer}</p>
      </div>

      {/* 8 Mechanics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {mechanics.map((m, idx) => {
          const stats = calculateMechanicPortalStats(m, workOrders);
          return (
            <Card key={m.id} className="flex h-full flex-col overflow-hidden transition-colors hover:border-blue-300">
              <CardContent className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex items-center gap-3 min-w-0">
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={`${m.nombre} ${m.apellidos}`}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0"
                    />
                  ) : (
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-base font-bold text-white ${MONOGRAM_BG[idx % MONOGRAM_BG.length]}`}
                    >
                      {getInitials(m.nombre, m.apellidos)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {m.nombre} {m.apellidos}
                    </h2>
                    <p className="text-xs text-slate-500">{tLevel(m.nivel)}</p>
                    <div className="mt-1">
                      <StatusText
                        label={tAvailability(m.disponibilidad)}
                        tone={orderStatusTone(m.disponibilidad)}
                      />
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-600 min-h-[38px]">
                  <p className="leading-relaxed">
                    {m.especialidades.map((sp) => tSpecialty(sp)).join(' · ')}
                  </p>
                </div>

                <div className="mt-auto space-y-3">
                  <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-2.5 text-center tabular-nums">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{stats.pendientes}</p>
                      <p className="text-[10px] text-slate-500">{mp.pendingJobs}</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-blue-700">{stats.enCurso}</p>
                      <p className="text-[10px] text-slate-500">{mp.inProgressJobs}</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-700">{stats.terminadas}</p>
                      <p className="text-[10px] text-slate-500">{mp.completedJobs}</p>
                    </div>
                  </div>

                  <Button
                    className="w-full min-h-[44px]"
                    onClick={() => loginAsMechanic(m.id)}
                  >
                    {mp.loginAs}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
