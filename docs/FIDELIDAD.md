# Fidelidad del simulador frente al R&S FSH4 real

Este simulador sirve para aprender a manejar el R&S FSH4. No reproduce el equipo por dentro: imita lo que se ve en la pantalla con un modelo de señal en JavaScript.

Este documento separa tres cosas:
- lo que sale de documentos de Rohde & Schwarz;
- lo que es una estimación razonable;
- lo que está simplificado.

Fuentes:
- **Manual**: *R&S FSH Operating Manual 1173.6275.12 - 39*. Teclas, menús, tablas de atenuación y comportamiento de las medidas.
- **Hoja de datos**: *R&S FSH4/FSH8/FSH13/FSH20 Specifications, versión 15.01, julio 2013*. Cifras de ruido, distorsión y ruido de fase. Se usan los valores **típicos** cuando la hoja los da, y si no, el valor garantizado o nominal.

El código de esta parte está en `app/js/senal.js`, sección "Imperfecciones del propio analizador". Las pruebas que lo vigilan están en `tests/prueba_fidelidad.js`.

## 1. Cifras de la hoja de datos (reales)

| Magnitud | Valor usado | Condiciones de la hoja |
|---|---|---|
| DANL sin preamplificador | −118 (< 100 kHz), −125 (0.1–1 MHz), −144 (1–10 MHz), **−146** (10 MHz–2 GHz), −143 (2–3.6 GHz) dBm/Hz | típico; 0 dB att, RBW 100 Hz, VBW 10 Hz, detector Sample, normalizado a 1 Hz |
| DANL con preamplificador | −143 (0.1–1 MHz), −161 (1–10 MHz), **−165** (10 MHz–1 GHz), −163 (1–2 GHz), −159 (2–3.6 GHz) dBm/Hz | típico, mismas condiciones |
| TOI sin preamplificador | +11 dBm (< 300 MHz), **+15 dBm** (300 MHz–3.6 GHz) | típico; 2 × −20 dBm, 0 dB att |
| TOI con preamplificador | −15 dBm (< 300 MHz), −12 dBm (≥ 300 MHz) | garantizado (la hoja no da típico); 2 × −40 dBm |
| SHI (2.º armónico) | +40 dBm (< 1.5 GHz), +30 dBm (1.5–3 GHz), +20 dBm (3–4 GHz); 0 dBm con preamplificador | nominal; 0 dB att |
| Ruido de fase SSB | −105 dBc/Hz a 30 kHz, −110 a 100 kHz, −127 a 1 MHz | típico, portadora de 500 MHz |
| Atenuador | 0–40 dB en pasos de 5 dB | también en el manual 5.2.2.5 |
| Preamplificador | 20 dB | manual 5.2.2.6 |
| RBW | 1 Hz – 3 MHz en secuencia 1-3, filtros gaussianos | — |

La tabla de atenuación automática frente al nivel de referencia sale del manual (5.2.2.5). Tiene cuatro columnas: Low Noise y Low Distortion, cada una con y sin preamplificador. Está en `app/js/menus.js` (`tablaAtenuacion`).

Cómo se usan las cifras:
- **DANL**: el atenuador suma su valor al ruido dB a dB.
- **TOI y SHI**: se refieren a la entrada con 0 dB de atenuación. Cada dB de atenuación los sube 1 dB. Por eso, al añadir 10 dB de atenuación, la señal se ve igual y el IM3 propio baja 20 dB. Es la prueba clásica para saber si un producto lo genera el analizador.

## 2. Estimaciones (no están en la hoja de datos)

