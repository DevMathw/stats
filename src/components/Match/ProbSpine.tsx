/**
 * La barra 1X2: el elemento que hace reconocible esta aplicación.
 *
 * Aparece en la ficha destacada de la portada, en cada fila de partido, en el detalle del encuentro y en
 * el móvil. Siempre el mismo trazo, siempre en el mismo orden —local, empate, visitante— y siempre con
 * los mismos tres colores, para que se lea sin leyenda en cuanto se ha visto dos veces.
 *
 * Los tres colores son CATEGÓRICOS, no de procedencia: los tres tramos salen del mismo cálculo del
 * modelo. Quien dice que es una estimación es la etiqueta del bloque que la contiene, no el relleno.
 * La regla completa está en la cabecera de `index.css`.
 */
import type { Probabilities1X2 } from '../../types';
import { ProbSplit } from '../ui';

/** Local, empate y visitante, en ese orden. Nadie más decide estos colores: por eso no se exporta. */
function tramos1x2(p: Probabilities1X2) {
  return [
    { label: 'Gana el local', value: p.home, color: 'var(--accent)' },
    { label: 'Empate', value: p.draw, color: 'var(--border-strong)' },
    { label: 'Gana el visitante', value: p.away, color: 'var(--ai)' },
  ];
}

const SIGLAS = ['1', 'X', '2'] as const;

export function ProbSpine({
  probs,
  clave = true,
  alto = 'h-[7px]',
}: {
  probs: Probabilities1X2;
  /** La línea de debajo con «1 52 · X 24 · 2 24». En una fila muy estrecha se puede quitar. */
  clave?: boolean;
  alto?: string;
}) {
  const t = tramos1x2(probs);
  return (
    <div className="min-w-0">
      <ProbSplit parts={t} height={alto} />
      {clave && (
        <div className="mt-1 flex justify-between gap-1 text-[11px] text-muted tabular-nums">
          {t.map((x, i) => (
            <span key={x.label} className="flex items-center gap-1" title={x.label}>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: x.color }} aria-hidden />
              {SIGLAS[i]} <b className="font-semibold text-text">{(x.value * 100).toFixed(0)}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
