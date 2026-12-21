import * as React from 'react';
import { RotateCcw, Globe, Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useWorkshopStore } from '../store/useWorkshopStore';
import { useI18n } from '../i18n/useI18n';
import { configSchema } from '../validations/schemas';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label, Select, Textarea } from '../components/ui/controls';
import { ConfirmDialog } from '../components/ui/feedback';
import { cn } from '../utils/cn';
import { getEffectivePortalConfig } from '../utils/booking';

type ConfigFormValues = z.input<typeof configSchema>;

export function SettingsPage() {
  const config = useWorkshopStore((s) => s.config);
  const updateConfig = useWorkshopStore((s) => s.updateConfig);
  const resetDemoData = useWorkshopStore((s) => s.resetDemoData);
  const { t, lang, setLanguage } = useI18n();

  const [resetOpen, setResetOpen] = React.useState(false);
  const portalCfg = React.useMemo(() => getEffectivePortalConfig(config), [config]);
  const [holidaysText, setHolidaysText] = React.useState(() => portalCfg.festivos.join(', '));

  const form = useForm<ConfigFormValues>({
    resolver: zodResolver(configSchema),
    defaultValues: config,
  });

  React.useEffect(() => {
    form.reset(config);
    setHolidaysText(getEffectivePortalConfig(config).festivos.join(', '));
  }, [config]);

  const onSubmit = (values: ConfigFormValues) => {
    const parsed = configSchema.parse(values);
    updateConfig(parsed);
    toast.success(t.settings.savedMsg);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t.settings.subtitle}</p>
      </div>

      {/* Prominent Language & Preferences Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-blue-700" />
              {t.settings.preferences}
            </CardTitle>
            <CardDescription>{t.settings.languageDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-sm font-medium text-slate-900">{t.settings.languageLabel}</p>
              <p className="text-xs text-slate-500">{t.settings.languageDesc}</p>
            </div>
            <div className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-1 self-start">
              <button
                type="button"
                onClick={() => setLanguage('es')}
                aria-pressed={lang === 'es'}
                className={cn(
                  'rounded px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  lang === 'es' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                ES · {t.app.spanish}
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={lang === 'en'}
                className={cn(
                  'rounded px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  lang === 'en' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                EN · {t.app.english}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>{t.settings.currencyLabel}</Label>
              <Select
                value={config.moneda}
                onChange={(e) => {
                  updateConfig({ moneda: e.target.value as typeof config.moneda });
                  toast.success(t.settings.savedMsg);
                }}
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="MXN">MXN ($)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t.settings.defaultTax}</Label>
              <Input
                type="number"
                min={0}
                max={40}
                value={config.impuestoPorDefecto}
                onChange={(e) => updateConfig({ impuestoPorDefecto: Number(e.target.value) || 0 })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t.settings.defaultRate}</Label>
              <Input
                type="number"
                min={15}
                max={200}
                value={config.tarifaHoraPorDefecto}
                onChange={(e) => updateConfig({ tarifaHoraPorDefecto: Number(e.target.value) || 58 })}
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-md border border-slate-200 px-4 py-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">{t.settings.compactMode}</p>
              <p className="text-xs text-slate-500">{t.settings.compactModeDesc}</p>
            </div>
            <input
              type="checkbox"
              checked={config.densidadCompacta}
              onChange={(e) => updateConfig({ densidadCompacta: e.target.checked })}
              className="h-4 w-4 accent-[#1D4ED8] cursor-pointer"
            />
          </label>
        </CardContent>
      </Card>

      {/* Workshop Profile Form */}
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t.settings.workshopInfo}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t.settings.name}</Label>
                <Input {...form.register('nombre')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.legalName}</Label>
                <Input {...form.register('razonSocial')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.taxId}</Label>
                <Input {...form.register('cif')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.phone}</Label>
                <Input {...form.register('telefono')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.email}</Label>
                <Input type="email" {...form.register('email')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.website}</Label>
                <Input {...form.register('web')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t.settings.address}</Label>
                <Input {...form.register('direccion')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.city}</Label>
                <Input {...form.register('ciudad')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.postalCode}</Label>
                <Input {...form.register('codigoPostal')} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t.settings.hours}</Label>
                <Input {...form.register('horario')} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
              <div className="space-y-1.5">
                <Label>{t.settings.orderPrefix}</Label>
                <Input {...form.register('prefijoOrden')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.quotePrefix}</Label>
                <Input {...form.register('prefijoPresupuesto')} />
              </div>
              <div className="space-y-1.5">
                <Label>{t.settings.invoicePrefix}</Label>
                <Input {...form.register('prefijoFactura')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t.settings.footerNote}</Label>
              <Textarea rows={2} {...form.register('notaPieDocumentos')} />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit">
                <Save className="h-4 w-4" />
                {t.common.saveChanges}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Online Booking & Availability Settings */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t.clientPortal.adminSettingsTitle}</CardTitle>
            <CardDescription>{t.clientPortal.adminSettingsDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminWeekdayOpen}</Label>
              <Input
                type="time"
                value={portalCfg.horaAperturaSemana}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: { ...portalCfg, horaAperturaSemana: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminWeekdayClose}</Label>
              <Input
                type="time"
                value={portalCfg.horaCierreSemana}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: { ...portalCfg, horaCierreSemana: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminSatOpen}</Label>
              <Input
                type="time"
                value={portalCfg.horaAperturaSabado}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: { ...portalCfg, horaAperturaSabado: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminSatClose}</Label>
              <Input
                type="time"
                value={portalCfg.horaCierreSabado}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: { ...portalCfg, horaCierreSabado: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminCapacity}</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={portalCfg.capacidadSimultanea}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: {
                      ...portalCfg,
                      capacidadSimultanea: Math.max(1, Number(e.target.value) || 1),
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminSlotStep}</Label>
              <Select
                value={String(portalCfg.intervaloSlotsMin)}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: { ...portalCfg, intervaloSlotsMin: Number(e.target.value) },
                  })
                }
              >
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t.clientPortal.adminCancelHours}</Label>
              <Input
                type="number"
                min={0}
                max={168}
                value={portalCfg.horasAntelacionCancelacion}
                onChange={(e) =>
                  updateConfig({
                    portalConfig: {
                      ...portalCfg,
                      horasAntelacionCancelacion: Math.max(0, Number(e.target.value) || 0),
                    },
                  })
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t.clientPortal.adminHolidays}</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={holidaysText}
                onChange={(e) => setHolidaysText(e.target.value)}
                placeholder="2026-01-01, 2026-05-01, 2026-12-25"
                className="font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const list = holidaysText
                    .split(',')
                    .map((s) => s.trim())
                    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
                  updateConfig({ portalConfig: { ...portalCfg, festivos: list } });
                  toast.success(t.settings.savedMsg);
                }}
              >
                {t.common.save}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Demo Data Reset */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t.settings.demoInfo}</CardTitle>
            <CardDescription>{t.settings.demoDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" size="sm" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
            {t.settings.restoreData}
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemoData}
        title={t.settings.restoreConfirmTitle}
        message={t.settings.restoreConfirmMsg}
        confirmLabel={t.settings.restoreAction}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