| Magnitud | Valor | Por qué |
|---|---|---|
| Compresión de 1 dB | +3 dBm en el mezclador (entrada − atenuación); con preamplificador, 27 dB menos (lo mismo que baja el TOI) | Regla habitual: P1dB unos 10–12 dB por debajo del TOI |
| Forma de la compresión | 10·log₁₀(1 + 0.259·10^((P−P1dB)/10)): 1 dB justo en P1dB y unos 0.1 dB 10 dB por debajo | Curva suave, como la de un mezclador real |
| Ruido de fase a 1 kHz, 10 kHz y 10 MHz | −88, −100 y −135 dBc/Hz | Extrapolación de los tres puntos de la hoja |
| Ruido de fase frente a la frecuencia | Igual en toda la banda | La hoja solo lo da a 500 MHz |
| IF OVLD | Aparece si una señal en pantalla (o a menos de 5 MHz) supera el nivel de referencia en más de **12 dB** | El manual explica que el A/D se puede saturar con la traza dentro del diagrama, porque el RBW es digital. El margen real no está publicado. |
| RF OVLD | Aparece si la potencia total de entrada está a menos de 3 dB de P1dB (unos 0.5 dB de compresión) | — |
| H3 propio | 3·P − 2·TOI − 9.5 dB | Relación teórica entre el 3.er armónico y el IM3 de dos tonos |
| Regeneración espectral propia de una señal ancha | 2·(P − TOI) dBc en el canal adyacente, sumada a la del transmisor | Aproximación de primer orden. Con −3.7 dBm de WCDMA y 0 dB de atenuación da unos −37 dBc; con 10 dB, unos −57 dBc |

## 3. Simplificaciones del modelo

**Detector y promediado**
- Cada píxel combina unas 1.5·SWT·RBW/631 muestras de ruido independientes: el barrido pasa SWT/631 en cada píxel, y el ruido de la FI cambia a un ritmo que marca el ancho de banda estadístico del filtro gaussiano, 1.5 veces el RBW. Con VBW < RBW, el filtro de vídeo promedia antes, en muestras de vídeo independientes cada ~1/VBW. Mínimo, 4 muestras por píxel.
- Los detectores se calculan con la estadística exacta de esas muestras, sin generarlas una a una:
  - RMS: potencia media; más estable cuanto más largo es el SWT (manual 5.2.5.2).
  - Max Peak y Min Peak: máximo y mínimo; se separan de RMS al crecer el número de muestras (unos +8 dB y −25 dB con 300).
  - Sample: una sola muestra.
  - Auto Peak: dibuja el máximo y el mínimo de cada píxel unidos en zigzag. Los marcadores leen el máximo.
- No se simulan el detector Quasi Peak (se trata como Max Peak) ni la diferencia entre RMS y Average.
- El SWT automático no depende del detector (manual 5.2.4.1: el más corto posible para el span y el RBW). Con RMS y el SWT en Auto, cada píxel recibe pocas muestras y la traza sigue casi igual de gruesa (unos 9 dB de pico a pico en el ruido); por eso, al elegir RMS con el SWT en Auto, el simulador avisa en pantalla de que hay que subirlo (manual 5.2.5.2). Con un SWT 8 veces mayor, queda por debajo de 4.5 dB.
- La pantalla se refresca una vez por barrido (cada SWT, entre 220 ms y 3 s). El equipo dibuja los barridos largos poco a poco; aquí aparecen enteros al terminar.
- El filtro de vídeo y el modo Average promedian en potencia lineal. El equipo real, en escala logarítmica, promedia en dB y lee el ruido unos 2.5 dB más bajo.
- Para que la cifra de la hoja coincida con lo que se ve, el ruido del simulador está ajustado a la cifra **mostrada** de la hoja.

**Señales**
- Las señales moduladas se modelan como bandas de densidad plana, con escalones de fuga a los canales adyacentes. No hay símbolos ni modulación real.
- La fuga son dos escalones pegados al borde del canal, de un ancho de canal cada uno; el segundo está 15 dB más bajo. El `aclrDbc` de un emisor es el ACLR que mide el analizador: el escalón se ajusta para que el canal adyacente reciba justo esa potencia, a la separación de canales del estándar (WCDMA, 5 MHz para 3.84 MHz; LTE, 10 MHz para 9 MHz; 1.3 veces el ancho si no hay estándar).
- Los bordes de las bandas son abruptos, salvo en GSM y CDMA2000, donde se suavizan con una gaussiana (se puede fijar por emisor con `bordeHz`):
  - GSM (GMSK, BT = 0.3): 20 kHz. El ancho ocupado del 99 % sale de unos 250 kHz, como el real.
  - CDMA2000 (filtro de banda base de IS-95/IS-2000): 30 kHz. Queda a −1 dB a 590 kHz del centro y por debajo de −40 dB a 740 kHz, como pide el filtro. Ancho ocupado del 99 %: unos 1.26 MHz.
  - La forma gaussiana es una aproximación: la caída lejana real de GSM es más lenta (la máscara admite −30 dB a 200 kHz) y la deja la fuga de `aclrDbc`.
