/**
 * El partido destacado de la portada: el siguiente que se juega, con la lectura completa del modelo.
 *
 * Es lo único que la portada enseña en grande, y existe para que al entrar haya UNA cosa que mirar en vez
 * de cinco medias agregadas. Todo lo que dice sale de la proyección y del pick que el modelo ya calcula:
 * goles esperados de cada lado, reparto 1X2, marcador más probable y, si lo hay, el pick con su
 * probabilidad y su margen. Lo que el modelo no ha podido calcular no se dibuja.
 *
 * Va en violeta y con la etiqueta «Estimado» porque aquí no hay ni un dato observado: el partido no se ha
 * jugado todavía.
 */
import { Link } from 'react-router-dom';
import { Award, ArrowRight } from 'lucide-react';
import type { MatchProjection } from '../../types';
import type { ModelPick } from '../../domain/betting/modelPick';
import { pct } from '../Betting/BetUi';
import { TeamLabel } from '../TeamLabel';
import { KickoffTime } from '../Kickoff';
import { RoundLabel } from '../RoundLabel';
import { LeagueLabel } from '../LeagueLabel';
import { Procedencia } from '../ui';
import { ProbSpine } from './ProbSpine';

/** Un equipo del destacado: escudo grande, nombre y sus goles esperados. */
function Lado({ teamId, name, goles, lado }: { teamId: string; name: string; goles: number; lado: 'izquierda' | 'derecha' }) {
  return (
    <span className={`flex min-w-0 flex-col items-center gap-2 ${lado === 'izquierda' ? 'sm:items-end' : 'sm:items-start'}`}>
      <TeamLabel teamId={teamId} name={name} size={48} className="flex-col gap-2 text-center text-[15px] font-semibold sm:text-[17px]" />
      {/* Violeta: son los goles que ESTIMA el modelo, no los que ha marcado nadie. */}
      <span className="font-display text-[12.5px] font-semibold text-ai-text tabular-nums" title="Goles esperados por el modelo">
        λ {goles.toFixed(2)}
      </span>
    </span>
  );
}

export function MatchHeroCard({ p, pick }: { p: MatchProjection; pick?: ModelPick }) {
  return (
    <Link
      to={`/proyecciones/${encodeURIComponent(p.fixtureId)}`}
      aria-label={`Ver el análisis de ${p.homeTeamName} contra ${p.awayTeamName}`}
      className="card-interactive cesped halo block overflow-hidden rounded-card border border-border bg-surface shadow-card"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 text-[12px] text-muted">
        <Procedencia de="modelo" />
        <LeagueLabel leagueId={p.leagueId} size="sm" />
        <RoundLabel match={p} className="text-faint" />
        <KickoffTime match={p} variant="tarjeta" className="ml-auto text-[12px] text-faint" />
      </div>

      {/*
        El enfrentamiento. El marcador más probable va EN MEDIO de los dos equipos, como en un marcador de
        verdad: el orden del DOM es local · marcador · visitante, no los dos equipos y luego la cifra.
      */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-5 sm:gap-6 sm:py-7">
        <Lado teamId={p.homeTeamId} name={p.homeTeamName} goles={p.expectedGoalsHome} lado="izquierda" />

        <span className="flex shrink-0 flex-col items-center gap-1">
          <span className="t-stat-lg">{p.mostLikelyScoreline}</span>
          <span className="t-label text-faint">Más probable</span>
        </span>

        <Lado teamId={p.awayTeamId} name={p.awayTeamName} goles={p.expectedGoalsAway} lado="derecha" />
      </div>

      <div className="px-4 pb-4">
        <ProbSpine probs={p.probs1x2} alto="h-2" />
      </div>

      {pick?.best ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ai-border bg-ai-soft px-4 py-3" title={pick.summary.join(' ')}>
          <Award size={14} className="shrink-0 text-ai" aria-hidden />
          <span className="font-semibold text-text">{pick.best.label}</span>
          <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{pick.summary[0]}</span>
          <span className="font-display text-[20px] font-bold text-ai-text tabular-nums">{pct(pick.best.estimate.probability, 0)}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-t border-border px-4 py-2.5 text-[12px] text-faint">
          El modelo no encuentra pick en este partido
          <ArrowRight size={13} className="ml-auto" aria-hidden />
        </div>
      )}
    </Link>
  );
}
