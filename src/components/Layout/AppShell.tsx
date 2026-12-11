/**
 * El armazón de la aplicación: barra de contexto arriba, riel de modos a la izquierda, superficie de
 * trabajo en el centro.
 *
 * Sustituye a `AppLayout`, que era un riel de CATORCE enlaces planos más una cabecera de cromo. Los
 * problemas de aquello, medidos y no intuidos:
 *   - catorce destinos al mismo nivel: «Tickets» pesaba lo mismo que «Resumen», y nada decía en qué
 *     estabas trabajando;
 *   - el panel se desplegaba al pasar el cursor, que en tactil no existe;
 *   - las migas de pan vivian en la cabecera con `hidden md:block`: en movil, el sitio donde mas falta
 *     hacen, no se veian nunca.
 *
 * Lo que hay ahora son DOS niveles: el modo (que estas haciendo) y, dentro, sus pantallas como pestañas.
 * Lo que la lista resolvia por fuerza bruta lo resuelve la paleta (⌘K), que ademas busca competiciones y
 * equipos, no solo pantallas.
 *
 * Las reglas de negocio no se tocan: los mismos hooks, los mismos filtros, las mismas rutas.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Activity, CalendarClock, Command, RefreshCw, Search, Settings, Wallet } from 'lucide-react';
import { useStore, useVisibleLeagues } from '../../store/useStore';
import { useThemeSync } from '../../store/useTheme';
import { useFiltersInUrl } from '../../store/useFiltersInUrl';
import { Button, IconButton, PageSkeleton } from '../ui';
import { Tooltip } from '../Tooltip';
import { Toaster } from '../Toast';
import { usePickSettlement } from '../Betting/useFixtureData';
import { formatCoins, formatSc } from '../../domain/betting/coins';
import { useActiveProfile, useBetting } from '../../store/useBetting';
import { bankrollOf } from '../../domain/betting/wallet';
import { CommandPalette } from './CommandPalette';
import { CompetitionPicker } from './CompetitionPicker';
import { MODOS, modoDe } from './navegacion';

export function AppShell() {
  const { pathname } = useLocation();
  const [paleta, setPaleta] = useState(false);
  useThemeSync();
  useFiltersInUrl();
  usePickSettlement();

  const bettingReady = useBetting((s) => s.hydrated);
  const profile = useActiveProfile();
  const status = useStore((s) => s.status);
  const statusMessage = useStore((s) => s.statusMessage);
  const lastUpdate = useStore((s) => s.lastUpdate);
  const refreshLeagueWithStats = useStore((s) => s.refreshLeagueWithStats);
  const statsBusyId = useStore((s) => s.statsBusyId);
  const matches = useStore((s) => s.matches.length);
  // Las apartadas no salen en el selector: para eso se apartan. Se recuperan en Competiciones.
  const leagues = useVisibleLeagues();
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);

  // Los datos llegan de la base local sin bloquear la carga: hasta tenerlos no se enseña una app vacía.
  const listo = useSyncExternalStore(
    (aviso) => useStore.persist.onFinishHydration(aviso),
    () => useStore.persist.hasHydrated(),
  );
  const busy = status !== 'idle' || statsBusyId !== null || !listo;

  const modo = modoDe(pathname) ?? MODOS[0];

  /*
   * El alto real de esta cabecera, publicado como `--cabecera`.
   *
   * Lo necesitan las cabeceras de grupo pegajosas de las listas de partidos: sin él se quedaban
   * `top: 0` y se metían DEBAJO de esta barra, que también es pegajosa. Se mide en vez de clavarse
   * porque cambia con el ancho (la tira de pestañas salta de línea) y con la barra de progreso.
   */
  const cabecera = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = cabecera.current;
    if (!el) return;
    const obs = new ResizeObserver(([e]) => document.documentElement.style.setProperty('--cabecera', `${Math.round(e.contentRect.height)}px`));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // ⌘K en Mac, Ctrl+K en el resto. La paleta es la navegacion principal: tiene que abrirse sin el raton.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaleta((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#contenido"
        className="sr-only z-[100] rounded-control bg-accent px-3 py-2 text-[13px] font-medium text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      {/*
        ───────────────────────── BARRA DE CONTEXTO: UNA SOLA FILA ─────────────────────────
        Eran dos filas apiladas, 94 px de alto fijos en cada pantalla y en cada tamaño. Las pestañas del
        modo se han bajado al lienzo, donde pertenecen —son navegación DENTRO de una sección, no cromo de
        la aplicación—, y aquí queda lo que de verdad es global: dónde estás, qué buscas y qué haces.
        56 px. El césped y el halo le dan la profundidad que antes ponía el borde.
      */}
      <header ref={cabecera} className="cesped halo sticky top-0 z-30 border-b border-border bg-surface/88 backdrop-blur">
        <div className="flex min-h-14 items-center gap-2 px-3 lg:px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-control" title="Análisis de Fútbol">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent text-accent-fg shadow-sm">
              <Activity size={17} strokeWidth={2.6} aria-hidden />
            </span>
            <span className="hidden font-display text-[14px] font-bold tracking-tight lg:block">Análisis de Fútbol</span>
          </Link>

          {/*
            * El ámbito, en TODOS los tamaños y con su propio selector: es el control más usado de la
            * aplicación. En móvil ocupa el hueco que deja el nombre de la marca, que ahí no informa de nada.
            */}
          <div className="ml-1 min-w-0 flex-1 sm:max-w-[15rem]">
            <CompetitionPicker
              leagues={leagues}
              value={filters.leagueId}
              onChange={(leagueId) => setFilters({ leagueId, teamId: null })}
            />
          </div>

          {/* `ml-auto` aquí y no en el primer botón: así la derecha no se descoloca cuando alguno se oculta. */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/*
              * La paleta, con su atajo a la vista: si no se ve, nadie la descubre. En móvil no está aquí
              * porque ya tiene su sitio en la barra inferior, al alcance del pulgar.
              */}
            <button
              type="button"
              onClick={() => setPaleta(true)}
              className="toque-alto hidden min-h-8 items-center gap-2 rounded-pill border border-border bg-surface-2 px-3 text-[12.5px] text-muted transition-colors hover:border-border-strong hover:text-text lg:flex"
              aria-label="Buscar o ir a (Control+K)"
            >
              <Search size={14} aria-hidden />
              <span>Equipo, competición o partido…</span>
              <kbd className="ml-6 flex items-center gap-0.5 rounded border border-border px-1 text-[10px] text-faint">
                <Command size={9} aria-hidden /> K
              </kbd>
            </button>

            {bettingReady && (
              <Tooltip content={`Bankroll virtual de ${profile.name}: ${formatSc(bankrollOf(profile), profile.settings.currencyCode)}. Moneda interna, sin valor real.`}>
                <Link
                  to="/bankroll"
                  className="toque-alto hidden min-h-8 items-center gap-1.5 rounded-pill border border-border px-3 text-[12.5px] font-semibold tabular-nums transition-colors hover:border-border-strong hover:bg-surface-2 sm:flex"
                >
                  <Wallet size={13} className="text-faint" aria-hidden />
                  {formatCoins(bankrollOf(profile), profile.settings.coinValue)}
                </Link>
              </Tooltip>
            )}

            <IconButton icon={<Settings size={16} />} label="Configuración" to="/configuracion" />

            {filters.leagueId && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void refreshLeagueWithStats(filters.leagueId!)}
                disabled={busy}
                loading={status === 'syncing'}
                title="Trae los partidos de esta competición desde su fuente oficial, con corners, tiros, tarjetas y posesión de cada uno"
              >
                {status !== 'syncing' && <RefreshCw size={13} aria-hidden />}
                <span className="hidden lg:inline">Actualizar</span>
              </Button>
            )}
          </div>
        </div>

        {busy && (
          <div className="h-0.5 overflow-hidden bg-accent-soft" role="progressbar" aria-label="Cargando datos">
            <div className="h-full w-1/3 animate-[shimmer_1.2s_infinite] bg-accent" />
          </div>
        )}
      </header>

      <div className="flex">
        {/*
          ───────────────────── RIEL DE MODOS: el primer nivel ─────────────────────
          Más estrecho (72 px en vez de 88) porque el icono manda y la palabra acompaña, y con una marca
          vertical en el borde izquierdo del activo: dice en qué modo estás sin depender solo del color,
          que es lo que pide WCAG 1.4.1.
        */}
        <nav
          aria-label="Modos"
          className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-18 shrink-0 flex-col gap-1 border-r border-border bg-surface p-2 lg:flex"
        >
          {MODOS.map((m) => {
            const activo = m.id === modo.id;
            const Icono = m.icon;
            return (
              <Link
                key={m.id}
                to={m.destinos[0].to}
                aria-current={activo ? 'page' : undefined}
                className={`relative flex flex-col items-center gap-1.5 rounded-card px-1 py-3 text-[10.5px] font-semibold transition-colors ${
                  activo
                    ? 'bg-accent-soft text-accent-text before:absolute before:top-1/2 before:-left-2 before:h-7 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-text'
                }`}
              >
                <Icono size={19} className={activo ? 'text-accent' : 'text-faint'} aria-hidden />
                {m.label}
              </Link>
            );
          })}

          <span className="mt-auto flex flex-col items-center gap-0.5 px-1 pb-1 text-center text-[10px] text-faint" aria-live="polite">
            <span className="tabular-nums">{listo ? matches.toLocaleString('es-ES') : '—'}</span>
            <span>partidos</span>
          </span>
        </nav>

        <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 p-3 pb-24 outline-none sm:p-4 lg:p-6 lg:pb-10">
          <div className="mx-auto max-w-[96rem]">
            {/*
              ──────────── PESTAÑAS DEL MODO: el segundo nivel, ya en el lienzo ────────────
              Bajaron de la cabecera. Navegar dentro de «Banca» no es cromo de la aplicación: es parte de
              la pantalla, y aquí se desplazan con ella en vez de robar 38 px fijos a cada vista.
            */}
            <nav aria-label={`Pantallas de ${modo.label}`} className="tira-filtros mb-4 gap-1">
              {modo.destinos.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `toque-alto flex min-h-8 items-center gap-1.5 rounded-pill px-3.5 text-[13px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-accent text-accent-fg shadow-sm'
                        : 'border border-border text-muted hover:border-border-strong hover:text-text'
                    }`
                  }
                >
                  <Icon size={14} aria-hidden />
                  {label}
                </NavLink>
              ))}
              {lastUpdate && !statusMessage && (
                <span className="ml-auto hidden items-center gap-1.5 pl-3 text-[11px] text-faint xl:flex">
                  <CalendarClock size={11} aria-hidden />
                  Datos al {new Date(lastUpdate).toLocaleDateString('es-ES')}
                </span>
              )}
              {statusMessage && (
                <span className="ml-auto hidden max-w-64 truncate pl-3 text-[11px] text-accent-text xl:block" aria-live="polite">
                  {statusMessage}
                </span>
              )}
            </nav>
            {listo ? <Outlet /> : <PageSkeleton />}
          </div>
        </main>
      </div>

      {/*
        ──────────────── En movil, los modos al alcance del pulgar ────────────────
        El activo lleva ahora una pastilla verde detrás del icono, como una aplicación nativa: el color
        solo del texto era casi imperceptible en una barra de cinco destinos.
      */}
      <nav
        aria-label="Modos"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        {MODOS.map((m) => {
          const activo = m.id === modo.id;
          const Icono = m.icon;
          return (
            <Link
              key={m.id}
              to={m.destinos[0].to}
              aria-current={activo ? 'page' : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 pt-1.5 pb-1 text-[10px] font-semibold transition-colors ${
                activo ? 'text-accent-text' : 'text-muted'
              }`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-pill transition-colors ${activo ? 'bg-accent-soft' : ''}`}>
                <Icono size={18} className={activo ? 'text-accent' : ''} aria-hidden />
              </span>
              {m.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setPaleta(true)}
          aria-label="Buscar o ir a"
          className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 pt-1.5 pb-1 text-[10px] font-semibold text-muted"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-pill">
            <Search size={18} aria-hidden />
          </span>
          Buscar
        </button>
      </nav>

      <CommandPalette abierta={paleta} cerrar={() => setPaleta(false)} />
      <Toaster />
    </div>
  );
}