- En esos dos estándares los canales están casi pegados (0 y 21 kHz de guarda), así que el faldón de la propia modulación cae en el canal adyacente. El ACLR medido con canales del mismo ancho queda en unos −14 dBc (GSM) y −24 dBc (CDMA2000), aunque el emisor tenga un `aclrDbc` mejor: la fuga solo añade lo que falte hasta ese valor. Por eso, en GSM y CDMA2000 se miden las emisiones con la máscara (SEM) o en anchos pequeños a desplazamientos concretos, no con el ACLR de canal completo.
- Las portadoras WCDMA y LTE del catálogo tienen un ACLR de −50 dBc, lo habitual en una estación base (el límite de 3GPP es −45 dBc).
- Las métricas de DigMod (EVM, códigos) se calculan con fórmulas a partir de la relación señal/ruido e interferencia.

**Distorsión propia del analizador**
- Solo la generan las 6 señales más fuertes que llegan al mezclador con más de −60 dBm.
- Se calculan H2, H3 e IM3 (2f₁−f₂). No hay productos de orden superior ni IM2.
- Las respuestas imagen, las frecuencias intermedias y los espurios residuales de la hoja (< −60 dBc, < −90 dBm) **no se simulan**.

**Ruido de fase**
- Se aplica a las 8 portadoras más fuertes de más de −80 dBm.
- Solo cuenta a más de 1 RBW de la portadora; dentro de ese margen domina la forma del filtro.
- En las señales anchas se usa la convolución del canal con la curva de ruido de fase.

**Incertidumbres de nivel**
- No se simulan la respuesta en frecuencia (< 1 dB) ni la incertidumbre del atenuador (< 0.3 dB): todos los niveles son exactos.

**Avisos de sobrecarga**
- Solo se muestran en el modo Spectrum.
- El texto del equipo real puede ser distinto: el manual solo dice que la zona de "overload information" está en el diagrama.

**Señales a ráfagas (TDMA)**
- Las ráfagas son rectangulares: se encienden y se apagan sin rampa de potencia ni ensanchamiento espectral en los flancos.
- En Spectrum cada punto del barrido ve la señal en su propio instante, así que una ráfaga más corta que el barrido aparece a trozos. Con Max Hold se completa.
- El disparo de vídeo busca el último flanco de subida con el nivel de Video Level. El disparo externo (External Rise/Fall) se sincroniza con la ráfaga más fuerte, como si el generador diera la señal de sincronismo.

**Medidas de Meas Mode añadidas**
- TDMA Power: potencia RMS media entre el disparo y el final de Burst Length. Solo tiene el estándar GSM (ranura de 542.8 µs, barrido de 1 ms).
- AM Modulation Depth: el modelo de AM es un único tono modulador, representado por dos bandas laterales CW. La profundidad se calcula con la media de las dos bandas laterales respecto a la portadora. En Zero Span no se dibuja la envolvente.
- Spurious Emission:
  - Rangos y RBW de la Categoría A de la ITU-R SM.329 (1 kHz, 10 kHz, 100 kHz y 1 MHz), con un límite único de −13 dBm.
  - Se mide hasta 3.6 GHz (el límite del FSH4), no hasta 12.75 GHz.
  - Se excluye la banda de la portadora (Carrier Start–Stop) y 12.5 MHz más a cada lado.
  - Las tablas de límites de cada estándar del equipo real no están reproducidas.

