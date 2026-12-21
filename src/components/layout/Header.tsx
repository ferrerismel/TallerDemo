import * as React from 'react';
import { Bell, ChevronRight, Menu, Search, Globe } from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import { DIRECTOR_PROFILE } from '../../data/seed';
import { cn } from '../../utils/cn';
import { GlobalSearch } from './GlobalSearch';

export function Header() {
  const route = useWorkshopStore((s) => s.route);
  const selectedOrderId = useWorkshopStore((s) => s.selectedOrderId);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const notifications = useWorkshopStore((s) => s.notifications);
  const markRead = useWorkshopStore((s) => s.markNotificationRead);
  const markAllRead = useWorkshopStore((s) => s.markAllNotificationsRead);
  const navigate = useWorkshopStore((s) => s.navigate);
  const setMobileOpen = useWorkshopStore((s) => s.setMobileSidebarOpen);

  const { t, lang, setLanguage, dateTime } = useI18n();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.leida).length;
  const activeOrder =
    route === 'orden-detalle' ? workOrders.find((o) => o.id === selectedOrderId) : null;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  React.useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [notifOpen]);

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
        {/* Left: Mobile menu + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label={t.app.openMenu}
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="hidden sm:inline text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              {t.app.brand}
            </button>
            <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-slate-400 shrink-0" />
            {route === 'orden-detalle' ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('ordenes')}
                  className="text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  {t.nav.ordenes}
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-mono font-semibold text-slate-900 truncate">
                  {activeOrder?.numero ?? t.nav['orden-detalle']}
                </span>
              </>
            ) : (
              <span className="font-semibold text-slate-900 truncate">{t.nav[route]}</span>
            )}
          </nav>
        </div>

        {/* Right: Global Search, Language Toggle, Notifications, Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Global search trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-500 hover:border-slate-300 hover:bg-white transition-colors cursor-pointer"
            aria-label={t.app.searchPlaceholder}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xl:inline max-w-[200px] truncate">{t.app.searchShort}</span>
            <kbd className="hidden xl:inline rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
              ⌘K
            </kbd>
          </button>

          {/* Language Toggle ES | EN */}
          <div
            className="flex items-center rounded-md border border-slate-200 bg-slate-100/80 p-0.5"
            role="group"
            aria-label={t.app.language}
          >
            <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLanguage('es')}
              aria-pressed={lang === 'es'}
              className={cn(
                'rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                lang === 'es'
                  ? 'bg-white text-[#0B1F3A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={lang === 'en'}
              className={cn(
                'rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                lang === 'en'
                  ? 'bg-white text-[#0B1F3A] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              EN
            </button>
          </div>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              aria-label={t.app.notifications}
              aria-expanded={notifOpen}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-slate-200 bg-white shadow-xl z-40">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <span className="text-xs font-semibold text-slate-900">{t.app.notifications}</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                    >
                      {t.app.markAllRead}
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      {t.app.noNotifications}
                    </p>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markRead(n.id);
                          if (n.route) navigate(n.route, n.targetId);
                          setNotifOpen(false);
                        }}
                        className={cn(
                          'block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer',
                          !n.leida && 'bg-blue-50/40'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{n.titulo}</span>
                          {!n.leida && (
                            <span className="text-[10px] font-semibold text-blue-700 whitespace-nowrap">
                              {lang === 'en' ? 'New' : 'Nueva'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.mensaje}</p>
                        <p className="mt-1 text-[10px] text-slate-400 tabular-nums">
                          {dateTime(n.fecha)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile */}
          <button
            type="button"
            onClick={() => navigate('configuracion')}
            className="flex items-center gap-2.5 rounded-md pl-1.5 pr-2 py-1 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <img
              src={DIRECTOR_PROFILE.avatarUrl}
              alt={DIRECTOR_PROFILE.nombre}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover border border-slate-200 bg-slate-100"
            />
            <div className="hidden md:block text-left leading-tight">
              <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                {DIRECTOR_PROFILE.nombre}
              </p>
              <p className="text-[11px] text-slate-500 whitespace-nowrap">{t.app.role}</p>
            </div>
          </button>
        </div>
      </header>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
