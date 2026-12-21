import * as React from 'react';
import {
  ArrowRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useWorkshopStore } from '../../store/useWorkshopStore';
import { useI18n } from '../../i18n/useI18n';
import type { ServiceCategory } from '../../models/types';
import { getEffectivePortalConfig } from '../../utils/booking';
import { Button } from '../../components/ui/button';
import { BookingWizardView } from './BookingWizardView';
import { BookingLookupView } from './BookingLookupView';
import { cn } from '../../utils/cn';

const HERO_IMG = '/src/assets/images/client_portal_hero_1797819404441.jpg';
const DIAGNOSTICS_IMG = '/src/assets/images/service_diagnostics_1797819404092.jpg';
const BODY_PAINT_IMG = '/src/assets/images/service_body_paint_1797819404573.jpg';
const TIRES_IMG = '/src/assets/images/service_tires_maintenance_1797819406067.jpg';

type PortalView = 'home' | 'booking' | 'lookup';

const CATEGORIES_ORDER: ServiceCategory[] = [
  'Mecánica general',
  'Electricidad',
  'Electrónica',
  'Chapa',
  'Pintura',
  'Neumáticos',
  'Mantenimiento preventivo',
  'Climatización',
];

function PortalImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = React.useState(false);
  if (failed) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-[#0B1F3A] to-[#1D4ED8]/80 text-white/70',
          className
        )}
        role="img"
        aria-label={alt}
      >
        <Wrench className="h-10 w-10" strokeWidth={1.5} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}

interface ClientPortalPageProps {
  onExitToAdmin: () => void;
}