**Funciones de marcador (manual 5.2.6.8)**
- Noise Marker: media en potencia del píxel del marcador y 4 a cada lado, dividida por el ancho de banda de ruido del RBW (1.0645·RBW) y corregida por el detector. Max Peak y Auto Peak se dividen por la media que dan sobre ruido puro con los ajustes actuales, calculada con la misma estadística que el barrido. Min Peak se corrige igual, y RMS, Average y Sample no necesitan corrección. El manual no da las cifras de corrección del equipo real.
- Frequency Count: con un tono a 20 dB o más sobre el ruido da su frecuencia exacta, redondeada a 0.1 Hz (Low) o 0.1 mHz (High). La referencia interna se considera perfecta: no se simula el error del TCXO. Con menos S/N, la lectura se aparta hasta (RBW/2)·10^(−S/N/20). Sin tono (ruido o señal modulada), salta dentro de ±RBW/2.

**Medidor de potencia**
- El modo Power Meter usa el mismo DANL, pero no la distorsión ni la compresión del analizador.

**Otros modos**
- Network Analyzer, DTF, Receiver, Interference Analyzer y Maps tienen sus propios modelos simplificados. Su exactitud frente a la hoja de datos no se ha contrastado.

## 4. Qué se aprende con esto

- **Ruido frente a distorsión**: con poca atenuación aparecen productos propios (IM3, armónicos, regeneración espectral); con mucha, sube el suelo de ruido. El mejor ACLR sale de equilibrar los dos. Con la portadora WCDMA de −3.7 dBm, eso pasa con Ref Level −10 dBm (10 dB de atenuación).
- **Prueba del atenuador**: si al subir la atenuación un producto baja más que la señal, lo genera el analizador. Si baja lo mismo, viene del equipo medido.
- **Preamplificador**: baja el DANL unos 19 dB, pero el TOI cae 27 dB. Úsalo solo con señales débiles.
- **Sobrecarga**: RF OVLD significa que hay que subir la atenuación. IF OVLD significa que hay que subir el nivel de referencia, aunque la traza quepa en pantalla.

## Cadena de recepción: antena Yagi y filtro BPF-1 (generador)

- **Yagi**: ganancia de 0 a 20 dBi (por defecto 11 dBi) en el eje. Los niveles del escenario son los
  que daría una antena isotrópica. Diagrama horizontal (estimado, forma típica de una Yagi):
  - Ancho del haz a −3 dB a partir de la ganancia: θ3 = √(30000/G) (Kraus; unos 49° con 11 dBi).
  - Lóbulo principal parabólico en dB, −12·(Δ/θ3)², como el modelo de 3GPP TR 36.814.
  - Lóbulos laterales a −15 dB con nulos entre ellos, lóbulo trasero a −18 dB (F/B) y suelo de −40 dB.
  - Cada señal llega desde su azimut (`azimutDeg`, 0° por defecto). Los interferentes del catálogo
    tienen direcciones distintas a la de la estación (0°).
  - Los móviles sin azimut llegan de todas partes y reciben la ganancia media del diagrama en 360°.
  - Los armónicos y las bandas laterales AM llegan de la misma dirección que su portadora.
  - Sin plano vertical, polarización ni multitrayecto.
- **BPF-1**: filtro de cavidades sintonizable, Butterworth o Chebyshev (rizado 0.5 dB) de 2 a 8
  polos, con la transformación paso bajo → paso banda Ω = (f² − f0²)/(f·BW). El ancho es el de −3 dB
  y se limita al 0.2–50 % de f0.
  - Pérdida de inserción por disipación: 4.343·Σg·f0/(BW·Qu) con Qu = 3000, más 0.2 dB de conectores.
  - Rechazo máximo de 80 dB (fugas y acoplamientos).
  - Los tonos se atenúan con |H(f)|². En las señales anchas la forma del filtro se aplica punto a punto,
    así que el flanco recorta la portadora. Dentro de un RBW se toma |H| en el centro: es exacto
    mientras el filtro sea más ancho que el RBW.
  - Se aplica antes de las imperfecciones del analizador: quitar una señal fuerte fuera de banda
    también quita su compresión y sus productos de intermodulación en el FSH4.
  - Con «BPF IN» (sin BYPASS), el DTF ve el filtro al final del cable. Fuera de banda refleja casi
    todo y tapa la antena; dentro de banda la antena se ve con la pérdida de ida y vuelta.
  - Opcionalmente es el DUT del analizador de redes (S21 y S11 complejos).

