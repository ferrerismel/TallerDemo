import * as React from 'react';
import { Plus, Search, ArrowLeftRight, Download, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { productSchema, inventoryMovementSchema } from '../validations/schemas';
import { exportToCsv } from '../utils/format';
import type { InventoryMovement, Product } from '../models/types';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog } from '../components/ui/dialog';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog, StatusText } from '../components/ui/feedback';
import { DataTable, type ColumnDef } from '../components/shared/DataTable';
import { cn } from '../utils/cn';

type ProductFormValues = z.input<typeof productSchema>;
type MovementFormValues = z.input<typeof inventoryMovementSchema>;

export function InventoryPage() {
  const products = useWorkshopStore((s) => s.products);
  const suppliers = useWorkshopStore((s) => s.suppliers);
  const movements = useWorkshopStore((s) => s.inventoryMovements);
  const addProduct = useWorkshopStore((s) => s.addProduct);
  const updateProduct = useWorkshopStore((s) => s.updateProduct);
  const deleteProduct = useWorkshopStore((s) => s.deleteProduct);
  const registerStockMovement = useWorkshopStore((s) => s.registerStockMovement);

  const { t, money, dateTime, tMovementType } = useI18n();

  const [activeTab, setActiveTab] = React.useState<'catalog' | 'movements'>('catalog');
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('all');
  const [lowOnly, setLowOnly] = React.useState(false);

  const [productModalOpen, setProductModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Product | null>(null);
  const [movementModalOpen, setMovementModalOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Product | null>(null);

  const categories = React.useMemo(
    () => Array.from(new Set(products.map((p) => p.categoria))).sort(),
    [products]
  );

  const lowStockCount = React.useMemo(
    () => products.filter((p) => p.stock <= p.stockMinimo).length,
    [products]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoria !== categoryFilter) return false;
      if (lowOnly && p.stock > p.stockMinimo) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.nombre.toLowerCase().includes(q) ||
        p.marca.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, lowOnly]);

  const prodForm = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      sku: '',
      nombre: '',
      descripcion: '',
      categoria: 'Filtros',
      marca: 'Bosch',
      stock: 10,
      stockMinimo: 4,
      precioCompra: 10,
      precioVenta: 22,
      supplierId: suppliers[0]?.id ?? '',
      ubicacion: 'A1-01',
    },
  });

  const movForm = useForm<MovementFormValues>({
    resolver: zodResolver(inventoryMovementSchema),
    defaultValues: {
      productId: products[0]?.id ?? '',
      tipo: 'entrada',
      cantidad: 5,
      motivo: '',
      referencia: '',
    },
  });

  const openCreateProduct = () => {
    setEditing(null);
    prodForm.reset({
      sku: `PRD-${1500 + products.length}`,
      nombre: '',
      descripcion: '',
      categoria: categories[0] ?? 'Filtros',
      marca: '',
      stock: 10,
      stockMinimo: 4,
      precioCompra: 10,
      precioVenta: 22,
      supplierId: suppliers[0]?.id ?? '',
      ubicacion: 'B2-04',
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditing(p);
    prodForm.reset({
      sku: p.sku,
      nombre: p.nombre,
      descripcion: p.descripcion,
      categoria: p.categoria,
      marca: p.marca,
      stock: p.stock,
      stockMinimo: p.stockMinimo,
      precioCompra: p.precioCompra,
      precioVenta: p.precioVenta,
      supplierId: p.supplierId,
      ubicacion: p.ubicacion,
    });
    setProductModalOpen(true);
  };

  const openMovement = (productId?: string) => {
    movForm.reset({
      productId: productId ?? products[0]?.id ?? '',
      tipo: 'entrada',
      cantidad: 5,
      motivo: '',
      referencia: '',
    });
    setMovementModalOpen(true);
  };

  const onSaveProduct = (values: ProductFormValues) => {
    const parsed = productSchema.parse(values);
    if (editing) updateProduct(editing.id, parsed);
    else addProduct(parsed);
    setProductModalOpen(false);
  };

  const onSaveMovement = (values: MovementFormValues) => {
    const parsed = inventoryMovementSchema.parse(values);
    registerStockMovement(parsed);
    setMovementModalOpen(false);
  };

  const productColumns = React.useMemo<ColumnDef<Product>[]>(
    () => [
      {
        key: 'sku',
        header: t.inventory.sku,
        sortable: true,
        sortValue: (p) => p.sku,
        render: (p) => <span className="font-mono text-xs font-semibold text-slate-800">{p.sku}</span>,
      },
      {
        key: 'nombre',
        header: t.common.description,
        sortable: true,
        sortValue: (p) => p.nombre,
        render: (p) => (
          <div>
            <p className="font-medium text-slate-900">{p.nombre}</p>
            <p className="text-[11px] text-slate-500">
              {p.categoria} · {p.marca}
            </p>
          </div>
        ),
      },
      {
        key: 'supplier',
        header: t.common.supplier,
        render: (p) => (
          <span className="text-xs text-slate-600">
            {suppliers.find((s) => s.id === p.supplierId)?.nombre ?? '—'}
          </span>
        ),
      },
      {
        key: 'stock',
        header: t.inventory.stock,
        align: 'right',
        sortable: true,
        sortValue: (p) => p.stock,
        render: (p) => (
          <div className="text-right tabular-nums">
            <span className="font-mono font-bold text-slate-900">{p.stock}</span>
            <p className="text-[10px] text-slate-400">
              {t.inventory.minStock}: {p.stockMinimo}
            </p>
          </div>
        ),
      },
      {
        key: 'estado',
        header: t.common.status,
        render: (p) =>
          p.stock === 0 ? (
            <StatusText label={t.inventory.outOfStock} tone="red" />
          ) : p.stock <= p.stockMinimo ? (
            <StatusText label={t.inventory.lowStock} tone="amber" />
          ) : (
            <StatusText label={t.inventory.inStock} tone="green" />
          ),
      },
      {
        key: 'precioVenta',
        header: t.inventory.sellPrice,
        align: 'right',
        sortable: true,
        sortValue: (p) => p.precioVenta,
        render: (p) => <span className="font-mono font-semibold tabular-nums text-slate-900">{money(p.precioVenta)}</span>,
      },
      {
        key: 'actions',
        header: '',
        align: 'right',
        render: (p) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => openMovement(p.id)}
              title={t.inventory.registerMovement}
              aria-label={t.inventory.registerMovement}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-blue-700" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => openEditProduct(p)} aria-label={t.common.edit}>
              <Pencil className="h-3.5 w-3.5 text-slate-600" />
            </Button>
            <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(p)} aria-label={t.common.delete}>
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [suppliers, t, money]
  );

  const movementColumns = React.useMemo<ColumnDef<InventoryMovement>[]>(
    () => [
      {
        key: 'fecha',
        header: t.common.date,
        sortable: true,
        sortValue: (m) => m.fecha,
        render: (m) => <span className="tabular-nums text-xs text-slate-600 whitespace-nowrap">{dateTime(m.fecha)}</span>,
      },
      {
        key: 'product',
        header: t.inventory.sku,
        render: (m) => {
          const p = products.find((x) => x.id === m.productId);
          return (
            <div>
              <p className="font-medium text-slate-900">{p?.nombre ?? m.productId}</p>
              <p className="font-mono text-[11px] text-slate-500">{p?.sku ?? ''}</p>
            </div>
          );
        },
      },
      {
        key: 'tipo',
        header: t.inventory.movementType,
        render: (m) => (
          <StatusText
            label={tMovementType(m.tipo)}
            tone={m.tipo === 'entrada' ? 'green' : m.tipo === 'salida' ? 'red' : 'blue'}
          />
        ),
      },
      {
        key: 'cantidad',
        header: t.common.quantity,
        align: 'right',
        render: (m) => (
          <span className="font-mono font-semibold tabular-nums">
            {m.stockAnterior} → {m.stockNuevo}
          </span>
        ),
      },
      {
        key: 'motivo',
        header: t.inventory.reason,
        render: (m) => (
          <span className="text-xs text-slate-700">
            {m.motivo}
            {m.referencia ? ` · ${m.referencia}` : ''}
          </span>
        ),
      },
      {
        key: 'responsable',
        header: t.inventory.responsible,
        render: (m) => <span className="text-xs text-slate-600">{m.responsable}</span>,
      },
    ],
    [products, t, dateTime, tMovementType]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.inventory.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.inventory.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => openMovement()}>
            <ArrowLeftRight className="h-4 w-4" />
            {t.inventory.registerMovement}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportToCsv(
                'inventario.csv',
                [t.inventory.sku, t.common.description, t.common.category, t.inventory.brand, t.inventory.stock, t.inventory.minStock, t.inventory.buyPrice, t.inventory.sellPrice],
                filtered.map((p) => [p.sku, p.nombre, p.categoria, p.marca, p.stock, p.stockMinimo, p.precioCompra.toFixed(2), p.precioVenta.toFixed(2)])
              )
            }
          >
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </Button>
          <Button size="sm" onClick={openCreateProduct}>
            <Plus className="h-4 w-4" />
            {t.inventory.newProduct}
          </Button>
        </div>
      </div>

      {lowStockCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="tabular-nums font-bold">{lowStockCount}</span> {t.inventory.lowStockAlert}
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveTab('catalog');
              setLowOnly((v) => !v);
            }}
            className="font-semibold text-amber-800 hover:underline cursor-pointer"
          >
            {lowOnly ? t.common.clearFilters : t.inventory.lowStockOnly}
          </button>
        </div>
      )}

      <div className="flex border-b border-slate-200 gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={cn(
            'pb-2.5 text-sm font-semibold border-b-2 cursor-pointer transition-colors',
            activeTab === 'catalog' ? 'border-[#1D4ED8] text-[#1D4ED8]' : 'border-transparent text-slate-500 hover:text-slate-900'
          )}
        >
          {t.inventory.tabCatalog} ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={cn(
            'pb-2.5 text-sm font-semibold border-b-2 cursor-pointer transition-colors',
            activeTab === 'movements' ? 'border-[#1D4ED8] text-[#1D4ED8]' : 'border-transparent text-slate-500 hover:text-slate-900'
          )}
        >
          {t.inventory.tabMovements} ({movements.length})
        </button>
      </div>

      {activeTab === 'catalog' ? (
        <Card>
          <div className="flex flex-col lg:flex-row gap-3 p-4 border-b border-slate-200">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.inventory.searchPlaceholder}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-auto min-w-[170px]"
              >
                <option value="all">{t.reports.allCategories}</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
              <Button
                variant={lowOnly ? 'default' : 'outline'}
                size="sm"
                onClick={() => setLowOnly((v) => !v)}
              >
                {t.inventory.lowStockOnly}
              </Button>
            </div>
          </div>
          <DataTable data={filtered} columns={productColumns} pageSize={10} />
        </Card>
      ) : (
        <Card>
          <DataTable data={movements} columns={movementColumns} pageSize={12} />
        </Card>
      )}

      {/* Product Modal */}
      <Dialog
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editing ? editing.nombre : t.inventory.newProduct}
        size="lg"
      >
        <form onSubmit={prodForm.handleSubmit(onSaveProduct)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t.inventory.sku}</Label>
              <Input {...prodForm.register('sku')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.brand}</Label>
              <Input {...prodForm.register('marca')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t.common.description}</Label>
              <Input {...prodForm.register('nombre')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.category}</Label>
              <Input {...prodForm.register('categoria')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.supplier}</Label>
              <Select {...prodForm.register('supplierId')}>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.stock}</Label>
              <Input type="number" min={0} {...prodForm.register('stock')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.minStock}</Label>
              <Input type="number" min={0} {...prodForm.register('stockMinimo')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.buyPrice}</Label>
              <Input type="number" step="0.01" min={0} {...prodForm.register('precioCompra')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.sellPrice}</Label>
              <Input type="number" step="0.01" min={0} {...prodForm.register('precioVenta')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t.inventory.location}</Label>
              <Input {...prodForm.register('ubicacion')} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setProductModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>

      {/* Movement Modal */}
      <Dialog
        open={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        title={t.inventory.registerMovement}
        size="sm"
      >
        <form onSubmit={movForm.handleSubmit(onSaveMovement)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t.orders.partFromCatalog}</Label>
            <Select {...movForm.register('productId')}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.nombre} ({p.stock})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t.inventory.movementType}</Label>
              <Select {...movForm.register('tipo')}>
                <option value="entrada">{tMovementType('entrada')}</option>
                <option value="salida">{tMovementType('salida')}</option>
                <option value="ajuste">{tMovementType('ajuste')}</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.common.quantity}</Label>
              <Input type="number" min={0} {...movForm.register('cantidad')} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t.inventory.reference}</Label>
            <Input {...movForm.register('referencia')} placeholder="ALB-2026 / OT-..." />
          </div>
          <div className="space-y-1.5">
            <Label>{t.inventory.reason}</Label>
            <Textarea rows={2} {...movForm.register('motivo')} />
            {movForm.formState.errors.motivo && (
              <p className="text-[11px] text-red-600">{movForm.formState.errors.motivo.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setMovementModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteProduct(deleteTarget.id)}
        title={t.common.confirmDeleteTitle}
        message={`${t.common.confirmDeleteMsg} (${deleteTarget?.sku ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
