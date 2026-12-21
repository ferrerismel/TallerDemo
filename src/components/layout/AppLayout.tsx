import * as React from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useWorkshopStore } from '../../store/useWorkshopStore';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const compact = useWorkshopStore((s) => s.config.densidadCompacta);
  const idioma = useWorkshopStore((s) => s.config.idioma);

  React.useEffect(() => {
    document.body.classList.toggle('density-compact', compact);
  }, [compact]);

  React.useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);

  return (
    <div className="flex min-h-screen w-full bg-[#F4F6F9] text-slate-900">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 px-4 py-6 lg:px-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