## Transductores (manual 5.4)

- **AMPT > Transducer**: transductor primario (dB o dBµV/m) y secundario (solo dB). Los dos se suman.
- **Unidades**: con un factor de antena (dBµV/m) el eje, el Ref Level, los marcadores y las líneas
  pasan a dBµV/m y no se puede elegir otra unidad (5.4.1). Con un transductor en dB la unidad no cambia.
  No se simulan V/m, dBµA/m ni W/m².
- **Fuera del rango definido** el factor vale 0 (5.4.3).
- **Nivel de referencia**: se desplaza con el valor del transductor total de mayor módulo (5.4.2). El
  Ref Level interno no cambia; la retícula se mueve con el desplazamiento.
- **Interpolación**: lineal en dB frente a log f. El FSH4 usa un «spline modificado»; con tablas de
  muchos puntos la diferencia es despreciable.
- **Dónde se aplica**: en los modos Spectrum (barrido, Zero Span con el factor de la frecuencia
  central y espurias) e Interference Analyzer, también en el espectrograma, no con el generador de seguimiento ni con sensores de potencia. Los
  resultados numéricos de Channel Power, ACLR, etc. siguen en dBm.
- **Datasets**: guardan los transductores activos y los vuelven a activar (5.4.4). PRESET los quita.
- **Transductores de ejemplo** (valores típicos aproximados):
  - `HL223`: antena log-periódica de 200 a 1300 MHz, unos 5.5 dBi.
  - `CABLE-RG213-10M`: compensa la pérdida de 10 m de RG-213.
  - `ATT-20DB`: compensa un atenuador externo de 20 dB.
- **`YAGI-SG8`**: el generador transfiere el factor de antena de su Yagi, AF = 20·log f(MHz) − G − 29.79 dB/m,
  de 30 MHz a 6 GHz. Con él, la intensidad de campo medida no depende de la ganancia de la antena:
  E = P_iso + 77.2 + 20·log f(MHz).

## Demodulación AM / FM (manual 5.2.6.8, «Demodulating Signals»)

- **Menú**: MARKER > Marker Function > AM Demodulation / FM Demodulation, Time... (100 ms a 500 s) y
  Volume... (0 a 100 %). Al encender el demodulador se apagan el Noise Marker y el contador.
- **Qué se demodula**: la señal en la frecuencia del marcador activo, en Zero Span la frecuencia
  central. En el dominio de la frecuencia se oye durante «Time» y después se calla mientras termina
  el barrido (SWT); en Zero Span suena sin parar. El barrido de la pantalla no se detiene.
- **AM**: tensión de vídeo a la salida del RBW referida al Ref Level (una señal en el Ref Level llega
  al fondo de escala; por eso hay que ajustarlo).
  - Una portadora con otras rayas dentro del RBW da un tono de batido de amplitud A_i/V_ref. Así se
    oyen las bandas laterales AM, y solo si el RBW las deja pasar.
  - Las señales a ráfagas rápidas (menos de 0.25 s) dan pulsos: el zumbido de 217 Hz de GSM.
  - El ruido y las señales digitales dan un soplido.
- **FM**: discriminador sobre la señal más fuerte del RBW, con fondo de escala de ±RBW/2 (estimado).
  - Una señal FM da su tono, de amplitud Δf/(RBW/2).
  - El soplido baja con la C/N, como en la limitación de FM: sin portadora sopla a fondo.
  - Las bandas laterales simétricas de una AM se anulan (la AM pura no tiene FM).
  - Una raya más débil a Δf da un tono de batido de desviación (A_i/A_d)·Δf.
