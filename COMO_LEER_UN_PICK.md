# Cómo leer un pick

Esto no explica cómo funciona el modelo (eso está en `PICKS_METHODOLOGY.md`). Esto es para mirar un
pick concreto y decidir tú si lo juegas o no.

La idea en una frase: **la plataforma te dice si un pick es bueno comparado con la liga; tú decides si
se puede dar comparándolo con la cuota de tu casa.** Ese último paso no lo puede hacer ella, porque no
recibe cuotas.

---

## 1. Lo que ya está garantizado cuando ves un pick

Si un mercado aparece como pick, ya pasó seis filtros. No hace falta que los vuelvas a comprobar:

1. Tiene probabilidad, calidad de datos no baja y confianza ≥ 7,5/10.
2. Su probabilidad cae entre el 80 % y el 85 %.
3. No dio skill negativo en el último backtest.
4. Su liga tiene suficientes partidos con el dato para medir la frecuencia.
5. Supera esa frecuencia por al menos el edge mínimo de tu perfil.
6. Su riesgo a la cuota justa no es alto.

Y de entrada solo compiten 84 selecciones, todas con desvío medido de −0,99 pp o mejor. Corners, goles
por equipo, los totales de tiros y «ambos marcan» están fuera porque perdían.

---

## 2. Los cuatro números, en este orden

| Número | Qué te dice | Qué esperar |
|---|---|---|
| **Probabilidad del modelo** | Cuántas veces de 100 debería darse | Siempre 80–85 % (es el filtro 2) |
| **Frecuencia en la liga** | Cuántas veces se da de normal en esa competición, y **sobre cuántos partidos** | La n importa: 745 partidos es sólido, 60 no |
| **Ventaja (lift)** | Probabilidad − frecuencia. Cuánto mejor es ESTE partido que uno cualquiera | 3–8 pp es la zona sana |
| **Confianza** | Cuánta muestra tienen los dos equipos en su condición | 8/10 ≈ 15 partidos de cada uno |

La ventaja es el número que elige el pick (ajustada por confianza). Pero **más ventaja no es mejor a
partir de cierto punto**: ver el punto 4.

---

## 3. El paso que te toca a ti: la cuota

Cada pick trae dos cuotas:

- **Cuota justa** = 1 / probabilidad. Lo que pagaría una casa sin margen.
- **Cuota mínima útil** = la cuota justa más tu edge mínimo. **Este es el número que decide.**

> Si tu casa paga **menos** que la cuota mínima útil, el pick no se puede dar. Da igual lo bonito que
> sea el resto: estás pagando por una probabilidad que no tienes.

Es literalmente la respuesta a «¿este pick se puede dar?». La plataforma te lo dice tal cual en la
última línea del resumen: *«Cuota justa 1.21: tiene valor si te pagan 1.24 o más»*.

Con cuotas de 1,20–1,25 el margen es finísimo: una casa que te quite 3 céntimos te borra el edge
entero. Si tu casa no llega, no hay pick, y no pasa nada — hay otro partido mañana.

---

## 4. Las cuatro señales de alarma

### a) Ventaja de 10 pp o más → desconfía

Suena al revés de lo intuitivo, pero es lo más importante de esta guía. Una ventaja enorme casi
siempre significa que el modelo se equivocó, no que encontraste oro. La plataforma te lo avisa con
esta nota exacta:

> *Edge de 10 pp o más: con más frecuencia es un error del modelo que valor real.*

Cuando veas esa nota, trata el pick como sospechoso aunque sea el mejor de la lista.

### b) El componente `modelo` en 60 o más

El riesgo se desglosa en cinco componentes. `modelo` es el que mide «cuánto me estoy fiando de algo
frágil»: sube con la ventaja y con la familia del mercado.

| Ventaja | Suma al componente `modelo` |
|---|---|
| menos de 3 pp | 15 |
| 3 a 6 pp | 30 |
| 6 a 10 pp | 50 |
| 10 pp o más | **75** |

Y encima se suma el castigo de la familia: 0 goles, 5 mitad/resultado/doble, 15 tiros/sot/corners,
**25 tarjetas y conteo por equipo**. Más 25 si el mercado dio skill negativo.

Así que un conteo por equipo con 12 pp de ventaja llega a 100 de 100 en `modelo`. El riesgo total
puede seguir saliendo «bajo» porque `modelo` solo es una parte de la media ponderada — por eso vale
la pena mirar el componente y no solo la etiqueta.

### c) Calidad de datos distinta de «alta»

Con calidad baja el riesgo no baja de medio por diseño. Si ves «media», mira cuántos partidos tienen
el dato: puede ser una liga que publica los tiros a medias.

### d) La `n` de la liga es pequeña

«78,1 % sobre 745 partidos» es una frecuencia creíble. «78 % sobre 40 partidos» no mide nada: con esa
muestra el intervalo de confianza se come la ventaja entera.

---

