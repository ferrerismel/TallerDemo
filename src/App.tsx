import * as React from 'react';
import { Toaster } from 'sonner';
import { AppLayout } from './components/layout/AppLayout';
import { useWorkshopStore } from './store/useWorkshopStore';
import { DashboardPage } from './modules/DashboardPage';
import { AgendaPage } from './modules/AgendaPage';
import { WorkOrdersPage } from './modules/WorkOrdersPage';
import { WorkOrderDetailPage } from './modules/WorkOrderDetailPage';
import { ClientsPage } from './modules/ClientsPage';
import { VehiclesPage } from './modules/VehiclesPage';
import { MechanicsPage } from './modules/MechanicsPage';
import { InventoryPage } from './modules/InventoryPage';
import { ServicesPage } from './modules/ServicesPage';
import { QuotesPage } from './modules/QuotesPage';
import { InvoicesPage } from './modules/InvoicesPage';
import { ReportsPage } from './modules/ReportsPage';
import { SettingsPage } from './modules/SettingsPage';
import { MechanicPortalPage } from './modules/mechanic-portal/MechanicPortalPage';
import { ClientPortalPage } from './modules/client-portal/ClientPortalPage';

export function navigateToPath(path: string) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
}

function isMechanicPortalPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/mecanicos';
}

function isClientPortalPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/clientes';
}

export default function App() {
  const route = useWorkshopStore((s) => s.route);
  const idioma = useWorkshopStore((s) => s.config.idioma);
  const [pathname, setPathname] = React.useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  React.useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  React.useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);

  if (isClientPortalPath(pathname)) {
    return (
      <>
        <ClientPortalPage onExitToAdmin={() => navigateToPath('/')} />
        <Toaster position="bottom-right" richColors closeButton />
      </>
    );
  }

  if (isMechanicPortalPath(pathname)) {
    return (
      <>
        <MechanicPortalPage onExitToAdmin={() => navigateToPath('/')} />
        <Toaster position="bottom-right" richColors closeButton />
      </>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage />;
      case 'agenda':
        return <AgendaPage />;
      case 'ordenes':
        return <WorkOrdersPage />;
      case 'orden-detalle':
        return <WorkOrderDetailPage />;
      case 'clientes':
        return <ClientsPage />;
      case 'vehiculos':
        return <VehiclesPage />;
      case 'mecanicos':
        return <MechanicsPage />;
      case 'inventario':
        return <InventoryPage />;
      case 'servicios':
        return <ServicesPage />;
      case 'presupuestos':
        return <QuotesPage />;
      case 'facturas':
        return <InvoicesPage />;
      case 'informes':
        return <ReportsPage />;
      case 'configuracion':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <AppLayout>{renderPage()}</AppLayout>
      <Toaster position="bottom-right" richColors closeButton />
    </>
  );
}
