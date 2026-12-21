import {
  LayoutDashboard,
  Calendar,
  ClipboardList,
  Users,
  Car,
  Wrench,
  Package,
  Layers,
  FileSpreadsheet,
  Receipt,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ExternalLink,
  HardHat,
  Globe,
} from 'lucide-react';
import type { RouteKey } from '../../models/types';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import { cn } from '../../utils/cn';

interface NavItem {
  key: RouteKey;
  icon: typeof LayoutDashboard;
  group: 'principal' | 'directorio' | 'recursos' | 'finanzas';
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', icon: LayoutDashboard, group: 'principal' },
  { key: 'agenda', icon: Calendar, group: 'principal' },
  { key: 'ordenes', icon: ClipboardList, group: 'principal' },
  { key: 'clientes', icon: Users, group: 'directorio' },
  { key: 'vehiculos', icon: Car, group: 'directorio' },
  { key: 'mecanicos', icon: Wrench, group: 'recursos' },
  { key: 'inventario', icon: Package, group: 'recursos' },
  { key: 'servicios', icon: Layers, group: 'recursos' },
  { key: 'presupuestos', icon: FileSpreadsheet, group: 'finanzas' },
  { key: 'facturas', icon: Receipt, group: 'finanzas' },
  { key: 'informes', icon: BarChart3, group: 'finanzas' },
  { key: 'configuracion', icon: Settings, group: 'finanzas' },
];

const GROUPS: Array<'principal' | 'directorio' | 'recursos' | 'finanzas'> = [
  'principal',
  'directorio',
  'recursos',
  'finanzas',
];

export function Sidebar() {
  const route = useWorkshopStore((s) => s.route);
  const navigate = useWorkshopStore((s) => s.navigate);
  const collapsed = useWorkshopStore((s) => s.config.sidebarContraida);
  const toggleCollapsed = useWorkshopStore((s) => s.toggleSidebarCollapsed);
  const mobileOpen = useWorkshopStore((s) => s.mobileSidebarOpen);
  const setMobileOpen = useWorkshopStore((s) => s.setMobileSidebarOpen);
  const { t } = useI18n();

  const activeKey: RouteKey = route === 'orden-detalle' ? 'ordenes' : route;

  const renderNavContent = (isMobile: boolean) => {
    const mini = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-[#0B1F3A] text-slate-200 select-none">
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-md"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
              <Wrench className="h-4.5 w-4.5" strokeWidth={2.2} />
            </div>
            {!mini && (
              <span className="font-display text-[15px] font-bold tracking-tight text-white whitespace-nowrap truncate">
                {t.app.brand}
              </span>
            )}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t.app.closeMenu}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Navegación principal">
          {GROUPS.map((grp) => {
            const items = NAV_ITEMS.filter((i) => i.group === grp);
            return (
              <div key={grp}>
                {!mini && (
                  <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400/90">
                    {t.navGroups[grp]}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeKey === item.key;
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => navigate(item.key)}
                          title={mini ? t.nav[item.key] : undefined}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                            mini && 'justify-center px-0',
                            isActive
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-slate-300 hover:bg-[#132E52] hover:text-white'
                          )}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                          {!mini && <span className="truncate">{t.nav[item.key]}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Portal links + Collapse control */}
        <div className="border-t border-white/10 p-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              window.history.pushState({}, '', '/clientes');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            title={mini ? t.clientPortal.navLink : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-emerald-200 hover:bg-[#132E52] hover:text-white transition-colors cursor-pointer',
              mini && 'justify-center px-0'
            )}
          >
            <Globe className="h-4 w-4 shrink-0" />
            {!mini && (
              <>
                <span className="truncate flex-1 text-left">{t.clientPortal.navLink}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              window.history.pushState({}, '', '/mecanicos');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            title={mini ? t.mechanicPortal.navLink : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-blue-200 hover:bg-[#132E52] hover:text-white transition-colors cursor-pointer',
              mini && 'justify-center px-0'
            )}
          >
            <HardHat className="h-4 w-4 shrink-0" />
            {!mini && (
              <>
                <span className="truncate flex-1 text-left">{t.mechanicPortal.navLink}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </>
            )}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#132E52] hover:text-white transition-colors cursor-pointer',
                mini && 'justify-center px-0'
              )}
              aria-label={mini ? t.app.expandSidebar : t.app.collapseSidebar}
            >
              {mini ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t.app.collapseSidebar}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'no-print hidden lg:block shrink-0 border-r border-[#071529] transition-[width] duration-200',
          collapsed ? 'w-[68px]' : 'w-[244px]'
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[82vw] shadow-2xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
