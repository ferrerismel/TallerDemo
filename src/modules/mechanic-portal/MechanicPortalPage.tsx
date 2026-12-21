import { ArrowLeft, Globe, LogOut, Wrench } from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import { getOrdersForMechanic } from '../../utils/calculations';
import { Button } from '../../components/ui/button';
import { cn } from '../../utils/cn';
import { MechanicLoginView } from './MechanicLoginView';
import { MechanicWorkspaceView } from './MechanicWorkspaceView';
import { MechanicOrderView } from './MechanicOrderView';

interface MechanicPortalPageProps {
  onExitToAdmin: () => void;
}

export function MechanicPortalPage({ onExitToAdmin }: MechanicPortalPageProps) {
  const mechanics = useWorkshopStore((s) => s.mechanics);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const activeMechanicId = useWorkshopStore((s) => s.activeMechanicId);
  const portalOrderId = useWorkshopStore((s) => s.portalOrderId);
  const logoutMechanic = useWorkshopStore((s) => s.logoutMechanic);
  const setPortalOrderId = useWorkshopStore((s) => s.setPortalOrderId);

  const { t, lang, setLanguage } = useI18n();
  const mp = t.mechanicPortal;

  const activeMechanic = activeMechanicId
    ? mechanics.find((m) => m.id === activeMechanicId) ?? null
    : null;

  // Enforce scoped order visibility strictly
  const activeOrder =
    activeMechanic && portalOrderId
      ? getOrdersForMechanic(workOrders, activeMechanic.id).find((o) => o.id === portalOrderId) ?? null
      : null;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      {/* Independent Corporate Top Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#071529] bg-[#0B1F3A] px-4 lg:px-6 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
            <Wrench className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="font-display text-sm font-bold tracking-tight whitespace-nowrap truncate">
              {t.app.brand}
            </p>
            <p className="text-[11px] text-slate-300 truncate">{mp.title}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* ES / EN toggle */}
          <div
            className="flex items-center rounded-md border border-white/15 bg-white/10 p-0.5"
            role="group"
            aria-label={t.app.language}
          >
            <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-300 hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLanguage('es')}
              aria-pressed={lang === 'es'}
              className={cn(
                'rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                lang === 'es' ? 'bg-white text-[#0B1F3A]' : 'text-slate-200 hover:text-white'
              )}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={lang === 'en'}
              className={cn(
                'rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                lang === 'en' ? 'bg-white text-[#0B1F3A]' : 'text-slate-200 hover:text-white'
              )}
            >
              EN
            </button>
          </div>

          {activeMechanic && (
            <Button
              variant="ghost"
              size="sm"
              onClick={logoutMechanic}
              className="text-slate-200 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{mp.switchMechanic}</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onExitToAdmin}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden md:inline">{mp.backToAdmin}</span>
          </Button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-6 lg:px-8">
        {!activeMechanic ? (
          <MechanicLoginView />
        ) : activeOrder ? (
          <MechanicOrderView
            order={activeOrder}
            mechanic={activeMechanic}
            onBack={() => setPortalOrderId(null)}
          />
        ) : (
          <MechanicWorkspaceView mechanic={activeMechanic} />
        )}
      </main>
    </div>
  );
}
