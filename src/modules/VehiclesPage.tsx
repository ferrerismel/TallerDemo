import * as React from 'react';
import { Plus, Search, Pencil, Trash2, Eye, User, ClipboardList } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { vehicleSchema } from '../validations/schemas';
import type { FuelType, Vehicle } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, Sheet } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog, EmptyState, StatusText, orderStatusTone } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';

type VehicleFormValues = z.input<typeof vehicleSchema>;
const FUELS: FuelType[] = ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico', 'GLP'];

export function VehiclesPage() {
  const vehicles = useWorkshopStore((s) => s.vehicles);
  const clients = useWorkshopStore((s) => s.clients);
  const workOrders = useWorkshopStore((s) => s.workOrders);
  const selectedVehicleId = useWorkshopStore((s) => s.selectedVehicleId);
  const addVehicle = useWorkshopStore((s) => s.addVehicle);
  const updateVehicle = useWorkshopStore((s) => s.updateVehicle);
  const deleteVehicle = useWorkshopStore((s) => s.deleteVehicle);
  const navigate = useWorkshopStore((s) => s.navigate);

  const { t, date, tFuel, tOrderStatus } = useI18n();

  const [search, setSearch] = React.useState('');
  const [brandFilter, setBrandFilter] = React.useState('all');
  const [detailId, setDetailId] = React.useState<string | null>(selectedVehicleId);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Vehicle | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Vehicle | null>(null);

  React.useEffect(() => {
    if (selectedVehicleId) setDetailId(selectedVehicleId);
  }, [selectedVehicleId]);

  const brands = React.useMemo(
    () => Array.from(new Set(vehicles.map((v) => v.marca))).sort(),
    [vehicles]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (brandFilter !== 'all' && v.marca !== brandFilter) return false;
      if (!q) return true;
      const owner = clients.find((c) => c.id === v.clientId);
      return (
        v.matricula.toLowerCase().includes(q) ||
        v.marca.toLowerCase().includes(q) ||
        v.modelo.toLowerCase().includes(q) ||
        v.vin.toLowerCase().includes(q) ||
        (owner && `${owner.nombre} ${owner.apellidos}`.toLowerCase().includes(q))
      );
    });
  }, [vehicles, clients, search, brandFilter]);

  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      clientId: clients[0]?.id ?? '',
      matricula: '',
      marca: 'Toyota',
      modelo: '',
      anio: 2022,
      vin: '',
      combustible: 'Híbrido',
      kilometraje: 0,
      color: 'Blanco',
      observaciones: '',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      clientId: clients[0]?.id ?? '',
      matricula: '',
      marca: 'Toyota',
      modelo: '',
      anio: 2023,
      vin: '',
      combustible: 'Híbrido',
      kilometraje: 10000,
      color: 'Gris grafito',
      observaciones: '',
    });
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    form.reset({
      clientId: v.clientId,
      matricula: v.matricula,
      marca: v.marca,
      modelo: v.modelo,
      anio: v.anio,
      vin: v.vin,
      combustible: v.combustible,
      kilometraje: v.kilometraje,
      color: v.color,
      observaciones: v.observaciones ?? '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: VehicleFormValues) => {
    const parsed = vehicleSchema.parse(values);
    if (editing) updateVehicle(editing.id, parsed);
    else addVehicle(parsed);
    setModalOpen(false);
  };

  const columns = React.useMemo<ColumnDef<Vehicle>[]>(
    () => [
      {
        key: 'matricula',
        header: t.vehicles.plate,
        sortable: true,
        sortValue: (v) => v.matricula,
        render: (v) => <span className="font-mono font-bold text-[#0B1F3A]">{v.matricula}</span>,
      },
      {
        key: 'vehiculo',
        header: `${t.vehicles.brand} / ${t.vehicles.model}`,
        sortable: true,
        sortValue: (v) => `${v.marca} ${v.modelo}`,
        render: (v) => (
          <div>
            <p className="font-semibold text-slate-900">
              {v.marca} {v.modelo}
            </p>
            <p className="text-[11px] text-slate-500">
              {v.anio} · {v.color}
            </p>
          </div>
        ),
      },
      {
        key: 'owner',
        header: t.vehicles.owner,
        render: (v) => {
          const c = clients.find((x) => x.id === v.clientId);
          return <span className="text-slate-800">{c ? `${c.nombre} ${c.apellidos}`.trim() : '—'}</span>;
        },
      },
      {
        key: 'combustible',
        header: t.vehicles.fuel,
        render: (v) => <span className="text-xs text-slate-700">{tFuel(v.combustible)}</span>,
      },
      {
        key: 'kilometraje',
        header: t.vehicles.mileage,
        align: 'right',
        sortable: true,
        sortValue: (v) => v.kilometraje,
        render: (v) => <span className="font-mono tabular-nums text-slate-700">{v.kilometraje.toLocaleString()} km</span>,
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (v) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="iconSm" onClick={() => setDetailId(v.id)} aria-label={t.common.view}>
              <Eye className="h-4 w-4 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => openEdit(v)} aria-label={t.common.edit}>
              <Pencil className="h-4 w-4 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(v)} aria-label={t.common.delete}>
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [clients, t, tFuel]
  );

  const detailVehicle = vehicles.find((v) => v.id === detailId) ?? null;
  const detailOwner = detailVehicle ? clients.find((c) => c.id === detailVehicle.clientId) : null;
  const detailOrders = detailVehicle ? workOrders.filter((o) => o.vehicleId === detailVehicle.id) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.vehicles.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.vehicles.subtitle}</p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t.vehicles.newVehicle}
        </Button>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.vehicles.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="w-auto min-w-[160px]"
            aria-label={t.vehicles.brand}
          >
            <option value="all">{t.common.allF} ({vehicles.length})</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </div>

        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(v) => setDetailId(v.id)}
          emptyState={
            <div className="p-6">
              <EmptyState title={t.vehicles.emptyTitle} description={t.vehicles.emptyDesc} actionLabel={t.vehicles.newVehicle} onAction={openCreate} />
            </div>
          }
        />
      </Card>

      {/* Detail Sheet */}
      <Sheet
        open={Boolean(detailVehicle)}
        onClose={() => setDetailId(null)}
        title={detailVehicle ? `${detailVehicle.marca} ${detailVehicle.modelo}` : ''}
        subtitle={detailVehicle ? `${detailVehicle.matricula} · VIN ${detailVehicle.vin}` : ''}
        wide
      >
        {detailVehicle && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-3">{t.vehicles.technicalSheet}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs rounded-md border border-slate-200 p-4">
                <div>
                  <p className="text-slate-500">{t.vehicles.plate}</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900">{detailVehicle.matricula}</p>
                </div>
                <div>
                  <p className="text-slate-500">{t.vehicles.year}</p>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{detailVehicle.anio}</p>
                </div>
                <div>
                  <p className="text-slate-500">{t.vehicles.fuel}</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{tFuel(detailVehicle.combustible)}</p>
                </div>
                <div>
                  <p className="text-slate-500">{t.vehicles.mileage}</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {detailVehicle.kilometraje.toLocaleString()} km
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">{t.vehicles.color}</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{detailVehicle.color}</p>
                </div>
                <div>
                  <p className="text-slate-500">{t.vehicles.lastService}</p>
                  <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                    {date(detailVehicle.fechaUltimaRevision)}
                  </p>
                </div>
              </div>
            </div>

            {detailOwner && (
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  navigate('clientes', detailOwner.id);
                }}
                className="flex w-full items-center justify-between rounded-md border border-slate-200 p-3.5 text-left text-xs hover:border-blue-300 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <User className="h-4 w-4 text-blue-700" />
                  <span>
                    <p className="text-slate-500">{t.vehicles.owner}</p>
                    <p className="font-semibold text-slate-900">
                      {detailOwner.nombre} {detailOwner.apellidos}
                    </p>
                  </span>
                </span>
                <span className="text-slate-500 tabular-nums">{detailOwner.telefono}</span>
              </button>
            )}

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-3">
                {t.vehicles.repairHistory} ({detailOrders.length})
              </h3>
              {detailOrders.length === 0 ? (
                <p className="text-xs text-slate-500">{t.common.noData}</p>
              ) : (
                <div className="space-y-2">
                  {detailOrders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setDetailId(null);
                        navigate('orden-detalle', o.id);
                      }}
                      className="flex w-full items-center justify-between rounded-md border border-slate-200 p-3 text-left text-xs hover:border-blue-300 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ClipboardList className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="min-w-0">
                          <span className="font-mono font-semibold text-slate-900">{o.numero}</span>
                          <p className="text-slate-500 truncate">{o.problemaReportado}</p>
                        </span>
                      </span>
                      <StatusText label={tOrderStatus(o.estado)} tone={orderStatusTone(o.estado)} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {detailVehicle.observaciones && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">{t.vehicles.maintenanceNotes}</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{detailVehicle.observaciones}</p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => openEdit(detailVehicle)}>
                <Pencil className="h-3.5 w-3.5" />
                {t.vehicles.editVehicle}
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      {/* Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.vehicles.editVehicle : t.vehicles.newVehicle}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.vehicles.owner}</Label>
              <Select {...form.register('clientId')}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.apellidos} ({c.documentoFiscal})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.plate}</Label>
              <Input {...form.register('matricula')} placeholder="1234 ABC" />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.vin}</Label>
              <Input {...form.register('vin')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.brand}</Label>
              <Input {...form.register('marca')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.model}</Label>
              <Input {...form.register('modelo')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.year}</Label>
              <Input type="number" {...form.register('anio')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.fuel}</Label>
              <Select {...form.register('combustible')}>
                {FUELS.map((f) => (
                  <option key={f} value={f}>
                    {tFuel(f)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.mileage}</Label>
              <Input type="number" {...form.register('kilometraje')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.vehicles.color}</Label>
              <Input {...form.register('color')} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t.vehicles.maintenanceNotes}</Label>
            <Textarea rows={2} {...form.register('observaciones')} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteVehicle(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.matricula ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