- **Modulación FM en el generador** (`fm: { fmHz, desvioHz }`): rayas en fc + n·fm con potencia
  J_n(β)², β = Δf/fm. Se conserva la potencia total y la portadora se anula con β = 2.405. La
  envolvente constante hace que en AM no se oiga.
- **Audio**: síntesis con Web Audio en bloques de 0.2 s con recorte suave. La hoja de datos no da el
  nivel ni el ancho de banda de audio: son estimaciones.
- **Escenario «Walkie-talkie PMR446 en FM»** en Medidas guiadas: rayas de Bessel, demodulación FM y nulo
  de la portadora al poner la desviación en 2.405 kHz.

## Carta de Smith (manual 9.5.1.1)

- **Disponibilidad**: MEAS > Format > Smith Chart, solo en medidas vectoriales de reflexión (S11 o
  S22). En transmisión o en modo escalar no se ofrece. Si se pasa a transmisión con la carta en
  pantalla, el formato vuelve a Magnitude.
- **Marcadores**: los de la tecla MARKER (hasta 6, normales y delta). Se mueven con la rueda, los
  cursores o la frecuencia tecleada, y MKR Peak/Minimum buscan sobre |Γ|. La lista encima de la
  carta da la frecuencia (Δf en los delta) y el valor en el formato elegido.
- **Marker Mode** (MARKER, softkey 6, en lugar de Marker Function):
  - dB Mag + Phase, Lin Mag + Phase (en %), Real + Imag;
  - R + jX y G + jB, con la parte imaginaria convertida en inductancia o capacidad a la
    frecuencia del marcador;
  - (R + jX)/Z0 y (G + jB)/Z0.
  - Por defecto, R + jX.
- **Ref Impedance** (en Marker Mode): de 1 mΩ a 10 kΩ, con la tecla (m) para mΩ. Es el centro de la
  carta: la traza y los marcadores se recalculan como Γ' = (Z − Zref)/(Z + Zref), con Z medida en el
  sistema de 50 Ω del equipo.
- **Zoom** (TRACE, softkey 2, en lugar de Detector):
  - Zoom Factor 2x, 4x u 8x; Move X y Move Y de −50 % a +50 % desde el centro (+50 % es el borde
    derecho o inferior);
  - Zoom Active activa o desactiva el zoom.
  - Mientras se ajusta, un rectángulo rojo marca la zona que se ampliará.
- **Simplificaciones**: no hay doble traza en la carta. Los rótulos de la cuadrícula solo marcan la
  resistencia normalizada.
- **Offset Length Port 1 / Port 2** (MEAS > Calibration, manual 9.2.1.3): la longitud eléctrica de un
  cable o adaptador añadido después de calibrar. ENTER o GHz = m; (m) = mm.
  - El FSH gira la fase medida en +2·ω·L/c en reflexión (ida y vuelta) y en +ω·(L1 + L2)/c en
    transmisión.
  - Solo con medidas vectoriales.

### Escenarios de la carta de Smith (categoría «Carta de Smith»)

- **El DUT es una carga de un puerto** (`dut.tipo = 'carga'`). Desde el puerto:
  red L de adaptación (C en paralelo y L en serie) → línea (cable o adaptador) → carga.
- **Modelos de carga**: patrones (50 Ω, corto, abierto), R + L + C en serie, R ∥ L ∥ C en paralelo y
  antena resonante (RLC serie con R, f0 y Q).
- **La línea** gira Γ con e^(−2γl): Z0, factor de velocidad y pérdida en dB/m a 1 GHz que crece con
  √f. Es un modelo ideal, sin dispersión ni rugosidad.
- **La pestaña DUT del generador** permite cambiar la carga, la línea y la red, y lee Z, |Γ| y la ROE
  a la frecuencia central (o a la objetivo del reto).
