import { cn } from '../../utils/cn';
import { Button } from './button';
import { Dialog } from './dialog';
import { AlertTriangle } from 'lucide-react';

export function StatusText({
  label,
  tone = 'neutral',
  className,
}: {
  label: string;
  tone?: 'neutral' | 'blue' | 'green' | 'amber' | 'red';
  className?: string;
}) {
  const toneClasses = {
    neutral: 'text-slate-700',
    blue: 'text-blue-700',
    green: 'text-emerald-700',
    amber: 'text-amber-700',
    red: 'text-red-700',
  };
  return (
    <span className={cn('text-xs font-semibold whitespace-nowrap', toneClasses[tone], className)}>
      {label}
    </span>
  );
}

export function orderStatusTone(status: string): 'neutral' | 'blue' | 'green' | 'amber' | 'red' {
  switch (status) {
    case 'Terminada':
    case 'Entregada':
    case 'Completada':
    case 'Atendida':
    case 'Pagada':
    case 'Aprobado':
    case 'Disponible':
      return 'green';
    case 'En reparación':
    case 'En diagnóstico':
    case 'Confirmada':
    case 'En servicio':
    case 'Enviado':
    case 'Parcial':
      return 'blue';
    case 'Presupuesto pendiente':
    case 'Pendiente de confirmación':
    case 'Reprogramada':
    case 'En recepción':
    case 'Pendiente':
    case 'En pausa':
    case 'Alta':
      return 'amber';
    case 'Cancelada':
    case 'Urgente':
    case 'Vencida':
    case 'Rechazado':
    case 'Anulada':
    case 'Ausente':
    case 'Expirado':
      return 'red';
    default:
      return 'neutral';
  }
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      <div className="flex gap-3.5">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-md',
            destructive ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm leading-relaxed text-slate-600">{message}</p>
      </div>
      <div className="mt-6 flex items-center justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? 'destructive' : 'default'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>}
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
