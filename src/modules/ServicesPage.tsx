import * as React from 'react';
import { Plus, Search, Pencil, Trash2, Clock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { serviceSchema } from '../validations/schemas';
import type { ServiceCategory, ServiceItem, Specialty } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';

type ServiceFormValues = z.input<typeof serviceSchema>;

const CATEGORIES: ServiceCategory[] = [
  'Mecánica general',
  'Electricidad',
  'Electrónica',
  'Chapa',
  'Pintura',
  'Neumáticos',
  'Mantenimiento preventivo',
  'Climatización',
];

const SPECIALTIES: Specialty[] = [
  'Mecánica general',
  'Electricidad',
  'Electrónica y diagnóstico',
  'Chapa',
  'Pintura',
  'Neumáticos',
  'Aire acondicionado',
];

export function ServicesPage() {
  const services = useWorkshopStore((s) => s.services);
  const addService = useWorkshopStore((s) => s.addService);
  const updateService = useWorkshopStore((s) => s.updateService);
  const deleteService = useWorkshopStore((s) => s.deleteService);
  const { t, money, tCategory, tSpecialty } = useI18n();

  const [search, setSearch] = React.useState('');
  const [catFilter, setCatFilter] = React.useState('all');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ServiceItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ServiceItem | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (catFilter !== 'all' && s.categoria !== catFilter) return false;
      if (!q) return true;
      return (
        s.nombre.toLowerCase().includes(q) ||
        s.codigo.toLowerCase().includes(q) ||
        s.descripcion.toLowerCase().includes(q)
      );
    });
  }, [services, search, catFilter]);

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      codigo: '',
      nombre: '',
      categoria: 'Mecánica general',
      descripcion: '',
      duracionMinutos: 60,
      precioBase: 90,
      especialidadRequerida: 'Mecánica general',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      codigo: `SRV-${String(services.length + 1).padStart(3, '0')}`,
      nombre: '',
      categoria: 'Mecánica general',
      descripcion: '',
      duracionMinutos: 60,
      precioBase: 95,
      especialidadRequerida: 'Mecánica general',
    });
    setModalOpen(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditing(s);
    form.reset({
      codigo: s.codigo,
      nombre: s.nombre,
      categoria: s.categoria,
      descripcion: s.descripcion,
      duracionMinutos: s.duracionMinutos,
      precioBase: s.precioBase,
      especialidadRequerida: s.especialidadRequerida,
    });
    setModalOpen(true);
  };

  const onSubmit = (values: ServiceFormValues) => {
    const parsed = serviceSchema.parse(values);
    if (editing) updateService(editing.id, parsed);
    else addService(parsed);
    setModalOpen(false);
  };

  const columns = React.useMemo<ColumnDef<ServiceItem>[]>(
    () => [
      {
        key: 'codigo',
        header: t.services.code,
        sortable: true,
        sortValue: (s) => s.codigo,
        render: (s) => <span className="font-mono text-xs font-semibold text-slate-700">{s.codigo}</span>,
      },
      {
        key: 'nombre',
        header: t.common.service,
        sortable: true,
        sortValue: (s) => s.nombre,
        render: (s) => (
          <div>
            <p className="font-semibold text-slate-900">{s.nombre}</p>
            <p className="text-[11px] text-slate-500 line-clamp-1">{s.descripcion}</p>
          </div>
        ),
      },
      {
        key: 'categoria',
        header: t.common.category,
        sortable: true,
        sortValue: (s) => s.categoria,
        render: (s) => <span className="text-xs text-slate-700">{tCategory(s.categoria)}</span>,
      },
      {
        key: 'especialidad',
        header: t.services.requiredSpecialty,
        render: (s) => <span className="text-xs text-slate-600">{tSpecialty(s.especialidadRequerida)}</span>,
      },
      {
        key: 'duracion',
        header: t.services.estimatedDuration,
        align: 'right',
        sortable: true,
        sortValue: (s) => s.duracionMinutos,
        render: (s) => (
          <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-slate-600">
            <Clock className="h-3 w-3 text-slate-400" />
            {s.duracionMinutos} {t.common.minutes}
          </span>
        ),
      },
      {
        key: 'precioBase',
        header: t.services.basePrice,
        align: 'right',
        sortable: true,
        sortValue: (s) => s.precioBase,
        render: (s) => (
          <span className="font-mono font-semibold tabular-nums text-slate-900">{money(s.precioBase)}</span>
        ),
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (s) => (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="iconSm" onClick={() => openEdit(s)} aria-label={t.common.edit}>
              <Pencil className="h-3.5 w-3.5 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(s)} aria-label={t.common.delete}>
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [t, money, tCategory, tSpecialty]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.services.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.services.subtitle}</p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t.services.newService}
        </Button>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.services.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="w-auto min-w-[200px]"
          >
            <option value="all">{t.reports.allCategories}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {tCategory(c)}
              </option>
            ))}
          </Select>
        </div>
        <DataTable data={filtered} columns={columns} pageSize={10} />
      </Card>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.services.editService : t.services.newService}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t.services.code}</Label>
              <Input {...form.register('codigo')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.category}</Label>
              <Select {...form.register('categoria')}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {tCategory(c)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.common.service}</Label>
              <Input {...form.register('nombre')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.services.requiredSpecialty}</Label>
              <Select {...form.register('especialidadRequerida')}>
                {SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {tSpecialty(sp)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t.services.estimatedDuration}</Label>
                <Input type="number" min={15} step={15} {...form.register('duracionMinutos')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.services.basePrice}</Label>
                <Input type="number" min={5} step="0.5" {...form.register('precioBase')} />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t.common.description}</Label>
            <Textarea rows={2} {...form.register('descripcion')} />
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
        onConfirm={() => deleteTarget && deleteService(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.nombre ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
