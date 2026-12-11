import { lazy, Suspense, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarClock, Database, Flame, Trophy } from 'lucide-react';
import { FilterBar } from '../components/Filters/FilterBar';
import { CountryFlag, LeagueLabel } from '../components/LeagueLabel';
import { DataTable, type Column } from '../components/DataTable';
import { Badge, ButtonLink, Card, Empty, PageHeader, SectionTitle, Skeleton } from '../components/ui';
import { CardGroupHeader, agruparSeguidas } from '../components/CardGroup';
import { fmt, fmtInt, fmtPct } from '../utils/format';
import { applyFilters, calculateKpis, calculateLeagueSummary, roundTrend, type LeagueSummaryRow } from '../domain/statistics/dashboard';
import { describeLeagueRounds } from '../domain/statistics/leagueRounds';
import type { StandingRow, TeamStats } from '../types';
import { useIsLeagueHidden, useStore } from '../store/useStore';
import { TeamLabel } from '../components/TeamLabel';
import { MatchHeroCard } from '../components/Match/MatchHeroCard';
import { MatchRow } from '../components/Match/MatchRow';
import { useModelPicks } from '../components/Betting/useFixtureData';

// El unico grafico del dashboard, y queda bajo la primera pantalla: su libreria no tiene por que entrar en el arranque.
const TrendChart = lazy(() => import('../components/Charts/TrendChart'));