## 5. El lastre medido de cada familia

Medido el 21/10/2026 con el backtest completo (20.906 partidos), en la zona donde se hacen los picks.
**Desvío = lo que pasó − lo que el modelo decía.** Positivo significa que el modelo se queda corto, o
sea que el pick es mejor de lo que dice:

| Familia | % de los picks | Desvío | Cómo leerlo |
|---|---|---|---|
| Conteo por equipo (tiros, sot, tarjetas) | 71,9 % | **+3,79 pp** | Mejor de lo que dice |
| Doble oportunidad | 13,9 % | **+3,28 pp** | Mejor de lo que dice |
| Tarjetas totales | 6,5 % | −0,99 pp | Prácticamente exacto |
| Goles por parte | 3,7 % | −0,76 pp | Prácticamente exacto |
| Goles (línea 1.5) | 3,0 % | −0,65 pp | Prácticamente exacto |
| 1X2 | 1,0 % | −0,08 pp | Exacto |

Los dos mejores mercados sueltos, con su desvío propio:

| Mercado | Desvío |
|---|---|
| Local: Over 12.5 tiros | **+8,04 pp** |
| Local: Over 4.5 tiros a puerta | **+5,44 pp** |
| Visitante: Over 12.5 tiros | +3,22 pp |

**Cuidado con cómo usas esto.** El desvío es un promedio de miles de picks, así que sirve para saber
en qué familias confiar más, no para corregir un pick concreto a mano. Y sobre todo: **no se lo sumes
a un pick que ya trae el aviso de +10 pp** — ese es justo el caso donde el promedio no aplica, porque
es un valor atípico.

---

## 6. Dos picks reales tuyos, comparados

Los dos salieron de tu base el 25/10/2026, los dos son conteo por equipo, los dos con confianza 8,1 y
calidad alta, los dos con riesgo «bajo». Y aun así uno es mucho mejor que el otro.

### Pick A — el que yo jugaría

```
Primera A · Atlético Nacional vs Deportivo Pasto
Deportivo Pasto: Under 14.5 tiros
  probabilidad    82,4 %
  liga            78,1 % sobre 745 partidos
  ventaja         +4,25 pp
  cuota justa     1,21   ·  mínima útil 1,24
  riesgo          bajo (23/100)   modelo: 55
  sin avisos
```

Ventaja en la zona sana, `modelo` en 55, n de 745, ninguna nota. **Decisión: depende solo de si tu
casa paga 1,24 o más.**

### Pick B — el que descartaría

```
Primera A · Boyacá Chicó vs Atlético Nacional
Atlético Nacional: Over 2.5 tiros a puerta
  probabilidad    84,5 %
  liga            67,2 % sobre 745 partidos
  ventaja         +17,29 pp        <-- bandera roja
  cuota justa     1,18   ·  mínima útil 1,21
  riesgo          bajo (31/100)   modelo: 100   <-- bandera roja
  AVISO: «Edge de 10 pp o más: con más frecuencia es un error del modelo que valor real»
```

Parece mejor: más probabilidad, cuatro veces más ventaja, y la plataforma lo eligió por encima de
otros dos que también cumplían. Pero 17 pp sobre la frecuencia de la liga en un mercado de conteo por
equipo es casi seguro un error de estimación, `modelo` está en el máximo y trae el aviso explícito.
Encima paga **menos** que el pick A (1,18 frente a 1,21), o sea que asumes más incertidumbre por menos
dinero. **Decisión: no.**

La lección: la etiqueta «riesgo bajo» no es suficiente. Los dos la tienen.

---

## 7. La rutina de 30 segundos

1. ¿Trae el aviso de 10 pp o más? → **fuera**, sin mirar nada más.
2. ¿El componente `modelo` está en 60 o más? → **fuera**.
3. ¿La `n` de la liga baja de ~200 partidos, o la calidad no es alta? → **fuera**.
4. ¿La ventaja está entre 3 y 8 pp? → sigue.
5. Mira la **cuota mínima útil** y busca en tu casa. ¿Paga eso o más? → **se puede dar**. ¿No? → fuera.
6. Si llegaste aquí, el stake lo decide Kelly con los topes de tu perfil, no tú a ojo.

Y una regla que no sale de ningún número: **no jugar nada hoy es una decisión válida**. Con 84
selecciones y seis filtros, hay días en que no hay pick, y el 57 % de los partidos no da ninguno. Eso
es la plataforma funcionando, no fallando.

---

## 8. Lo que esta guía no puede darte

El desvío de arriba está medido contra una casa **sin margen**. Una casa real cobra un 4-8 %, y suele
cobrar más en nichos como los tiros por equipo que en 1X2. De todo lo que queda, solo los tiros por
equipo (+8,04 y +5,44 pp) aguantan ese margen con holgura; la doble oportunidad (+3,28 pp) queda al
filo.

Por eso el paso 5 de la rutina no es un trámite: es donde se gana o se pierde.
