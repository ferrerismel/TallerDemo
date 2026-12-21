import * as React from 'react';
import { Search, X, ClipboardList, Users, Car, Package, FileSpreadsheet, Receipt } from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);

  const navigate = useWorkshopStore((s) => s.navigate);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const clients = useWorkshopStore((s) => s.clients);
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const products = useWorkshopStore((s) => s.products);
  const quotes = useWorkshopStore((s) => s.quotes);
  const invoices = useWorkshopStore((s) => s.invoices);
  const { t, tOrderStatus } = useI18n();

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return null;

    const ordersMatch = workOrders
      .filter((o) => {
        const cli = clients.find((c) => c.id === o.clientId);
        const veh = vehicles.find((v) => v.id === o.vehicleId);
        return (
          o.numero.toLowerCase().includes(q) ||
          o.problemaReportado.toLowerCase().includes(q) ||
          (cli && `${cli.nombre} ${cli.apellidos}`.toLowerCase().includes(q)) ||
          (veh && veh.matricula.toLowerCase().includes(q))
        );
      })
      .slice(0, 4);

    const clientsMatch = clients
      .filter(
        (c) =>
          `${c.nombre} ${c.apellidos}`.toLowerCase().includes(q) ||
          c.documentoFiscal.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const vehiclesMatch = vehicles
      .filter(
        (v) =>
          v.matricula.toLowerCase().includes(q) ||
          v.marca.toLowerCase().includes(q) ||
          v.modelo.toLowerCase().includes(q) ||
          v.vin.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const productsMatch = products
      .filter(
        (p) =>
          p.sku.toLowerCase().includes(q) ||
          p.nombre.toLowerCase().includes(q) ||
          p.marca.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const quotesMatch = quotes.filter((qu) => qu.numero.toLowerCase().includes(q)).slice(0, 3);
    const invoicesMatch = invoices.filter((inv) => inv.numero.toLowerCase().includes(q)).slice(0, 3);

    const total =
      ordersMatch.length +
      clientsMatch.length +
      vehiclesMatch.length +
      productsMatch.length +
      quotesMatch.length +
      invoicesMatch.length;

    return { ordersMatch, clientsMatch, vehiclesMatch, productsMatch, quotesMatch, invoicesMatch, total };
  }, [query, workOrders, clients, vehicles, products, quotes, invoices]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4.5 w-4.5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.app.searchPlaceholder}
            aria-label={t.app.searchPlaceholder}
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {!results ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">{t.app.searchHint}</p>
          ) : results.total === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              {t.app.searchNoResults} <strong className="text-slate-800">“{query}”</strong>
            </p>
          ) : (
            <div className="space-y-4">
              {results.ordersMatch.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">{t.nav.ordenes}</p>
                  {results.ordersMatch.map((o) => {
                    const veh = vehicles.find((v) => v.id === o.vehicleId);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          navigate('orden-detalle', o.id);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <ClipboardList className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          <span className="font-mono font-semibold text-slate-900">{o.numero}</span>
                          <span className="text-slate-500 truncate">
                            {veh ? `${veh.marca} ${veh.modelo} (${veh.matricula})` : o.problemaReportado}
                          </span>
                        </span>
                        <span className="text-slate-500 whitespace-nowrap">{tOrderStatus(o.estado)}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {results.clientsMatch.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">{t.nav.clientes}</p>
                  {results.clientsMatch.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        navigate('clientes', c.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Users className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="font-medium text-slate-900 truncate">
                          {c.nombre} {c.apellidos}
                        </span>
                      </span>
                      <span className="font-mono text-slate-500">{c.documentoFiscal}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.vehiclesMatch.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">{t.nav.vehiculos}</p>
                  {results.vehiclesMatch.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        navigate('vehiculos', v.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Car className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="font-mono font-semibold text-slate-900">{v.matricula}</span>
                        <span className="text-slate-600 truncate">
                          {v.marca} {v.modelo}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{v.anio}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.productsMatch.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">{t.nav.inventario}</p>
                  {results.productsMatch.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        navigate('inventario');
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Package className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="font-mono text-slate-700">{p.sku}</span>
                        <span className="text-slate-900 truncate">{p.nombre}</span>
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {p.stock} {t.common.units}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {(results.quotesMatch.length > 0 || results.invoicesMatch.length > 0) && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                    {t.nav.presupuestos} / {t.nav.facturas}
                  </p>
                  {results.quotesMatch.map((qu) => (
                    <button
                      key={qu.id}
                      type="button"
                      onClick={() => {
                        navigate('presupuestos');
                        onClose();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-mono font-semibold text-slate-900">{qu.numero}</span>
                    </button>
                  ))}
                  {results.invoicesMatch.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        navigate('facturas');
                        onClose();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <Receipt className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-mono font-semibold text-slate-900">{inv.numero}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