- **Escenarios**:
  - patrones de calibración (sin calibrar, con 5.27 mm de offset como el FSH-Z28);
  - 50 Ω + 10 nH, 50 Ω + 2 pF y 100 Ω ∥ 1 pF;
  - antena de 2.14 GHz con latiguillo;
  - cable de 75 Ω y 10 m con una carga de 100 Ω;
  - entrada de TDT de 75 Ω;
  - filtro paso banda en reflexión;
  - reto de la red L para 25 − j20 Ω a 1 GHz (solución: unos 7.16 nH y 3.18 pF);
  - adaptador de 3 cm (vf 0.7) para practicar Offset Length (42.9 mm).
- **Configurar analizador** deja el NA en S11 y Smith Chart, con Z0 de 50 Ω y el puerto calibrado
  para el span (salvo en los patrones, que enseñan el efecto de no calibrar).
- **Calibración**: el simulador no calcula los términos de error a partir de los patrones. Calibrar
  quita los errores sistemáticos del puerto y no el DUT, así que el adaptador puesto después de
  calibrar sigue girando la traza hasta que se introduce su Offset Length.

## Kits de calibración R&S FSH-Z28 / FSH-Z29 (manual 9.2.1.3)

- **Select Calkit** (MEAS > Calibration en el analizador de redes, MEAS > Calibrate en DTF): elige
  el kit cuyas características usa el FSH: R&S FSH-Z28 (1300.7804.03, DC a 8 GHz) o R&S FSH-Z29
  (1300.7504.03, DC a 3.6 GHz). Los dos tienen Open, Short y Load en una sola pieza con conector N.
- **Asistente**: al elegir un método (Full 2-Port, Full 1-Port, normalizaciones o el Open-Short-Load
  del DTF), el FSH pide confirmar el kit y después cada estándar, en orden, con las softkeys
  **Continue** y **Cancel**. Full 2-Port pide Open, Short y Load en el puerto 1 y en el 2 y el
  Through. Simplificación: la normalización de reflexión usa el Short y la de transmisión el Through.
- **Conexión física** (generador, pestaña *Kit Cal*): se elige el kit, el puerto y el extremo
  roscado (Open, Short, Load, Through o el DUT del escenario). Si el estándar no es el que pide el
  asistente, o el kit roscado no es el de Select Calkit, el FSH avisa y no avanza. Con un estándar
  en la entrada RF no llega la señal del generador.
- **Respuesta**: Open y Short con 5.27 mm de longitud eléctrica (el Open, además, con una capacidad
  de borde de 12 fF): giran en sentido horario desde 1∠0° y 1∠180°. La carga tiene más de 40 dB de
  pérdida de retorno. Por encima de su margen el kit deja de estar especificado (la carga se
  desadapta). En el FSH4 (hasta 3.6 GHz) el FSH-Z29 cubre todo el margen, así que el aviso de
  frecuencia del asistente no llega a salir.
- **Hazlo por mí** (Configurar analizador) calibra sin el asistente y vuelve a conectar el DUT.

## Latiguillos (analizador de redes, S21 / S11 / S22)

- **Modelo**: cable de dos puertos entre el puerto 1 y el 2. Se encadenan las matrices ABCD de
  un conector (capacidad parásita en paralelo), la línea (Z0, factor de velocidad y pérdida en
  dB/m a 1 GHz que crece con la raíz de f), el golpe opcional (capacidad en paralelo a una
  distancia) y el otro conector, y se pasan a parámetros S en 50 Ω.
- **Qué se mide**: pérdida de inserción, fase y retardo de grupo (L / (vf·c)) y longitud eléctrica
  en S21; adaptación de cada extremo en S11 y S22. Como el latiguillo es recíproco y casi sin
  pérdidas, |S11| = |S22|, aunque su fase es distinta.
- **Escenarios**: latiguillo de 2 m de 1/2" superflexible sano (referencia), 5 m de RG-58 (mucha
  pérdida) y latiguillo aplastado a 0.7 m. El aplastado incluye también su vista en Distance to
  Fault (modelo de cable SCF12-50J, añadido a la lista), donde el golpe se localiza a 0.7 m.
- **Simplificaciones**: los conectores son iguales y se modelan solo con su capacidad; en S11 el
  rizado del golpe se mezcla con los dos conectores, por eso para localizarlo se usa el DTF.