export function DashboardPage() {
  const matches = useStore((s) => s.matches);
  const filters = useStore((s) => s.filters);
  const derived = useStore((s) => s.derived);
  const leagues = useStore((s) => s.leagues);
  const status = useStore((s) => s.status);
  const navigate = useNavigate();
  const ocultas = useIsLeagueHidden();

  const filtered = useMemo(() => applyFilters(matches, filters), [matches, filters]);
  const kpis = useMemo(() => calculateKpis(filtered), [filtered]);
  const leagueSummary = useMemo(() => calculateLeagueSummary(matches), [matches]);
  const trend = useMemo(() => roundTrend(filters.leagueId ? matches.filter((m) => m.leagueId === filters.leagueId) : matches), [matches, filters.leagueId]);

  // Sin competición elegida se muestra la primera con datos: una tabla vacía no enseña nada.
  const focusLeague = filters.leagueId ?? leagueSummary.find((l) => l.matches > 0)?.leagueId ?? leagues[0]?.id ?? null;
  const standings = focusLeague ? (derived.standingsByLeague.get(focusLeague) ?? []) : [];
  const rounds = focusLeague ? derived.roundsByLeague.get(focusLeague) : undefined;

  /**
   * Los próximos partidos, agrupables por competición.
   *
   * Se eligen los más cercanos por fecha y DESPUÉS se reordenan por competición, conservando el orden en
   * que aparece cada una. Si se dejaran ordenados por fecha a secas, las competiciones se entrelazarían y
   * cada bloque sería de un partido: una cabecera por tarjeta, que es peor que no agrupar. Así cada
   * competición queda entera y los bloques siguen saliendo por proximidad.
   */
  const upcoming = useMemo(() => {
    const cercanos = [...derived.projections]
      // Las apartadas no asoman por la portada; el modelo las sigue contando.
      .filter((p) => !ocultas.has(p.leagueId))
      .filter((p) => !filters.leagueId || p.leagueId === filters.leagueId)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 12);
    const orden = new Map<string, number>();
    for (const p of cercanos) if (!orden.has(p.leagueId)) orden.set(p.leagueId, orden.size);
    return cercanos.sort((a, b) => orden.get(a.leagueId)! - orden.get(b.leagueId)! || a.date.localeCompare(b.date));
  }, [derived.projections, filters.leagueId, ocultas]);

  // El primero es el destacado y los demás van en filas. Los picks, solo de los que se enseñan: el
  // cálculo es por partido y pedirlos de los 2.269 pendientes para pintar 12 sería tirar el trabajo.
  const [destacado, ...resto] = upcoming;
  const idsVisibles = useMemo(() => upcoming.map((p) => p.fixtureId), [upcoming]);
  const picks = useModelPicks(idsVisibles);

  const inForm = useMemo(
    () =>
      [...derived.statsByTeamId.values()]
        .filter((s) => (!filters.leagueId || s.leagueId === filters.leagueId) && s.form.last5.played > 0)
        .sort((a, b) => b.form.last5.points - a.form.last5.points || b.form.last5.goalsFor - a.form.last5.goalsFor)
        .slice(0, 8),
    [derived.statsByTeamId, filters.leagueId],
  );

  if (matches.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card>
          <Empty icon={<Database />} title="Todavía no hay partidos cargados" action={<ButtonLink to="/configuracion" variant="primary">Importar el Excel</ButtonLink>}>
            Importa el libro de la temporada desde Configuración para empezar.
          </Empty>
        </Card>
      </>
    );
  }

  const leagueCols: Column<LeagueSummaryRow>[] = [
    { id: 'league', header: 'Competición', cell: (r) => <LeagueLabel leagueId={r.leagueId} link />, sortValue: (r) => r.leagueId },
    { id: 'pj', header: 'PJ', title: 'Partidos jugados cargados', numeric: true, cell: (r) => r.matches, sortValue: (r) => r.matches },
    { id: 'goles', header: 'Goles', title: 'Goles por partido', numeric: true, cell: (r) => fmt(r.avgGoals.value), sortValue: (r) => r.avgGoals.value },
    { id: 'corners', header: 'Corners', title: 'Corners por partido, entre los que tienen el dato', numeric: true, hideOnMobile: true, cell: (r) => fmt(r.avgCorners.value), sortValue: (r) => r.avgCorners.value },
    { id: 'tarjetas', header: 'Amarillas', title: 'Amarillas por partido, entre los que tienen el dato', numeric: true, hideOnMobile: true, cell: (r) => fmt(r.avgCards.value), sortValue: (r) => r.avgCards.value },
  ];

  const standingCols: Column<StandingRow>[] = [
    { id: 'pos', header: '#', title: 'Posición', numeric: true, width: '3rem', cell: (r) => r.position },
    {
      id: 'team',
      header: 'Equipo',
      cell: (r) => (
        <Link className="font-medium hover:text-accent-text" to={`/equipos/${encodeURIComponent(r.teamId)}`} onClick={(e) => e.stopPropagation()}>
          <TeamLabel teamId={r.teamId} name={r.teamName} />
        </Link>
      ),
      sortValue: (r) => r.teamName,
    },
    { id: 'pj', header: 'PJ', title: 'Partidos jugados', numeric: true, cell: (r) => r.played, sortValue: (r) => r.played },
    {
      id: 'dg',
      header: 'DG',
      title: 'Diferencia de goles',
      numeric: true,
      hideOnMobile: true,
      cell: (r) => <span className={r.goalDiff > 0 ? 'text-positive-text' : r.goalDiff < 0 ? 'text-negative-text' : ''}>{r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}</span>,
      sortValue: (r) => r.goalDiff,
    },
    { id: 'pts', header: 'Pts', title: 'Puntos', numeric: true, cell: (r) => <span className="font-semibold">{r.points}</span>, sortValue: (r) => r.points },
  ];

  const formCols: Column<TeamStats>[] = [
    {
      // El panel es estrecho: la competición va como bandera junto al nombre, no en su
      // propia columna, que obligaba a hacer scroll horizontal.
      id: 'team',
      header: 'Equipo',
      cell: (s) => (
        <span className="flex items-center gap-2 font-medium">
          <CountryFlag country={s.country} />
          <TeamLabel teamId={s.teamId} name={s.teamName} />
        </span>
      ),
    },
    {
      id: 'pts',
      header: 'Pts (5)',
      title: 'Puntos en la ventana de las últimas 5 jornadas',
      numeric: true,
      cell: (s) => <Badge tone={s.form.last5.points >= 10 ? 'positive' : 'neutral'}>{s.form.last5.points}</Badge>,
      sortValue: (s) => s.form.last5.points,
    },
    {
      id: 'gf',
      header: 'GF–GC',
      title: 'Goles a favor – en contra en esa ventana',
      numeric: true,
      cell: (s) => `${s.form.last5.goalsFor}–${s.form.last5.goalsAgainst}`,
      sortValue: (s) => s.form.last5.goalsFor - s.form.last5.goalsAgainst,
    },
  ];

  const irEquipo = (teamId: string) => navigate(`/equipos/${encodeURIComponent(teamId)}`);

  return (
    <div className="space-y-5">
      <div>
        <PageHeader
          title="Dashboard"
          description={`Los próximos partidos con la proyección del modelo. Debajo, la clasificación, la forma y las medias de ${fmtInt(kpis.matches)} partidos en ${leagues.length} competiciones.`}
          actions={
            <ButtonLink to="/proyecciones">
              Ver proyecciones <ArrowRight size={14} aria-hidden />
            </ButtonLink>
          }
        />
        <FilterBar />
      </div>

      {/*
        * Las medias, en UNA línea.
        *
        * Eran cinco tarjetas con una cifra de 26 px cada una, y en un teléfono ocupaban media pantalla
        * antes de que apareciera un solo partido. Son contexto —dicen cómo es la competición, no qué pasa
        * hoy—, así que van como tira: se leen de corrido y dejan el sitio a los partidos, que es a lo que
        * se entra. Cada una conserva su explicación y su tamaño de muestra en el `title`.
        */}
      <div className="tira-filtros gap-0 rounded-card border border-border bg-surface px-1 text-[13px]">
        {[
          { label: 'Goles', value: fmt(kpis.avgGoals.value), sample: kpis.avgGoals.sample, tip: 'Goles por partido, entre los que tienen marcador.' },
          { label: 'Córners', value: fmt(kpis.avgCorners.value), sample: kpis.avgCorners.sample, tip: 'Media entre los partidos cuya fuente publicó córners. Los que no, no cuentan como 0.' },
          { label: 'Amarillas', value: fmt(kpis.avgCards.value), sample: kpis.avgCards.sample, tip: 'Media entre los partidos cuya fuente publicó tarjetas. Varias ligas sudamericanas publican 0 cuando no las registran.' },
          { label: 'Ambos marcan', value: fmtPct(kpis.bttsPct.value), sample: kpis.bttsPct.sample, tip: 'Partidos en los que marcaron los dos equipos, sobre los que tienen marcador.' },
          { label: 'Over 2.5', value: fmtPct(kpis.over25Pct.value), sample: kpis.over25Pct.sample, tip: 'Partidos con 3 o más goles, sobre los que tienen marcador.' },
        ].map((k) => (
          <span
            key={k.label}
            title={`${k.tip} ${fmtInt(k.sample)} partidos con el dato.`}
            className="flex items-baseline gap-1.5 border-r border-border px-2.5 py-2 last:border-r-0"
          >
            <span className="text-muted">{k.label}</span>
            <strong className="font-display font-semibold tabular-nums">{k.value}</strong>
          </span>
        ))}
      </div>

      {/*
        * Los partidos, PRIMERO.
        *
        * Antes esta sección iba la tercera, debajo de las medias y de la clasificación, y limitada a seis:
        * había que bajar dos pantallas para ver un partido. FotMob y SofaScore abren por los partidos, y es
        * a lo que se entra aquí también. La clasificación y la tendencia no se pierden: bajan, y siguen
        * enteras en la ficha de cada competición.
        *
        * UNO grande y el resto en filas. El destacado da algo que mirar al entrar; las filas dejan
        * comparar el resto de un vistazo, que en rejilla obligaba a leer en zigzag.
        */}
      {upcoming.length === 0 ? (
        <Card>
          <Empty icon={<CalendarClock />} title="No hay partidos pendientes cargados">
            Añádelos en{' '}
            <Link to="/partidos" className="text-accent-text hover:underline">
              Partidos → Pendientes
            </Link>{' '}
            o pulsa «Actualizar» con una competición elegida.
          </Empty>
        </Card>
      ) : (
        <div className="space-y-5">
          {destacado && <MatchHeroCard p={destacado} pick={picks.get(destacado.fixtureId)} />}

          {resto.length > 0 && (
            <div>
              <SectionTitle
                right={
                  <Link to="/proyecciones" className="rounded text-[12px] font-medium text-accent-text hover:underline">
                    Ver las {derived.projections.length} proyecciones
                  </Link>
                }
              >
                Y después
              </SectionTitle>
              {agruparSeguidas(resto, (p) => ({ id: p.leagueId, label: <LeagueLabel leagueId={p.leagueId} size="sm" /> })).map((g) => (
                <section key={g.id} className="mb-4 last:mb-0">
                  <CardGroupHeader>{g.label}</CardGroupHeader>
                  <div className="overflow-hidden rounded-card border border-border bg-surface">
                    {g.rows.map((p) => (
                      <MatchRow key={p.fixtureId} p={p} pick={picks.get(p.fixtureId)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {/* La clasificación es lo que más se consulta: ocupa dos tercios. */}
        <Card
          className="xl:col-span-2"
          title={
            focusLeague ? (
              <span className="flex items-center gap-2">
                <Trophy size={14} className="text-faint" aria-hidden />
                <LeagueLabel leagueId={focusLeague} />
              </span>
            ) : (
              'Clasificación'
            )
          }
          subtitle={rounds ? describeLeagueRounds(rounds) : undefined}
          right={
            focusLeague && (
              <ButtonLink to={`/ligas/${encodeURIComponent(focusLeague)}`} size="sm" variant="ghost">
                Ver ficha <ArrowRight size={12} aria-hidden />
              </ButtonLink>
            )
          }
        >
          <DataTable
            rows={standings}
            columns={standingCols}
            getRowId={(r) => r.teamId}
            onRowClick={(r) => irEquipo(r.teamId)}
            rowLabel={(r) => `Ver ficha de ${r.teamName}`}
            loading={status === 'importing'}
            maxHeight="26rem"
            empty="Esta competición no tiene partidos cargados."
            /*
             * En el teléfono la clasificación caía a tabla con scroll propio dentro de una ventana de
             * 26 rem: una tabla dentro de otra cosa que se desplaza, que es justo lo que se quitó del
             * resto de la aplicación. Como fila cabe entera y no hace falta desplazar nada.
             */
            card={(r) => (
              <span className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-5 shrink-0 text-right font-display text-[13px] font-semibold text-faint tabular-nums">{r.position}</span>
                <TeamLabel teamId={r.teamId} name={r.teamName} size={22} className="min-w-0 flex-1 text-[13.5px] font-medium" />
                <span className="shrink-0 text-right text-[11px] text-faint tabular-nums">
                  {r.played} PJ
                  <span className={`ml-2 ${r.goalDiff > 0 ? 'text-accent-text' : r.goalDiff < 0 ? 'text-negative-text' : ''}`}>
                    {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                  </span>
                </span>
                <span className="w-7 shrink-0 text-right font-display text-[15px] font-bold tabular-nums">{r.points}</span>
              </span>
            )}
            cardLayout="lista"
          />
        </Card>

        <Card
          title={
            <span className="flex items-center gap-2">
              <Flame size={14} className="text-faint" aria-hidden />
              En forma
            </span>
          }
          subtitle="Puntos en la ventana de las últimas 5 jornadas"
        >
          <DataTable
            rows={inForm}
            columns={formCols}
            getRowId={(s) => s.teamId}
            onRowClick={(s) => irEquipo(s.teamId)}
            rowLabel={(s) => `Ver ficha de ${s.teamName}`}
            loading={status === 'importing'}
            maxHeight="26rem"
            empty="Sin partidos suficientes."
            card={(s) => (
              <span className="flex items-center gap-3 px-3 py-2.5">
                <CountryFlag country={s.country} />
                <TeamLabel teamId={s.teamId} name={s.teamName} size={22} className="min-w-0 flex-1 text-[13.5px] font-medium" />
                <span className="shrink-0 text-[11px] text-faint tabular-nums">
                  {s.form.last5.goalsFor}–{s.form.last5.goalsAgainst}
                </span>
                <Badge tone={s.form.last5.points >= 10 ? 'positive' : 'neutral'}>{s.form.last5.points}</Badge>
              </span>
            )}
            cardLayout="lista"
          />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card title="Resumen por competición" subtitle="Todas las ligas, sin filtrar" className="xl:col-span-2">
          <DataTable
            rows={leagueSummary}
            columns={leagueCols}
            getRowId={(r) => r.leagueId}
            searchable={(r) => r.leagueId}
            searchPlaceholder="Buscar competición…"
            isRowHighlighted={(r) => r.leagueId === focusLeague}
            maxHeight="24rem"
            initialSort={{ id: 'pj', dir: 'desc' }}
            // Era la última tabla de la portada que en el teléfono seguía desplazándose dentro de su caja.
            card={(r) => (
              <span className="flex items-center gap-3 px-3 py-2.5">
                <LeagueLabel leagueId={r.leagueId} size="sm" className="min-w-0 flex-1 text-[13px] font-medium" />
                <span className="shrink-0 text-right text-[11px] text-faint tabular-nums">
                  {fmtInt(r.matches)} PJ · {fmt(r.avgGoals.value)} goles
                </span>
              </span>
            )}
            cardLayout="lista"
          />
        </Card>

        <Card title="Tendencia por jornada" subtitle="Goles y corners por partido" className="xl:col-span-3">
          <Suspense fallback={<Skeleton className="m-3 h-[17rem]" />}>
            <TrendChart data={trend} />
          </Suspense>
        </Card>
      </div>
    </div>
  );
}