export function ClientPortalPage({ onExitToAdmin }: ClientPortalPageProps) {
  const services = useWorkshopStore((s) => s.services);
  const config = useWorkshopStore((s) => s.config);
  const { t, lang, setLanguage, money, tCategory } = useI18n();
  const portalConfig = React.useMemo(() => getEffectivePortalConfig(config), [config]);

  const [view, setView] = React.useState<PortalView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [activeCategory, setActiveCategory] = React.useState<ServiceCategory | 'all'>('all');
  const [preselectedServiceIds, setPreselectedServiceIds] = React.useState<string[]>([]);
  const [lookupInit, setLookupInit] = React.useState<{ code?: string; contact?: string }>({});

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (view !== 'home') {
      setView('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const openBooking = (serviceIds: string[] = []) => {
    setMobileMenuOpen(false);
    setPreselectedServiceIds(serviceIds);
    setView('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLookup = (code?: string, contact?: string) => {
    setMobileMenuOpen(false);
    setLookupInit({ code, contact });
    setView('lookup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredServices = React.useMemo(
    () =>
      services.filter((s) => activeCategory === 'all' || s.categoria === activeCategory),
    [services, activeCategory]
  );

  const specialtiesBento = [
    {
      num: '01',
      title: lang === 'en' ? 'Electronics & Diagnostics' : 'Electrónica y diagnóstico',
      desc:
        lang === 'en'
          ? 'OBD-II scanning, ECU updates, ABS/ESP sensors, and DPF regeneration with oscilloscope verification.'
          : 'Escaneo OBD-II avanzado, actualización ECU, sensores ABS/ESP y regeneración DPF con verificación técnica.',
      img: DIAGNOSTICS_IMG,
      category: 'Electrónica' as ServiceCategory,
    },
    {
      num: '02',
      title: lang === 'en' ? 'Bodywork & Spray Booth Paint' : 'Chapa y pintura en cabina',
      desc:
        lang === 'en'
          ? 'Structural dent correction, spectrophotometer color matching, and pressurized oven clear-coat finishing.'
          : 'Corrección estructural, colorimetría espectrofotométrica y acabado bicapa en cabina presurizada.',
      img: BODY_PAINT_IMG,
      category: 'Pintura' as ServiceCategory,
    },
    {
      num: '03',
      title: lang === 'en' ? 'Tires & 3D Alignment' : 'Neumáticos y paralelo 3D',
      desc:
        lang === 'en'
          ? 'Mounting, electronic balancing, TPMS recalibration, and two-axle 3D geometry alignment.'
          : 'Montaje, equilibrado electrónico, recalibración TPMS y alineación geométrica 3D en ambos ejes.',
      img: TIRES_IMG,
      category: 'Neumáticos' as ServiceCategory,
    },
  ];

  const secondarySpecialties: Array<{ num: string; cat: ServiceCategory; text: string }> = [
    {
      num: '04',
      cat: 'Mecánica general',
      text: lang === 'en' ? 'Timing kits, brakes, clutches, suspension, and engine overhauls.' : 'Distribución, frenos, embragues, suspensión y reparaciones de motor.',
    },
    {
      num: '05',
      cat: 'Mantenimiento preventivo',
      text: lang === 'en' ? 'Scheduled oil services, multi-point inspections, and pre-MOT checks.' : 'Revisiones periódicas, cambio de aceite y controles pre-ITV.',
    },
    {
      num: '06',
      cat: 'Electricidad',
      text: lang === 'en' ? 'AGM/EFB batteries, alternators, starter motors, and approved LED lighting.' : 'Baterías AGM/EFB, alternadores, arranque e iluminación homologada.',
    },
    {
      num: '07',
      cat: 'Climatización',
      text: lang === 'en' ? 'R1234yf gas recharge, leak pressure testing, compressors, and sanitization.' : 'Carga R1234yf, estanqueidad, compresores y desinfección del circuito.',
    },
    {
      num: '08',
      cat: 'Chapa',
      text: lang === 'en' ? 'Bumper replacements, fender repairs, and minor structural straightening.' : 'Sustitución de paragolpes, reparación de aletas y bancada leve.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {config.nombre}
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="Navegación del portal"
          >
            <button
              type="button"
              onClick={() => scrollToSection('servicios')}
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.clientPortal.navServices}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('especialidades')}
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.clientPortal.navSpecialties}
            </button>
            <button
              type="button"
              onClick={() => openLookup()}
              className={cn(
                'hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                view === 'lookup' && 'text-[#1D4ED8] font-semibold'
              )}
            >
              {t.clientPortal.navLookup}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contacto')}
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.clientPortal.navContact}
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA (plus mobile menu trigger on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => openBooking()}
              className="hidden sm:inline-flex min-h-[38px] whitespace-nowrap shrink-0"
            >
              {t.clientPortal.bookCta}
            </Button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label={mobileMenuOpen ? t.app.closeMenu : t.app.openMenu}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
            <button
              type="button"
              onClick={() => scrollToSection('servicios')}
              className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 border-b border-slate-100"
            >
              {t.clientPortal.navServices}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('especialidades')}
              className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 border-b border-slate-100"
            >
              {t.clientPortal.navSpecialties}
            </button>
            <button
              type="button"
              onClick={() => openLookup()}
              className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 border-b border-slate-100"
            >
              {t.clientPortal.navLookup}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contacto')}
              className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 border-b border-slate-100"
            >
              {t.clientPortal.navContact}
            </button>
            <div className="pt-2 flex flex-col gap-2">
              <Button onClick={() => openBooking()} className="w-full min-h-[44px]">
                {t.clientPortal.bookCta}
              </Button>
              <button
                type="button"
                onClick={onExitToAdmin}
                className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                {t.clientPortal.adminAccess}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {view === 'booking' && (
          <BookingWizardView
            initialServiceIds={preselectedServiceIds}
            onBackHome={() => setView('home')}
            onGoToLookup={(code, contact) => openLookup(code, contact)}
          />
        )}

        {view === 'lookup' && (
          <BookingLookupView
            initialCode={lookupInit.code}
            initialContact={lookupInit.contact}
            onBackHome={() => setView('home')}
          />
        )}

        {view === 'home' && (
          <>
            {/* HERO */}
            <section className="relative bg-[#0B1F3A] text-white overflow-hidden">
              <div className="absolute inset-0">
                <PortalImage
                  src={HERO_IMG}
                  alt={config.nombre}
                  className="h-full w-full opacity-45"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#071529]/95 via-[#0B1F3A]/80 to-[#0B1F3A]/35"
                  aria-hidden="true"
                />
              </div>

              <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
                <p className="text-xs sm:text-sm font-medium text-blue-200 tracking-wide">
                  {t.clientPortal.heroKicker}
                </p>
                <h1 className="mt-3 font-display text-[clamp(2.1rem,4.5vw,3.5rem)] font-bold leading-[1.08] tracking-tight max-w-2xl text-balance">
                  {t.clientPortal.heroTitle}
                </h1>
                <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-slate-200/95 max-w-xl">
                  {t.clientPortal.heroSubtitle}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Button
                    size="lg"
                    onClick={() => openBooking()}
                    className="min-h-[46px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-6"
                  >
                    {t.clientPortal.bookCta}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <button
                    type="button"
                    onClick={() => openLookup()}
                    className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 cursor-pointer min-h-[44px] px-2"
                  >
                    {t.clientPortal.heroSecondary}
                  </button>
                </div>

                {/* Quiet trust strip */}
                <div className="mt-12 pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-blue-300 shrink-0" aria-hidden="true" />
                    {t.clientPortal.trustWarranty}
                  </span>
                  <span>{t.clientPortal.trustParts}</span>
                  <span>{t.clientPortal.trustTransparent}</span>
                </div>
              </div>
            </section>

            {/* SPECIALTIES (Asymmetric editorial showcase) */}
            <section id="especialidades" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
              <div className="max-w-2xl mb-10">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                  {t.clientPortal.specialtiesTitle}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-600">
                  {t.clientPortal.specialtiesSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {specialtiesBento.map((sp) => (
                  <article
                    key={sp.num}
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                      <PortalImage
                        src={sp.img}
                        alt={sp.title}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <span className="font-mono text-xs font-medium text-slate-400">
                        {sp.num}
                      </span>
                      <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                        {sp.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 flex-1">
                        {sp.desc}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCategory(sp.category);
                          scrollToSection('servicios');
                        }}
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#0B1F3A] self-start cursor-pointer"
                      >
                        {t.clientPortal.navServices}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Remaining specialties as crisp hairline list */}
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 border-t border-slate-200 pt-8">
                {secondarySpecialties.map((item) => (
                  <button
                    key={item.num}
                    type="button"
                    onClick={() => {
                      setActiveCategory(item.cat);
                      scrollToSection('servicios');
                    }}
                    className="text-left group cursor-pointer"
                  >
                    <p className="font-mono text-xs text-slate-400">{item.num}</p>
                    <p className="mt-1 font-display text-sm font-semibold text-slate-900 group-hover:text-[#1D4ED8] transition-colors">
                      {tCategory(item.cat)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.text}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* LIVE SERVICE CATALOG */}
            <section id="servicios" className="bg-white border-y border-slate-200 py-16 sm:py-20">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                  <div className="max-w-2xl">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                      {t.clientPortal.servicesTitle}
                    </h2>
                    <p className="mt-2 text-sm sm:text-base text-slate-600">
                      {t.clientPortal.servicesSubtitle}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => openBooking()}
                    className="self-start md:self-auto min-h-[42px] shrink-0"
                  >
                    {t.clientPortal.bookCta}
                  </Button>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-4 mb-6 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={cn(
                      'px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                      activeCategory === 'all'
                        ? 'bg-[#0B1F3A] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    )}
                  >
                    {t.clientPortal.allCategories}
                  </button>
                  {CATEGORIES_ORDER.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        'px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                        activeCategory === cat
                          ? 'bg-[#0B1F3A] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                      )}
                    >
                      {tCategory(cat)}
                    </button>
                  ))}
                </div>

                {/* Service Rows */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y divide-slate-100 md:divide-y-0">
                  {filteredServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 md:border-b md:border-slate-100"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                          <span>{tCategory(srv.categoria)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {srv.duracionMinutos} {t.common.minutes}
                          </span>
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                          {srv.nombre}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                          {srv.descripcion}
                        </p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="text-sm font-semibold text-[#0B1F3A] tabular-nums whitespace-nowrap">
                          {t.clientPortal.fromPrice} {money(srv.precioBase)}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openBooking([srv.id])}
                          className="min-h-[36px] whitespace-nowrap"
                        >
                          {t.clientPortal.bookThisService}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* HOURS & CONTACT */}
            <section id="contacto" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A]">
                      {t.clientPortal.hoursTitle}
                    </h2>
                    <dl className="mt-6 space-y-3 text-sm border-b border-slate-100 pb-6">
                      <div className="flex items-center justify-between">
                        <dt className="text-slate-600">{t.clientPortal.weekdaysLabel}</dt>
                        <dd className="font-mono font-medium text-slate-900 tabular-nums">
                          {portalConfig.horaAperturaSemana} – {portalConfig.horaCierreSemana}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-slate-600">{t.clientPortal.saturdayLabel}</dt>
                        <dd className="font-mono font-medium text-slate-900 tabular-nums">
                          {portalConfig.diasLaborales.includes(6)
                            ? `${portalConfig.horaAperturaSabado} – ${portalConfig.horaCierreSabado}`
                            : t.clientPortal.closedLabel}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-slate-600">{t.clientPortal.sundayLabel}</dt>
                        <dd className="text-slate-500">{t.clientPortal.closedLabel}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-6 space-y-3 text-sm">
                    <Button onClick={() => openBooking()} className="w-full min-h-[44px]">
                      {t.clientPortal.bookCta}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => openLookup()}
                      className="w-full min-h-[44px]"
                    >
                      {t.clientPortal.navLookup}
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A]">
                      {t.clientPortal.contactTitle}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">{t.clientPortal.locationNote}</p>

                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                      <div className="flex items-start gap-3">
                        <MapPin className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-slate-900">{config.direccion}</p>
                          <p className="text-slate-600">
                            {config.codigoPostal} {config.ciudad}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Phone className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-slate-900 tabular-nums">{config.telefono}</p>
                          <p className="text-slate-600">{t.clientPortal.weekdaysLabel}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 sm:col-span-2">
                        <Mail className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-slate-900">{config.email}</p>
                          <p className="text-slate-500 text-xs mt-1">{t.clientPortal.demoNotice}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean architectural location diagram */}
                  <div className="mt-6 rounded-lg bg-[#F4F6F9] border border-slate-200 px-5 py-4 flex items-center justify-between gap-4 text-xs text-slate-600">
                    <div>
                      <p className="font-semibold text-slate-900">{config.nombre}</p>
                      <p className="mt-0.5">{config.direccion}, {config.ciudad}</p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                      40.3521° N, 3.6948° W
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Corporate Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1">
            <span className="font-display font-semibold text-[#0B1F3A]">{config.nombre}</span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} {t.app.allRights}</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label={t.app.language}>
              <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLanguage('es')}
                aria-pressed={lang === 'es'}
                className={cn(
                  'rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer',
                  lang === 'es' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                )}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={lang === 'en'}
                className={cn(
                  'rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer',
                  lang === 'en' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                )}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={onExitToAdmin}
              className="font-medium text-slate-600 hover:text-[#0B1F3A] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {t.clientPortal.adminAccess}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
