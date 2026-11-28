/**
 * Un partido pendiente, como FILA.
 *
 * Es el componente central de todas las listas de partidos, y sustituye a la tarjeta en rejilla. El
 * motivo es de lectura, no de estética: en rejilla caben tres partidos por fila y la vista tiene que
 * saltar en zigzag para comparar dos; en filas caben el triple por pantalla y la misma cifra queda
 * siempre en la misma columna, que es como se compara. La tarjeta se queda para el partido destacado,
 * donde no hay nada con lo que comparar.
 *
 * Cuatro columnas fijas: hora · enfrentamiento · barra 1X2 · pick. En móvil se pliega en dos líneas,
 * porque cuatro columnas en 320 px no son columnas.
 *
 * Ni una cifra inventada: todo sale de la proyección y del pick que ya calcula el modelo. Lo que no se
 * ha podido calcular no aparece.
 */
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import type { MatchProjection } from '../../types';
import type { ModelPick } from '../../domain/betting/modelPick';
import { pct } from '../Betting/BetUi';
import { TeamLabel } from '../TeamLabel';
import { KickoffTime } from '../Kickoff';
import { RoundLabel } from '../RoundLabel';
import { LeagueLabel } from '../LeagueLabel';
import { ProbSpine } from './ProbSpine';

export function MatchRow({
  p,
  pick,
  conLiga = false,
}: {
  p: MatchProjection;
  pick?: ModelPick;
  /** La competición, cuando la fila NO va dentro de un grupo que ya la diga. */
  conLiga?: boolean;
}) {
  return (
    <Link
      to={`/proyecciones/${encodeURIComponent(p.fixtureId)}`}
      aria-label={`Ver el análisis de ${p.homeTeamName} contra ${p.awayTeamName}`}
      // La última columna va acotada: con `auto`, una etiqueta larga («Under 5.5 tiros a puerta») estira
      // la columna hasta salirse en vez de recortarse, y el `truncate` del chip no llega a aplicarse.
      className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2.5 border-b border-border px-3 py-2.5 transition-colors last:border-b-0 hover:bg-surface-hover sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(7rem,10rem)_minmax(0,13rem)] sm:gap-x-4"
    >
      {/* Hora y jornada. En móvil comparte la primera línea con el enfrentamiento. */}
      <span className="flex flex-col gap-0.5 text-[12px] text-faint tabular-nums">
        <KickoffTime match={p} variant="hora" className="font-display text-[13px] font-semibold text-muted" />
        <RoundLabel match={p} className="truncate text-[10px]" />
      </span>

      <span className="flex min-w-0 flex-col gap-1">
        {conLiga && <LeagueLabel leagueId={p.leagueId} size="sm" className="mb-0.5 text-[11px] text-faint" />}
        {(
          [
            [p.homeTeamId, p.homeTeamName, p.expectedGoalsHome],
            [p.awayTeamId, p.awayTeamName, p.expectedGoalsAway],
          ] as const
        ).map(([id, nombre, goles]) => (
          <span key={id} className="flex items-center gap-2">
            <TeamLabel teamId={id} name={nombre} size={19} className="min-w-0 flex-1 text-[13.5px] font-medium" />
            {/* Goles esperados, no marcador: por eso van sin el verde de los datos observados. */}
            <span className="shrink-0 font-display text-[13.5px] font-bold text-muted tabular-nums" title="Goles esperados">
              {goles.toFixed(2)}
            </span>
          </span>
        ))}
      </span>

      {/* En móvil la barra pasa a la segunda línea, ocupando las dos columnas. */}
      <span className="col-span-2 sm:col-span-1">
        <ProbSpine probs={p.probs1x2} />
      </span>

      {/*
       * El pick. Cuando no lo hay NO se escribe «sin pick»: de 2.269 partidos pendientes solo 665 tienen
       * uno, y repetir un no 1.604 veces es ruido. Que la columna esté vacía ES la respuesta.
       */}
      <span className="col-span-2 flex min-w-0 items-center justify-end sm:col-span-1">
        {pick?.best && (
          <span
            className="flex min-w-0 items-center gap-1.5 rounded-pill bg-ai-soft px-2.5 py-1 text-[11.5px] font-semibold text-ai-text"
            title={pick.summary.join(' ')}
          >
            <Award size={12} className="shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{pick.best.label}</span>
            <span className="shrink-0 tabular-nums opacity-80">{pct(pick.best.estimate.probability, 0)}</span>
          </span>
        )}
      </span>
    </Link>
  );
}
