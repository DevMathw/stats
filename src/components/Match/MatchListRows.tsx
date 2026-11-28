/**
 * Las dos filas de la pantalla de Partidos.
 *
 * Eran tarjetas en rejilla; ahora son FILAS, con la misma retícula que `MatchRow` para que Partidos,
 * Proyecciones y Oportunidades se lean como la misma lista y la misma cifra caiga siempre en la misma
 * columna. Siguen siendo dos y no una con condicionales, porque son dos listados distintos: en los
 * **disputados** lo que importa es el marcador y lo que midió la fuente; en los **pendientes**, cuándo
 * se juega y en qué estado está.
 *
 * El marcador va en verde: es un dato OBSERVADO, con fuente. Es la contraparte de los goles esperados de
 * `MatchRow`, que son violeta porque los calcula el modelo. Lo que la fuente no publicó sale como «N/D»,
 * nunca como cero.
 */
import { Link } from 'react-router-dom';
import type { Fixture, Match } from '../../types';
import { TeamLabel } from '../TeamLabel';
import { KickoffTime } from '../Kickoff';
import { RoundLabel } from '../RoundLabel';
import { Badge } from '../ui';
import { fmtInt, fmtPair, fmtPct, NA } from '../../utils/format';
import { awayPossession } from '../../domain/calculations/matchDerived';

/** La retícula que comparten las tres listas de partidos de la aplicación. */
const FILA =
  'grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2.5 transition-colors last:border-b-0';

/** Hora y jornada: la primera columna de todas las filas. */
function Cuando({ match }: { match: Match | Fixture }) {
  return (
    <span className="flex flex-col gap-0.5 text-[12px] text-faint tabular-nums">
      <KickoffTime match={match} variant="hora" className="font-display text-[13px] font-semibold text-muted" />
      <RoundLabel match={match} className="truncate text-[10px]" />
    </span>
  );
}

/** Un dato del partido con su rótulo. `null` en los dos lados se enseña como «N/D». */
function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="t-label truncate text-[10px] text-faint">{label}</div>
      <div className="truncate text-[12.5px] font-medium tabular-nums">{children}</div>
    </div>
  );
}

/** Los dos equipos, uno por línea, con una cifra a la derecha de cada uno. */
function Enfrentamiento({
  homeTeamId,
  homeTeamName,
  awayTeamId,
  awayTeamName,
  derecha,
}: {
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  /** El marcador. Va en verde porque es un dato observado. */
  derecha?: [React.ReactNode, React.ReactNode];
}) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      {(
        [
          [homeTeamId, homeTeamName, derecha?.[0]],
          [awayTeamId, awayTeamName, derecha?.[1]],
        ] as const
      ).map(([id, nombre, valor]) => (
        <span key={id} className="flex items-center gap-2">
          <TeamLabel teamId={id} name={nombre} size={19} className="min-w-0 flex-1 text-[13.5px] font-medium" />
          {valor !== undefined && (
            <span className="shrink-0 font-display text-[15px] font-bold text-accent-text tabular-nums">{valor}</span>
          )}
        </span>
      ))}
    </span>
  );
}

export function PlayedMatchRow({ m }: { m: Match }) {
  return (
    <Link
      to={`/partidos/${encodeURIComponent(m.id)}`}
      aria-label={`Ver la ficha de ${m.homeTeamName} contra ${m.awayTeamName}`}
      className={`${FILA} hover:bg-surface-hover sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(11rem,16rem)] sm:gap-x-4`}
    >
      <Cuando match={m} />
      <Enfrentamiento
        homeTeamId={m.homeTeamId}
        homeTeamName={m.homeTeamName}
        awayTeamId={m.awayTeamId}
        awayTeamName={m.awayTeamName}
        derecha={[fmtInt(m.homeGoals), fmtInt(m.awayGoals)]}
      />

      {/* Las cuatro que la tabla enseña en columnas propias. Las demás están en la ficha del partido. */}
      <span className="col-span-2 grid grid-cols-4 gap-x-2 sm:col-span-1">
        <Dato label="Posesión">
          {m.possessionHome === null ? (
            NA
          ) : (
            <>
              {fmtPct(m.possessionHome, 0)}
              <span className="text-faint">–</span>
              {fmtPct(awayPossession(m), 0)}
            </>
          )}
        </Dato>
        <Dato label="Córners">{fmtPair(m.cornersHome, m.cornersAway)}</Dato>
        <Dato label="Tiros">{fmtPair(m.shotsHome, m.shotsAway)}</Dato>
        <Dato label="Amarillas">{fmtPair(m.yellowCardsHome, m.yellowCardsAway)}</Dato>
      </span>

      {m.awarded && (
        <span className="col-span-2">
          <Badge tone="warning" title="Resultado adjudicado por decisión: no cuenta en ninguna cifra del análisis">
            Adjudicado
          </Badge>
        </span>
      )}
    </Link>
  );
}

export function FixtureRow({ f, conProyeccion }: { f: Fixture; conProyeccion: boolean }) {
  const contenido = (
    <>
      <Cuando match={f} />
      <Enfrentamiento homeTeamId={f.homeTeamId} homeTeamName={f.homeTeamName} awayTeamId={f.awayTeamId} awayTeamName={f.awayTeamName} />
      <span className="col-span-2 flex items-center gap-2 text-[11px] sm:col-span-1 sm:justify-end">
        {f.status !== 'Programado' && <Badge tone="warning">{f.status}</Badge>}
        {!conProyeccion && (
          <span className="text-faint" title="Faltan partidos jugados de alguno de los dos equipos">
            Sin proyección
          </span>
        )}
        <span className="min-w-0 truncate text-faint sm:max-w-32" title="Fuente del calendario">
          {f.source ?? '—'}
        </span>
      </span>
    </>
  );

  const clases = `${FILA} sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:gap-x-4`;
  // Enlaza a su proyección solo si existe; si no, no hay adónde ir y la fila no es un enlace roto.
  return conProyeccion ? (
    <Link
      to={`/proyecciones/${encodeURIComponent(f.id)}`}
      aria-label={`Ver las probabilidades de ${f.homeTeamName} contra ${f.awayTeamName}`}
      className={`${clases} hover:bg-surface-hover`}
    >
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}
