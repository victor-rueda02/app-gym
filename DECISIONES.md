# Decisiones · integración del plan rodilla

Regla general: si la especificación (`docs/plan-rodilla/cambios_para_app_plan_rodilla.md`)
y el Excel nuevo (`docs/plan-rodilla/Plan_8sem_vol_definitivo_con_cardio.xlsx`)
no coinciden, el Excel manda en los valores (series, reps, textos de las celdas)
y la especificación en la lógica (cálculos, reglas, avisos).

## Fase 0 · Reconocimiento

1. **Versión anterior de referencia.** El diff se hace contra
   `Plan_8sem_vol_definitivo_con_cardio.xlsx` del commit `c3ece19`, que es el que
   la app llevaba empotrado. `Plan_8sem_vol_definitivo.xlsx` (sin seguimiento en
   la raíz) es anterior al cardio y solo queda como referencia; no se toca.
2. **El Excel nuevo sustituye al de la raíz.** `Plan_8sem_vol_definitivo_con_cardio.xlsx`
   de la raíz está versionado (lo empotra `tools/embed.py`) y se sobrescribe con
   la versión nueva; la anterior sigue en git. Se mantiene el nombre para que
   la descarga del móvil siga sustituyendo el fichero del usuario. Los `.xlsx`,
   `.gsheet` y `.json` sin seguimiento no se tocan.
3. **Saltos de línea en las celdas.** El Excel escribe varias celdas en dos o
   tres líneas (`'3 x10-15\n@RIR1-2'`, `'2 x10\nnov: x10'`); la especificación las
   escribe en una. Se guarda el texto tal cual, con `\n`, y la app lo muestra con
   `white-space: pre-line`.
4. **Textos que difieren entre .md y .xlsx (gana el .xlsx):**
   - Prensa: «nov: +1 escalón» (el .md dice «novedad: +1 escalón»).
   - Touchdown del lunes: «2 x10-15\n/pierna» y en S8 «2 x10-15\nrepite S7».
   - Carrera: «N1 · 8×(1'/2')» (el .md: «N1 · 8×(1' trote / 2' andar)»).
   - Bici del viernes: «Bici Z2 (sin Z3 en este bloque)».
   - Avisos de «Seguimiento rodilla»: los textos de E82, E83 y H92 del Excel
     (p. ej. «PEOR que en S2: para la progresión y la valoración del fisio pasa a
     ser prioritaria»; el .md resume «PEOR: para la progresión…»). El Excel tiene
     además un estado previo «Se calcula cuando haya datos de S2 y S4».
   - Resultado de la entrada a la carrera: «NO: hoy no corres; repite los
     criterios la semana que viene» (el .md: «NO: repite la semana que viene»).
   - Las 12 reglas del bloque: se muestran los textos de A102–A113 del Excel,
     que son la versión completa de los resúmenes de la sección 9 del .md.
5. **S1 no cambia, pero los nombres y notas son por fila.** El Excel renombra
   filas que ya existían en S1 (p. ej. «Unilateral abduction» → «Abducción de pie
   unilateral (máquina)», «Back squat» → «Sentadilla al cajón o desde pines ·
   pesado y lento n.º 2») y conserva en la columna C las prescripciones de S1.
   La app sigue al Excel: en S1 se ven los nombres nuevos con las mismas
   prescripciones de siempre. Comprobado con `diff_por_ejercicio.txt`: ninguna
   celda de la columna C cambia de valor; las filas nuevas llevan «—» o «-» en S1.
6. **Domingo.** En S1 el sábado y el domingo compartían la sesión «(S/D)» y así
   se queda (lo registrado ese domingo cuelga de esa sesión). Desde S2 el domingo
   es una sesión propia de carrera.
7. **«—» frente a «-».** «—» (raya) = no se hace esa semana: se oculta en Hoy y se
   ve atenuado en Plan. «-» (guion, la fila de S1 que antes era «Movilidad -
   trapecio inferior») se comporta como hasta ahora.

## Fase 1 · Modelo de datos

8. **Formatos de celda nuevos.** `parsePres(text, objetivo)`: «N-M x R» prescribe M
   series (las filas que se precargan); el test de fuerza («2 aprox. + 1 al fallo
   por pierna») son 3 series, y «Opcional: rango completo» también, marcado como
   opcional; el cardio y la carrera son texto libre con una sola entrada en
   minutos (los minutos se precargan solo si la celda empieza por «N min» o «N'»).
9. **Carrera.** Es un ejercicio de cardio (barra azul) llamado como la columna B
   del Excel, «Andar-correr en llano»: último ejercicio del miércoles y único de
   la sesión nueva del domingo (`VOL-D`, desde S2).
10. **Marca D/I.** Los unilaterales de rehab (lunes: abducción, touchdown y prensa;
    jueves: test, búlgara y abducción) se registran por pierna desde S2: cada
    serie lleva un botón D/I y se precargan 2 × series, alternando D e I con la D
    primero («D primero» en las notas del Excel). En S1 nada cambia. La sentadilla
    es bilateral y no lleva marca.
11. **Correctivos.** Objetivos «Hombro (correctivo)» y «Codo (correctivo)», con
    barra ámbar. El recuento (`seriesPorGrupo`) replica la fórmula del Excel, que
    solo suma objetivos idénticos a los 10 grupos: los correctivos y el cardio no
    cuentan. Da 52, 57, 62, 66, 71, 76, 80, 88.
12. **Renombrados → migración v4** (por sesión; julio/agosto no se toca): abducción
    de lunes y jueves, prensa, sentadilla, abducción y T del sábado, y bici del
    viernes. Ver la tabla en `js/store.js`.
13. **Registro de rodilla** en el mismo almacén (`knee` dentro de `gym.log.v1`, con
    su espejo en IndexedDB y en la copia JSON). Los precargados de sesión, regla y
    novedad solo se guardan si el usuario los edita.
14. **Interfaz.** Pestaña nueva «Rodilla»; tarjeta «Hitos y avisos» en Plan y en
    Hoy (S2+); botón «Reglas del bloque» en Plan. En la lista de Hoy, «hecho»
    cuenta 2 × series en los unilaterales.

## Fase 2 · Contenido, reglas, seguimiento y exportación

15. **Cabeceras de sesión.** Nombre y título salen de la fila de cabecera del Excel
    (título = todo lo que va tras el primer «·», con sus dobles espacios). El
    domingo de carrera no tiene cabecera en el Excel: «Domingo · Carrera».
16. **Textos del plan.** `VOL_RULES` = A2 y A64; semanas 9-10 = A66–A69; hitos =
    C99–J99 y su nota K99; reglas del bloque = A102–A113 con su título A101.
17. **Panel de reglas.** Hoja inferior con las 12 reglas numeradas y una leyenda de
    las etiquetas. Las etiquetas se resaltan por su primera palabra (la regla 7,
    «[LÓGICA; …: INCERTIDUMBRE]», se pinta como LÓGICA) sin cambiar el texto.
18. **Seguimiento rodilla.**
    - Una sola prueba de la mañana rellena: la molestia vale esa (como `MAX` en el
      Excel).
    - «Nivel previo ≤60 min» solo se pide con la regla Carrera; si se cambia la
      regla, el dato se conserva pero no cuenta (como en el Excel).
    - La regla «—» cae en la rama de gimnasio de «¿Cumple?» (igual que la fórmula
      P del Excel). Cuenta la regla editada, si se editó.
    - «Escalón D real» se valida como entero 0-4; «Nivel de carrera real», texto
      libre; la carga del test admite decimales con coma o punto.
    - El texto de ayuda A2 habla de «columnas G y H» y «celdas amarillas» del
      Excel: se muestra literal, plegado bajo «Cómo se rellena».
19. **Exportación.**
    - La hoja «Seguimiento rodilla» se rellena en su sitio: solo las celdas de
      entrada, con su estilo; las fórmulas no se tocan. El libro se marca con
      `fullCalcOnLoad` para que Excel y Calc recalculen al abrir. Sin datos de
      rodilla la hoja sale byte a byte igual al original.
    - Los precargados (sesión, regla, novedad) solo se escriben si se editaron.
    - La hoja `Registro` gana la columna «Lado» tras «Serie»; su cabecera usa el
      xf 12, que es el de las cabeceras de la hoja Volumen en el `styles.xml`
      nuevo (el 13 ya no lo es).

## Fase 3 · Verificación

20. **Fórmulas del Excel sin LibreOffice.** No hay LibreOffice en la máquina; el
    contraste de los cálculos de rodilla con el Excel se hace evaluando las
    fórmulas reales del .xlsx exportado con el paquete de Python `formulas`
    (370 celdas, 0 diferencias). No es dependencia del repo: el test lo busca en
    `tools/out/py` o en `RODILLA_PY` y, si no está, omite ese contraste con aviso.
21. **Playwright.** `npm install` dentro de la carpeta de Google Drive dejó el
    paquete corrupto (error de tar); se instaló fuera y se copió a
    `node_modules/` (ignorado en git).

## Pendiente o a revisar por el usuario

22. ~~La ayuda de la pestaña Rodilla hablaba de columnas y celdas del Excel.~~
    Resuelto en la revisión del 26/10 (punto 37).
23. ~~El título del sábado decía «sin pierna» también en S1.~~ Resuelto (punto 36).
24. Falta abrir un exportado con datos reales en Excel/Numbers del iPhone para
    ver el recálculo en vivo (comprobado con `formulas` y openpyxl, no con Excel).

## Revisión del usuario (26/10) · respuestas aplicadas

Los cambios del Excel están en `tools/ajusta_excel_rodilla.py`, que parte siempre
del Excel recibido (`docs/plan-rodilla/`) y escribe el de la raíz.

25. **Excel editado con openpyxl.** Se comprobó que el resto del libro queda igual
    (valores, estilos, celdas combinadas, fórmulas de matriz, formato condicional).
    openpyxl no guarda valores calculados: el libro lleva `fullCalcOnLoad` y se
    recalcula al abrirlo. Por eso `verify_plan.py` replica la fórmula del recuento
    en vez de leer su valor (sigue dando 52 → 88).
26. **Unilaterales por pierna (1).** «/pierna» en la primera línea de abducción,
    touchdown, prensa y búlgara de S2 a S8 (la extensión ya decía «por pierna»);
    S1 no se toca. La app ya precargaba 2 × series alternando D e I.
27. **Test de fuerza (2).** En Hoy es un enlace a Rodilla › Test y no un ejercicio
    con series. La fila sigue en la hoja Volumen, porque marca el orden de la sesión
    (test → sentadilla → búlgara → abducción), y no cuenta en el recuento.
28. **Semáforo (3).** Columna P «Semáforo (auto)». Orden: día sin carga «—» →
    sin «Durante» vacío → sin mañana «sin referencia» → carrera sin K «falta K» →
    Retroceder por la sesión (más de 3/10 o 2/10, o K = No) → sin 24 h «pendiente» →
    Retroceder si la mañana siguiente es peor → sin 48 h «pendiente» → Avanzar si el
    peor 24-48 h ≤ referencia, si no Mantener. Un fallo de la sesión o de las 24 h
    ya da Retroceder aunque falte la de 48 h. Solo «Retroceder» cuenta en «Sesiones
    a retroceder» (antes «que no cumplen»).
29. **Aviso S4 (4).** El Excel usa `TODAY()`: hasta el 15/11 muestra «Pendiente».
    Hacen falta 5 mañanas en S2 y en S4. El umbral de ±0,5 se aplica sobre las
    medias ya redondeadas (las que se ven), con la diferencia también redondeada,
    para evitar el 0,4999… de la coma flotante.
30. **Retroceso (5).** Cómo se atribuye un fallo:
    - Dolor durante (o no volver al nivel previo): a la escalera de esa sesión
      (lunes y jueves → prensa; miércoles y domingo → carrera).
    - Mañana peor: a la última novedad aplicada antes de esa mañana, en los 7 días
      previos, que no se haya retrocedido ya. Así, un segundo fallo va a la novedad
      anterior.
    - Brote: un fallo sin novedad reciente, o dos sesiones evaluadas seguidas en
      Retroceder. Supone −1 en prensa y carrera, más el aviso de 48-72 h.
    - La bici del viernes de S4 cuenta como novedad para atribuir. Si se le atribuye
      un fallo, la app avisa de que se quita, pero no lleva su nivel: la bici sigue
      el calendario.
31. **S2 de referencia (6).** La referencia es la primera mañana medida de S2 (el
    martes, al no haber medido el lunes). Aviso nuevo en la fila 81 del Excel y en
    la app. El paso de S2 a S3 lo decide solo ese aviso (estable → S3 según el plan;
    repite → S3 igual que S2), y los fallos de S2 no se atribuyen.
32. **Sin entrada no hay carrera (7).** Ese domingo «No se corre (como mucho, un
    paseo)», y los criterios vuelven el miércoles siguiente. La app guarda un intento
    por semana; el Excel tiene sitio para uno, así que exporta el último, con la
    fecha de su martes en G89.
33. **Progreso real (8).** Dos escaleras:
    - **Prensa**, de 0 a 6: x12/esc. 0 · x10/esc. 0 · x10/esc. 1 · x10/esc. 2 ·
      x8/esc. 2 · x8/esc. 3 · x8/esc. 4. Rige también la sentadilla y la búlgara del
      jueves y la touchdown del lunes, que va al escalón de la semana anterior.
    - **Carrera**, de 0 a 6 (0 = sin entrar).

    Cada lunes y cada miércoles:
    - **Avanzar (+1)** si las dos sesiones de esa escalera de la semana anterior
      salieron en verde.
    - **Retroceder (−1)** si se le atribuyó un fallo.
    - **Mantener** en cualquier otro caso, también si faltan datos o hay «pendiente».

    Nunca pasa del máximo del calendario. Tampoco hay novedad si esa mañana estás
    peor que la del día anterior, ni desde S5 si el aviso de S4 es PEOR. Hoy y el
    Registro prescriben con el nivel real; la pestaña Plan sigue mostrando el
    calendario (el máximo). En Rodilla › Progresión se ven el máximo, la propuesta y
    el motivo, y se puede apuntar el nivel real, que manda sobre la propuesta. Se
    calcula hasta la semana siguiente a hoy. En el Excel, las columnas «Nivel de
    carrera real» y «Escalón D real» reciben los niveles de las semanas ya empezadas.
34. **Sin referencia (9).** Un día sin medición no se evalúa y no permite avanzar
    (salvo el paso de S2 a S3, que va por el punto 31).
35. **Carrera N4 → N5 (10).** Nuevo nivel N5 = 3×(8'/1') y N6 = 2×(12'/1'). Los
    30' seguidos pasan a N7, después del viaje; S8 repite N6. La regla del 50 % solo
    se ha aplicado donde pediste: N1 → N2 → N3 doblan el tramo (100 %), y N6 → N7
    pasa de 12 a 30 minutos.
36. **Semáforo solo en días con carga de rodilla (10).** Lunes, jueves y días de
    carrera. Martes y viernes pasan a «—», incluidos el paseo del martes de S2 (se
    valida con el criterio 1 de la entrada) y la bici del viernes de S4.
    **El sábado no se evalúa:** desde S2 es «sin pierna», así que se aplica tu
    criterio de «días con carga de rodilla» y no la lista. A confirmar.
37. **Paseo y criterios (10).** Casillas Sí/No: el paseo lleva dos («≤2/10
    durante» y «nivel previo en ≤60 min») y cada criterio del miércoles, una. La
    mañana del miércoles no peor (24 h) se calcula sola.
38. **«2-3 x…» (10)** precarga 2 series; la tercera se añade con «+ Añadir serie».
39. **Sábado de S1 (10).** La app lo vuelve a llamar «Sábado/Domingo» (también en
    la exportación). En el Excel, A55 dice «desde S2, sin pierna».
40. **Ayuda (10).** Hay una ayuda nueva para la app, en `tools/genera_rodilla_data.py`,
    sin referencias al Excel. La ayuda A2 del Excel se actualiza al semáforo pero
    sigue hablando de sus columnas, porque es la del Excel.
41. **Bici y brote: contradicción a confirmar.** Tu punto 5 dice que en las 48-72 h
    se mantiene la bici si ya estaba introducida. K95 decía «lo primero que se
    quita si hay brote». Se ha aplicado tu respuesta y K95 se ha cambiado en ese
    sentido.
42. **«Esa mañana igual o mejor».** Se compara la mañana del día de la novedad con
    la del día anterior.
43. **Esquema del registro.** La versión 4 no llegó a publicarse (`main` sigue en la
    3): `knee.weeks` y `knee.entry` cambian sin migración nueva.

## Segunda ronda de la revisión (26/10) · ajustes del usuario

Sustituyen a los puntos anteriores donde se contradicen (30, 35, 41 y 42).

44. **Sábado (1): confirmado.** Sin pierna y sin semáforo. La pierna se queda en
    lunes y jueves; la abducción, en máquina esos dos días.
45. **Extensión de rodilla con escalera de rango (1): no existe.** No aparece en
    ninguna de las entradas: ni en la especificación, ni en el Excel recibido, ni en
    las versiones anteriores del plan ni de la app. Lo único que hay es el **test de
    fuerza** (extensión unilateral en máquina, rango fijo 90→45°, jueves de S2, S5 y
    S7; rango completo opcional en S8), que no lleva escalera. No se ha inventado:
    queda pendiente de que la definas (ver «Pendiente», punto 52).
46. **Bici en el brote (2).** Vuelve la nota original de K95: «lo primero que se quita
    si hay brote». Durante las 48-72 h, solo isométricos y caminar, sin bici (A110).
47. **Carrera después del viaje (3).** N7 = 18', N8 = 25' y N9 = 30' seguidos
    (12 → 18 → 25 → 30: como mucho +50 % por nivel). De N1 a N3 el tramo se dobla,
    como aceptaste. S8 repite N6.
48. **«Esa mañana igual o mejor» (4).** Se compara con la referencia: la mañana del
    mismo día de la semana anterior, es decir, la referencia de la última sesión de
    esa escalera en el mismo día; en S3, la primera medición de S2. Si la mañana aún
    no está apuntada, la propuesta lo indica («solo si esa mañana estás en X/10 o
    menos»). Así, un empeoramiento lento, un poco cada día, también bloquea la novedad
    (hay prueba: martes y miércoles a 3 con referencia 2).
49. **Atribución (6).**
    - El dolor durante la sesión retrocede la escalera de esa sesión.
    - Una mañana peor se atribuye a la **última novedad aún no validada**: la que
      todavía no tiene en verde sus dos mañanas (24 y 48 h), ni las de una sesión
      posterior de su escalera. Se quita la ventana de 7 días: una novedad validada no
      se culpa.
    - Si no queda ninguna novedad sin validar, o hay dos sesiones seguidas en
      «Retroceder», hay brote.
50. **Bici (7).**
    - Entra el viernes de S4 solo si S2 y S3 no tuvieron sesiones en «Retroceder»
      (K95: «solo si S2 y S3 cumplieron la regla»).
    - Se quita si se le atribuye un fallo o si hay un brote.
    - Vuelve al nivel del calendario el lunes siguiente a una semana entera en verde:
      todas las sesiones hechas con carga de rodilla de esa semana en «Avanzar».
    - Mientras está quitada, Hoy la muestra como «Sin bici (quitada)», con el motivo.
      En Progresión se ve desde cuándo está quitada y por qué.
51. **Excel para iPhone (11).** No queda ninguna fórmula matricial en el libro:
    - La tabla de series por grupo (C73:J82) suma ahora fila a fila las de cada grupo,
      igual que el desglose de espalda. Si se añade un ejercicio a un grupo, hay que
      volver a ejecutar `tools/ajusta_excel_rodilla.py`.
    - La peor mañana de cada semana (E72:E80) usa `MAX` sobre sus 7 filas.
    - `verify_plan.py` comprueba que no hay matrices y que cada celda suma las filas
      de su grupo.
    - La evaluación de las fórmulas da 52 → 88. Falta tu prueba en el iPhone.

## Pendiente o a revisar por el usuario (segunda ronda)

52. **Extensión con escalera de rango.** Para añadirla hace falta:
    - series y repeticiones (¿y RIR?);
    - si la escalera de rango (90→45°, 35°, 25°, 15°, 5°, completo) tiene un máximo
      por semana en el calendario, como la prensa, o sube libre según el semáforo;
    - si va en todas las semanas o solo en algunas;
    - qué pasa los jueves de test, en los que el test ya es una extensión 90→45°.

    La regla de subida ya está decidida: sube si el jueves y sus dos mañanas
    siguientes salen en verde, con el rango nuevo estrenado el jueves (después del
    test en las semanas de test) y validado con las mañanas del viernes y el sábado.

## El Excel como fuente de verdad (27/10)

53. **La app lee el plan del Excel empotrado al arrancar.** Ya no hay plan copiado en
    el código (salvo el de julio, ya pasado). Se ha comprobado que el plan leído es
    idéntico al que estaba escrito a mano (paridad exacta) antes de borrar este último.
    Para cambiar el plan: editar el Excel y `python tools/excel_app.py`. Ver README,
    «Cambiar el plan: solo el Excel».
54. **Columna «App» oculta** (L en Volumen, R en Seguimiento) con etiquetas para lo
    que la hoja no dice sola: id estable de cada ejercicio (renombrar ya no rompe el
    historial), papel en la progresión, a qué sesión va cada fila de cardio y qué filas
    son reglas, notas, hitos y tablas. Está oculta para no estorbar al leer el Excel.
55. **Fórmulas regeneradas.** `excel_app.py` rehace todas las fórmulas de las dos hojas
    a partir de las etiquetas, porque openpyxl no actualiza referencias al insertar
    filas. `insertar_filas`/`quitar_filas` mueven además las celdas combinadas, las
    alturas, las validaciones y el formato condicional. Las fórmulas regeneradas son
    idénticas a las anteriores, salvo tres del final de la tabla de días que miraban
    filas vacías (siguen dando vacío).
56. **Escaleras genéricas.** Además de prensa, carrera y bici, cualquier ejercicio con
    `escalera=<nombre>` es una escalera, con las mismas reglas que la prensa (semáforo,
    novedad frente a la referencia, atribución, validación y topes). Así, la extensión
    con su escalera de rango (punto 52) se podrá añadir solo desde el Excel en cuanto
    la definas. Si un día tiene dos escaleras, el dolor durante la sesión se atribuye a
    la que tuvo novedad ese día; si ninguna la tuvo, a la primera.
57. **Fechas.** Las semanas del plan salen de la primera fecha de la hoja de
    seguimiento y de la semana que es; la semana de referencia es la primera con
    seguimiento (S2), y el cierre de S4, su último día.
58. **Lo que sigue necesitando código:** reglas o cálculos nuevos (otro tipo de aviso,
    otra forma de progresar) y formatos de celda nuevos. Las fórmulas de la hoja de
    seguimiento tampoco las lee la app: el cálculo de la app las replica, y
    `tests/rodilla-logica.test.mjs` comprueba que coinciden. Si se cambia una fórmula
    del Excel, hay que cambiar también la app.

## Abs del martes: colgado + máquina (27/10)

59. **Desde S2, 1 serie de abs colgado y el resto en máquina.** Fila nueva «Abs en
    máquina (crunch)» (`id=abs-maquina-crunch`, objetivo «Abs») justo debajo del
    colgado, en la sesión del martes. S1 no cambia (colgado 3 series, máquina «—»).
    Desde S2 el colgado es «1 @ RIR0» (una sola serie de RIR1/0 es RIR0) y la máquina
    lleva las series que tenía el colgado menos una, con el mismo RIR1/0: 2, 2, 2, 3,
    3, 3, 4. Las series de Abs (5→9) y el total (52→88) quedan igual. El colgado
    conserva su id, así que su historial no se pierde.
60. **Notas.** Ninguna nota ni regla del Excel hablaba del número de series del
    colgado, así que no se ha tocado ninguna. La nota técnica del colgado (K) se deja
    igual; la de la máquina dice que recoge sus series desde S2, para que se entienda
    en el Excel por qué el colgado baja a 1.
61. **Pruebas.** `tests/contenido.test.mjs` («hipertrofia como antes») tiene una
    excepción explícita para el colgado: comprueba que colgado + máquina suman lo de
    antes con el mismo RIR. `tests/contenido-ui.mjs` buscaba filas por número (hitos
    en la 99, reglas del bloque en la 102-113, notas en la 66-69) y fallaba al insertar
    una fila; ahora las busca por su etiqueta de la columna «App», como la app.

## Semana nueva desde S3 (31/10)

62. **Días que cambian según la semana.** Desde S3: L pierna 1 + hombro + espalda · M push ·
    X solo carrera · J pull · V pierna 2 (+ test y bici) · S torso en casa con peso libre ·
    D carrera. La app asignaba cada sesión a un día fijo para las 8 semanas: cambiar solo
    las letras del Excel habría pintado S1-S2 con el plan nuevo y la exportación habría
    perdido lo registrado esos días. Por eso (con el visto bueno del usuario) se ha tocado
    el código: en la columna «App», `S1=X;S2=X` dice el día de esas semanas (en una
    cabecera, toda la sesión; en una fila, solo esa fila) y dos cabeceras con la misma letra
    son un mismo día. `tests/contenido.test.mjs` comprueba que S1 y S2 se ven día a día
    igual que en main del 27/10, salvo lo pedido (el torso de S2 al sábado 31/10 y el
    test 1 a S3).
63. **Lo registrado nunca se pierde.** Pantalla, historial y exportación usan la sesión de
    ese día *con lo registrado*: si un ejercicio apuntado ese día no está en su sesión (p.
    ej. el torso de S2 apuntado el viernes 30/10), sale al final. Así da igual dónde se
    apuntara. Un día sin sesión es descanso (el viernes 30/10, en el plan).
64. **El bloque del sábado conserva su cabecera** («(S) Sábado (cont.)»), en vez de
    borrarla como prefería el documento (lo permitía como alternativa): sin ella, la app no
    podría saber que en S1 esas filas iban el sábado y el torso el viernes.
65. **Sin fórmulas matriciales.** El documento pedía mantener las `ArrayFormula` de la tabla
    de series, pero `excel_app.py` las sustituye por fórmulas normales (Excel para iPhone
    las calcula a 0, punto 55). Recalculado con el paquete `formulas` (no hay LibreOffice):
    los mismos totales por grupo y semana (52 → 88), el mismo desglose de espalda y ningún
    `#REF!`, `#NAME?` ni `#VALUE!`.
66. **Test 1 en S3 (viernes 6/11).** El documento partía de un Excel en el que el test 1 ya
    estaba en S3 (citaba «Test 1 → jue 5/11»), pero en el del repo seguía en S2. Se ha
    aplicado su intención: en S2 la celda del test queda «—», en S3 lleva el test y la
    nota lo explica. Las fechas de la tabla del test pasan a 6/11, 20/11, 4/12 y 11/12, y
    la nota de la sentadilla dice «S3/S5/S7».
67. **Lunes 2/11 en casa.** Las celdas de S3 del lunes llevan el sustituto en una segunda
    línea («2/11: con goma»): `parsePres` acepta ahora líneas de aclaración tras
    «N @ RIR…» (era un formato nuevo y necesitaba código), y en la prensa, cuya etiqueta
    calcula la app, se añade la línea con fecha de la celda. Se ha mantenido «/pierna» en
    la abducción y la prensa, aunque el documento lo omitía: quitarlo habría cambiado el
    registro por pierna. Los escalones pasan a S4, S6, S7 y S8. El 4.º escalón «solo si
    S6-S7 cumplieron» lo aplica la regla de siempre: se sube si la semana anterior salió en
    verde. La app no mira S6 por separado (eso necesitaría código).
68. **Notas.** Además de lo pedido: la regla de gimnasio («lunes y viernes») y el ejemplo de
    «Retroceso y brote». Su ejemplo («jueves bien y viernes peor → se retrocede la
    carrera») ya no vale porque el jueves no hay pierna, y pasa a ser el de la bici de S4. El
    ajuste del 31/10 sustituye la nota de S2 = semana de referencia (A110). La app sigue
    aplicando esa regla (si alguna mañana de S2 sale peor, en S3 no sube nada) aunque la
    hoja ya no la explique.
69. **Escaleras desde la semana nueva.** Los días de cada escalera (prensa: lunes y viernes)
    salen del plan de S3 en adelante. En S2 la pierna 2 iba el jueves (se hizo el viernes
    30/10), pero los fallos de S2 no se atribuyen a ninguna escalera (manda su aviso), así
    que no cambia ninguna decisión. En el seguimiento, el jueves 29/10 queda sin regla y el
    viernes 30/10, con la de gimnasio.
70. **Pierna 2 de S2 el viernes 30/10 en la app.** La cabecera de la pierna 2 lleva solo
    `S1=J`: en S2 va ya el viernes, el día en que se hizo, y el jueves 29/10 queda libre,
    como en la hoja de seguimiento. Lo que se hubiera apuntado el jueves sigue saliendo ese
    día (punto 63).

## Test de fuerza: una carga por pierna (6/11)

71. **Cada pierna con su carga.** Es el protocolo acordado: cada pierna busca 10-12 reps al
    fallo técnico (orientativo: D ~30 kg, I ~40 kg), y la prueba del 30/10 ya se hizo así.
    La tabla pasa a Carga D, Reps D, Carga I, Reps I, e1RM D, e1RM I, Simetría D/I y ¿≥90%?,
    más «Dolor máx. D (0-10)» y «Asiento / rodillo», opcionales, y las notas. Las fórmulas y
    el cálculo de la app usan la carga de cada pierna; se mantiene el redondeo a un decimal
    del e1RM antes de la simetría. Las notas del plan que decían «misma carga» están
    corregidas. En `knee.tests`, `load` pasa a `loadD` y `loadI` (versión 5 del registro: la
    carga que hubiera se copia a las dos piernas).
72. **Prueba del 30/10 aparte.** Fila con la etiqueta `prueba` en la tabla del test, encima
    del Test 1, con sus datos escritos en el Excel: en la app se ve sin campos para editar y
    no cuenta como test. Da 42,0 / 56,3 → 74,6 %. Su rango queda «—»: no consta.
73. **Aviso con más de 15 reps.** La app avisa en cada test, y en la prueba, si una pierna
    pasa de 15 («estimación poco precisa; sube el peso en el siguiente test»). En el Excel
    solo va en la nota de debajo de la tabla: un aviso por fila necesitaría otra columna.

## Semana sin viernes (8/11)

74. **Interruptor por semana, no un cambio del plan.** Plan › semana (desde S3) lleva un
    interruptor «Semana sin viernes». No toca el Excel: la app recoloca esa semana al
    construirla (`js/plan.js`, «Semana sin viernes») y guarda las semanas activadas en el
    registro (`sinViernes: [4, …]`, que solo existe si se activa alguna; no cambia la versión).
75. **Qué se mueve.** La pierna 2 (con su bici) pasa al jueves: 72 h tras la pierna 1 y 72 h
    antes de la carrera del domingo. El pull pasa al miércoles detrás de la carrera (no carga
    la rodilla). El pull-in del lunes (2 series) pasa al miércoles detrás del jalón ancho, en
    el mismo plano frontal: el lunes se queda con 3-4 series de espalda y aguanta las 48 h
    hasta el miércoles. Las series y el reparto por planos de la semana no cambian. El
    viernes queda «Libre». Lo ya registrado en un día sigue saliendo ese día.
76. **Rodilla.** Esa semana el jueves lleva la sesión, la regla de gimnasio y la novedad del
    viernes, y el viernes pasa a «—». La progresión busca la pierna 2 en el jueves (sesiones
    decisivas, dolor durante, validación de novedades) y el test de ese viernes se ve en
    jueves. La exportación escribe esas celdas (D/E/F) en `Seguimiento rodilla`, salvo lo
    editado a mano. La mañana del viernes (48 h de la carrera) llega tras la pierna: un fallo
    ahí se atribuye a la última novedad sin validar, que suele ser la carrera.
77. **Bici de S4.** No se estrena el jueves (24 h tras la carrera habría dos novedades sin
    validar): entra en la primera bici de la semana siguiente (el martes de S5), que lleva
    «nov: 1.ª vez». Para elegir la novedad culpable se ordenan ahora por fecha, no por orden
    de cálculo (con la bici en martes, se calcula después de la carrera del miércoles).

## Progreso y 1RM estimado (10/11)

Rama `progreso-1rm`. Plan y reparto en `docs/progreso/PLAN.md`.

78. **Sin migración.** El registro no cambia de forma: el 1RM, los récords y las agregaciones
    se calculan al vuelo a partir de las series ya guardadas. `Store` sigue en la versión 5 y
    no se escribe nada nuevo.
79. **Fórmula.** Reps efectivas = reps + RIR. Hasta 10: Brzycki (`kg × 36 / (37 − ef)`); de
    más de 10 a 15: Epley (`kg × (1 + ef/30)`); más de 15, o sin kg (o kg 0) o sin reps: «—».
    Se redondea a 0,5 kg y se muestra con «~» y coma decimal («~106,5»). RIR vacío: se
    calcula con RIR 0 y se marca «sin RIR». Un RIR o unas reps que no son número (p. ej.
    «10-12») no calculan. La lógica está en `js/progreso-calc.js` (`ProgresoCalc`), pura y
    con tests en `tests/progreso-calc.test.mjs`. El test de fuerza de Rodilla sigue con su
    Epley propio (es la fórmula de la hoja del Excel): no se toca.
80. **Dónde sale el 1RM en las series.** Solo en los ejercicios con columna RIR (prescripción
    `@ RIRk`), que son los de peso, reps y RIR. Los de prescripción fija (rehab, correctivos)
    no muestran la columna.
81. **Qué entra en las gráficas de 1RM.** Ejercicios con carga (prescripción `@ RIR` o fija
    `N x R`) salvo Cardio, Test y correctivos de hombro y codo; solo series con kg > 0 y reps.
    Así entran también los de rehab con carga (prensa unilateral, búlgara…), que al no tener
    RIR se estiman con RIR 0 y salen marcados «sin RIR»: subestiman el 1RM pero la tendencia
    vale. Los de peso corporal (dominada, abs colgado) solo entran si se apunta kg (lastre),
    y entonces el valor es el del lastre: se avisa en la pantalla.
82. **Calentamiento.** La app no distingue series de calentamiento, así que no hay nada que
    excluir; si algún día se distinguen, se filtran en `ProgresoCalc.seriesConCarga`.
83. **D/I.** Las series con lado se agrupan por lado: dos líneas (D e I) en la misma gráfica.
84. **Volumen semanal.** Semanas de lunes a domingo (como el plan). Cuenta una serie por
    serie registrada de un ejercicio cuyo objetivo es exactamente uno de los 10 grupos de la
    hoja (`PLAN.VOL_GRUPOS`); rehab, test, cardio y correctivos no cuentan, igual que la
    fórmula del Excel. En un ejercicio por pierna, cada serie D o I cuenta media. Tonelaje =
    Σ kg × reps de esas series (sin kg o sin reps, 0). Objetivo = `PLAN.seriesPorGrupo(n)` en
    las semanas del plan de volumen; fuera de él no hay línea de objetivo.
85. **Extras que entran:** récords personales (marcados en la gráfica y lista de los últimos),
    progresión por ejercicio (última sesión frente a la anterior, con flecha; «igual» si la
    diferencia es menor de 0,5 kg), RIR medio por semana frente al prescrito, cumplimiento
    (series hechas / planificadas de hipertrofia por semana) y, como el módulo Rodilla está
    en esta rama, molestia media de la mañana por semana y simetría D/I de los tests (reusando
    `RodillaCalc`, sin tocarlo). Récord = mejor 1RM del día que supera todos los anteriores de
    ese ejercicio y lado; el primer día no cuenta como récord.
86. **Gráficas en SVG propio**, sin librerías: no hay build ni dependencias y así no hay nada
    más que cachear. Tema oscuro fijo como el resto de la app, con sus variables CSS.
87. **Pestaña nueva «Progreso»** en la barra inferior, entre Rodilla y Datos.
88. **Verificación.** 1RM contrastado a mano (90×6@2 → 111,5 Brzycki; 62,5×9@3 → 87,5 Epley;
    40×12 sin RIR → 56) y agregaciones recontadas sobre datos de ejemplo. En iPhone emulado a
    390 px: el registro inyectado (julio y volumen, con rodilla) sale idéntico tras recorrer
    todas las pestañas, sin errores de consola, sin desbordar y con la app arrancando offline
    tras recargar (los tres ficheros nuevos salen de la caché del service worker).
89. **Caché.** `sw.js` lleva la huella nueva (`python tools/excel_app.py --solo-cache`), así que
    el móvil descarga la versión nueva al abrir la app con conexión.

### Pendiente o a revisar por el usuario (Progreso)

- `Plan_8sem_vol_definitivo_con_cardio.xlsx`: ver decisión 94.
- Eje X del volumen: resuelto en la decisión 90.
- Peso corporal: resuelto en las decisiones 91–93.
- Una fila con botón de lado y columna 1RM a la vez no existe hoy (ningún ejercicio por pierna
  lleva RIR); si llega a existir, los inputs quedarían en unos 50 px a 390 px.

## Peso corporal de la báscula y eje con fechas (11/11)

Petición del usuario tras el informe de Progreso.

90. **Eje X con la fecha real.** En Volumen y Esfuerzo cada semana se rotula con su lunes
    («19 oct», …), también las del plan de volumen (S1 = semana del 19 oct). El número de semana
    del plan sigue en el detalle al tocar la barra y en la lista de Cumplimiento, junto a la fecha.
    Las semanas sin entrenar entre medias siguen saliendo (a 0): con fechas, el hueco se entiende.
91. **Peso corporal en el 1RM.** En dominadas, fondos y flexiones (por nombre: el plan no los
    marca) la columna Kg es el lastre (vacío = 0) y la carga es peso corporal + lastre, tanto en
    el 1RM en vivo de cada serie como en Progreso (gráfica, récords, progresión) y en el tonelaje.
    El abs colgado no suma el cuerpo (mueve las piernas): sigue con solo el lastre y su aviso.
    Peso del día: el del propio día o, si no te pesaste, el más cercano a ≤ 7 días (antes gana a
    después). Sin peso cerca: como antes (solo lastre) y lo dice la pantalla.
92. **De dónde sale el peso.** La app Báscula (repo `bascula`, misma cuenta de GitHub) guarda sus
    pesajes en `localStorage['bascula.history.v1']` = `[{ t: ISO, kg }]`, y las dos apps están en
    el mismo origen (`victor-rueda02.github.io`). Por eso, si se abren en el mismo navegador, la
    app de gym los lee sola al arrancar y al volver a primer plano. En iPhone eso no ocurre: la
    báscula va en Bluefy (Safari no tiene Bluetooth web) y cada app de la pantalla de inicio tiene
    su propio almacenamiento. Para ese caso, Datos › Peso corporal importa la «Copia de
    seguridad» de la báscula, como archivo o pegando su texto. No se ha tocado la app Báscula.
93. **Se guarda una copia, sin migración.** `Store` guarda `peso: { 'YYYY-MM-DD': kg }` con el
    primer pesaje de cada día (el de la mañana), redondeado a centésimas. Es un campo opcional
    (ausente = sin pesos), así que la versión sigue en 5 y no hace falta migrar. Lo nuevo de la
    báscula manda sobre lo guardado; restaurar una copia de gym antigua conserva los pesos.
94. **El Excel del disco.** Comparado celda a celda con el guardado en git: las cinco hojas tienen
    el mismo contenido. Solo cambia `Seguimiento rodilla!F89` («Mañana siguiente no peor» del
    paseo de entrada a la carrera), que Excel guardó el 8/11 como fórmula matricial; el fichero pesa
    el doble porque Excel añade valores calculados y formato. La app no cambia. No se ha tocado.

## Paseo de entrada como ejercicio y entrada el domingo (12/11)

> El código se perdió el 12/11 y se recuperó el 16/11 (decisiones 103 y 104).

95. **El paseo del martes es un ejercicio de cardio.** Fila nueva en el Excel (`paseo`, `sesion=M`,
    «30 min» de S2 a S8) detrás de la bici: sale en Hoy y en Plan como el resto del cardio. En Hoy
    solo aparece mientras no se haya entrado a correr y el día que toca; si no, se oculta
    (`Rodilla.prescripcion`, prog `paseo:X`). Más allá de la semana que viene, que solo tiene plan,
    sale el del día habitual.
96. **Día de la 1.ª carrera elegible por semana.** En Rodilla › Entrada, cada semana lleva
    «Día de la 1.ª carrera: Miércoles / Domingo» (`knee.entry[Sn].runDay`; sin elegir = el del plan,
    sin cambiar la versión del registro). Con el domingo: el paseo pasa al sábado (fila `paseo=D`),
    los criterios 2-3 y la mañana «no peor» se evalúan el domingo, la 1.ª carrera (N1) es la del
    domingo, el miércoles dice «Hoy no se corre» y, para avanzar de nivel, esa semana solo cuenta el
    domingo. La exportación escribe la fecha del paseo en el día anterior al elegido.
97. **Lo que no cambia.** Sin elegir nada, todo sale como antes (el domingo, «No se corre» hasta
    entrar). El escalado N1-N6, los criterios y el semáforo son los mismos.

## Periodo de las gráficas (12/11)

98. **Botones 1 mes · 3 meses · 6 meses · Total** debajo de las subpestañas de Progreso, comunes
    a las cuatro. Cuentan meses naturales hacia atrás desde hoy (12 nov, 1 mes → desde 12 oct;
    si el día no existe, el último del mes). Una semana entra si alguno de sus días entra. Por
    defecto, Total; la elección se recuerda en el móvil (`localStorage`, clave
    `gym.progreso.periodo`), no en el registro.
99. **Qué se recorta.** Solo las gráficas: 1RM (y su «Mejor», que pasa a «Mejor del periodo»),
    Volumen con su Cumplimiento, Esfuerzo y la molestia semanal de Rodilla. Los récords se siguen
    marcando contra todo el historial, y las listas de Progresión y Récords recientes, el
    selector de ejercicios y la simetría de los tests (sin fecha) no cambian. Sin datos en el
    periodo, la tarjeta lo dice y propone uno más largo.

## Sentadilla española como ejercicio (13/11)

100. **Fila nueva en el Excel, lunes y viernes.** «Sentadilla española» (`id=sentadilla-espanola`,
    objetivo Rehab) es lo primero de las dos sesiones de rodilla: el lunes delante de las
    laterales en polea y la abducción; el viernes delante del test (o de la sentadilla en las
    semanas sin test). En una semana sin viernes va con la pierna 2 al jueves. **3 x45 s** de S4 a
    S8 (antes, 2-3×45 s en las notas); «—» en S1-S3, que ya se hicieron. Las notas que la pedían
    (abducción del lunes, test y sentadilla del viernes) ya no la repiten.
101. **Formato de celda nuevo `N xS s`** (isométrico: N series de S segundos) en `parsePres`: se
    registra con columnas Kg/Seg y el botón de volcar el cronómetro. No cuenta en las series de
    hipertrofia (es Rehab). El brote sigue siendo 5×45 s diaria (regla, sin cambios).

## Reps con decimales (15/11)

102. **Las reps con decimales cuentan hacia abajo** en el 1RM estimado: «10,5» (o «10.5») se
    calcula como 10 reps, también para elegir fórmula (10,5 + RIR 0 = 10 → Brzycki). Menos de una
    rep entera (0,5) no calcula. Lo guardado no cambia (se sigue viendo 10,5) y el tonelaje usa
    las reps tal cual (kg × 10,5).

## Revisión de la documentación (16/11)

Se repasaron todos los chats del proyecto para que un chat nuevo tenga el mismo contexto
(`CLAUDE.md` en la raíz resume cómo trabajar).

103. **Numeración y paseo perdido.** Tres secciones repetían los números 95-97; se han
    renumerado: periodo de las gráficas 98-99 (los commits `e6f0527`/`8789770` las citan como
    95-96), sentadilla española 100-101 (el chat las citaba como 97-98) y reps con decimales 102.
    El código del paseo de entrada (95-97) se hizo el 11-12/11 sin commit; el 12/11 la fusión de
    `periodo-graficas` guardó los cambios del disco en un `stash` que luego se descartó. Solo se
    salvó su texto de `DECISIONES.md`. El código completo (Excel con las filas `paseo` y
    `paseo=D`, `js/rodilla-calc.js`, `js/rodilla.js`, `js/xlsx.js`, `js/plan.js`, `js/app.js`,
    README y pruebas) quedó en el commit **`94b4d73`** («WIP on main: eaf42d1»).
104. **Paseo recuperado (16/11).** Se llevó el código de `94b4d73` encima de `main` (rama
    `paseo-entrada`): los cambios de código entraron sin conflictos salvo una prueba
    (`contenido.test.mjs`, que ahora admite a la vez el paseo y la sentadilla española con «—»
    en S1-S2). En el Excel solo había dos filas nuevas, las de los paseos (`paseo` el martes y
    `paseo=D` el sábado): se han vuelto a insertar tras la carrera del domingo con
    `insertar_filas`, con los mismos textos, y se ha regenerado todo con `excel_app.py`. Pasan
    todas las pruebas.

## Mover el entreno y añadir ejercicios desde Hoy (16/11)

Petición del usuario: poder cambiar el plan desde la propia app (p. ej. el sábado 14/11 no
entrenó y lo hizo el domingo, sumando ejercicios del lunes y del martes) y que se vea bien al
exportar y en Progreso.

105. **Mover el entreno de un día a otro de la misma semana.** Hoy › «Cambios de este día» ›
    «Mover este entreno a otro día». El destino suma esa sesión a la suya («Carrera + lo del
    sábado») y el origen queda «Libre (movido al domingo)»; se deshace desde cualquiera de los
    dos días. Se guarda por semana en el registro (`movidos: { S4: { S: 'D' } }`) y la app recoloca
    la semana al construirla (`js/plan.js`, `sesionesDe`), encima de la semana sin viernes si está
    activada. Solo dentro de la misma semana (lunes-domingo), para que la prescripción sea la de
    esa semana; un día que recibe no puede moverse a su vez, ni un día movido recibir. No toca el
    Excel del plan: lo que cambia es lo que se hizo, que va al Registro.
106. **La rodilla sigue al día movido**, como en la semana sin viernes: `PLAN.diaEfectivo` y
    `RodillaCalc.diasEfectivos`. El destino lleva la sesión, la regla y la novedad del origen (en
    la exportación, en las columnas D/E/F de «Seguimiento rodilla», salvo lo editado a mano) y el
    origen pasa a «—». Si el destino ya tenía regla, manda la más estricta (la de carrera, ≤2/10);
    las novedades se suman. La progresión busca la sesión de cada escalera en su día efectivo, y
    el test del viernes se ve en la fecha a la que se movió.
107. **Añadir ejercicios a un día.** «+ Añadir ejercicio»: uno del plan (sale con las series,
    reps y RIR de esa semana, o de su primera semana con algo si esa semana lleva «—», y se pueden
    cambiar) o uno nuevo, con nombre y grupo muscular (los 10 grupos de la hoja, Rehab u Otro). RIR
    vacío = reps fijas; «1/0» = como en el plan. Los de cardio o isométricos del plan se añaden con
    su prescripción del plan. Lo añadido va detrás de los ejercicios del día, marcado «Añadido», sin
    progresión real (vale lo elegido) y se quita desde el propio ejercicio («Quitar de este día»,
    que borra también sus series). Se guarda en el día (`added: [{ id, sets, reps, rir, plan? }]`) y
    los ejercicios nuevos en `extras: { 'extra-<slug>': { name, target } }`. Campos opcionales: la
    versión del registro sigue en 5, sin migración.
108. **Excel y Progreso.** La hoja Registro saca lo añadido con su prescripción («3 x8-10 @ RIR1») y
    «Añadido en la app» en Notas, y la sesión con su nombre nuevo. En Progreso, lo añadido cuenta
    como cualquier serie: el 1RM (con RIR, columna 1RM en vivo), el volumen de su grupo y el
    cumplimiento (series hechas; las planificadas siguen siendo las del plan). Los ejercicios nuevos
    entran en el selector de 1RM. Pruebas: `tests/cambios.test.mjs` y `tests/cambios-ui.mjs`.

## Plan › Ejercicios, pulsación larga, selector y rodilla en Hoy (17/11)

109. **Plan › Ejercicios: qué muestra cada ejercicio en Hoy.** Subpestaña nueva en Plan
    («Semanas | Ejercicios»). Por defecto lista los ejercicios con series apuntadas («Hechos»;
    también «Todos»). Cada ejercicio tiene parámetros con modo: **cada serie** (columna en Hoy),
    **fijo** (referencia en Hoy, sin campo), **recuerda el último** (un campo por día que sale con el
    último valor) u **oculto**: peso, reps, RIR, segundos, tempo y profundidad (en serie, con
    columnas con nombre, p. ej. «Steps, Discos»). Además, «Piernas por separado (D/I)» y la
    **posición de la máquina** (ajustes con nombre, siempre «recuerda»). Lo ajustado se guarda en el
    registro (`ejercicios: { id: config }`); lo de partida sale de la prescripción del plan y de lo
    que dijo el usuario (`js/ejercicios.js`, `PROPIOS`). Campos opcionales: versión 5, sin migración.
110. **Valores de partida (respuestas del usuario, 17/11).**
    - Tempo por defecto de la hipertrofia: «Subida explosiva · bajada controlada · 0,5 s en las
      pausas» (también gemelos, sin la pausa de 2 s de la nota del plan).
    - Prensa: tempo 3-1-3, RIR fijo «D 2 · I 1-2», posición Profundidad D 6, Profundidad I 5, Altura
      pies 3. Sentadilla al cajón: 3-1-3, RIR 2, Pines 6. Búlgara: 3-1-3, «D 2 · I 1-2», Altura pie de
      apoyo (steps) 3.
    - Touchdown: sin peso; la profundidad es lo que progresa: **Steps y Discos en cada serie**; tempo
      2-0-2 y RIR 3 fijos.
    - Abducción en máquina: RIR 1-2 de referencia; posición Altura 4, Profundidad 5.
    - Isquios sentado: Asiento 5, Rodilla 1, Pies 2. Bici: Altura 6, Resistencia 7.
    - Correctivos: RIR 3-4 fijo y su tempo («5 s arriba», «5-10 s fuera», «3 s / 3 s»).
    - Peso libre: nada más que apuntar.
111. **Sentadilla iso pared unilateral** sustituye a la sentadilla española (filas del lunes y el
    viernes; mismo id `sentadilla-espanola`, así que el historial se conserva). Peso en cada serie,
    45 s de referencia y **por pierna (D/I)**: 3 series de 45 s por pierna (supuesto: la celda dice
    «3 x45 s»). Las notas del viaje y del brote siguen diciendo «sentadilla española 5×45 s»: no se
    han cambiado.
112. **Pulsación larga en Hoy.** Mantener pulsado un ejercicio abre «Quitar de este día» (avisa si
    tiene series; los del plan se guardan en `days[fecha].removed` y se recuperan con «Volver a
    poner…» en «Cambios de este día»; los añadidos se quitan del todo) y «Editar parámetros» (abre
    Plan › Ejercicios en ese ejercicio).
113. **Selector con buscador, grupos y recientes** (`js/selector.js`) en «Añadir ejercicio», en el
    1RM de Progreso y en Plan › Ejercicios: buscador sin tildes, botones de grupo muscular que saltan
    a su cabecera y «Recientes» arriba. Sigue agrupado por grupo muscular.
114. **Rodilla como ítems en Hoy** (`Rodilla.itemsHoy`). Las pruebas de la mañana siguen en su
    tarjeta. En la lista, bajo «Rodilla»: «Rodilla tras la sesión» (dolor durante y, en carrera, nivel
    previo en ≤60 min; solo días con regla), «Entrada a la carrera: criterios» (cuando toca; sale de la
    tarjeta) y «Rodilla: chasquido y notas» (cada día del seguimiento).
115. **Exportación.** La hoja Registro gana la columna **Ajustes**: la posición de la máquina del día
    en la primera serie de cada ejercicio y, en cada serie, sus columnas de profundidad («Steps 3 ·
    Discos 1»). Pruebas: `tests/ejercicios-ui.mjs`, `tests/selector-ui.mjs`, `tests/rodilla-hoy-ui.mjs`.

## Semana del chalazión: S5 de martes a domingo (17/11)

Petición del usuario (17/11, día de la operación): mar nada · mié paseo · jue sentadilla iso
unilateral 3×45 s + paseo · vie paseo · sáb iso 3×45 s + torso en casa a RPE muy bajo (o
descanso) · dom paseo. El lunes 16/11 ya estaba hecho y no se toca.

116. **En el Excel, columna de S5.** Push, pull, pierna 2, bici, carrera (miércoles y domingo),
    paseos de entrada y abs wesley del sábado pasan a «—». El isométrico del viernes va el jueves
    (`S5=J` en su fila) y el sábado lleva una fila nueva del mismo id (`sentadilla-espanola`, «—»
    las demás semanas). Torso del sábado: las mismas series a **RIR 4** con la línea «21/11:
    opcional · muy lejos del fallo, respirando, sin apnea» (el usuario aclaró que «RIR muy bajo»
    era RPE muy bajo); correctivos sin cambios. Cuatro filas de cardio nuevas «Paseo suave»
    (`id=paseo-suave`, X/J/V/D) con «30 min» solo en S5: el usuario no dijo cuánto; 30 min como el
    paseo de entrada. En «Seguimiento rodilla», del 17 al 22/11 sin regla («—») y con lo que se
    hace en Sesión. **Test 2 → viernes 27/11 (S6)**: celda del test en S6, fila del test con la
    fecha nueva, hitos y notas «S3/S6/S7» (también la cabecera del viernes).
117. **Título del día solo esa semana: `tituloS5=…`** en una cabecera o en una fila de cardio
    (si esa semana se hace). Así el jueves no sale como «Pull» con un isométrico y un paseo:
    «Isométrico + paseo · semana del chalazión», etc. Código nuevo en `js/plan.js`
    (`sesionesDeSemana`).
118. **Un día con todo en «—» esa semana no tiene sesión** (antes solo si era todo cardio): el
    martes 17/11 sale «Descanso». En S1-S8 no cambia ningún otro día (pruebas de contenido).
119. **Carrera en «—» después de S1 = semana sin carrera, el nivel se queda** (`ESCALERAS.carrera.sin`).
    Antes una celda «—» se leía como «sin entrar» y habría bajado la carrera a N1. Esa semana no
    hay novedad ni decisión; la siguiente decide con sus días, que salen «sin sesión» → Mantener.
    Además, una escalera con «—» en su celda de esa semana no se prescribe (la sentadilla y la
    búlgara del viernes). Resultado al volver (S6, lo acordado el 15/11): **carrera al último
    nivel validado (N3, «mantiene») y prensa a x8 sin escalón nuevo**; un fallo pendiente de la
    carrera espera a su siguiente carrera. La bici: S4 sin viernes la estrenaba el martes de S5;
    ahora, el martes de S6 (24/11). Pruebas ajustadas: las que usaban S5 como semana normal miran
    S6 (`cambios`, `sin-viernes`, `e2e`, `progresion-ui`, `rodilla-hoy-ui`); `contenido` excluye S5
    de la comparación con el plan de antes (series de S5: 71 → 26).

## S6-S8 tras la pausa del chalazión (19/11)

Propuesta en el chat y aceptada por el usuario («Sí, pásalo»).

120. **Hipertrofia, una semana más tarde y sin el pico.** S6 lleva las series que tenía S5, S7 las
    de S6 y S8 las de S7 (totales 71 · 76 · 80; el 88 de S8 desaparece: era la sobrecarga justo
    antes de la descarga del viaje). Lunes 23 y martes 24/11, aún con la pomada: las mismas series
    a **RIR 2** con la línea «RIR 2, sin apnea (vuelta tras el chalazión)». Rehab, correctivos y
    cardio, sin cambios.
121. **Rodilla, también una semana más tarde.** S6 sin novedad (prensa «sin novedad: vuelta tras el
    chalazión», carrera «repite N3»); escalones de la prensa en S7 y S8, y el 4.º, después del
    viaje; carrera N4 en S7 y N5 en S8 (N6, tras el viaje). Es lo que ya hacía el semáforo; ahora
    el calendario del Excel marca lo mismo. Corrige además un fallo de la decisión 116: con la
    celda de S5 en «—» nadie definía el nombre del N4 («N4 · undefined» en cuanto se llegara).
    Notas de los escalones y de la carrera, hitos y «Novedad del día» de S6-S8, al día.
122. **Test 3 → viernes 11/12 (S8)**, dos semanas después del test 2 (27/11); el 4/12 queda sin
    test. El opcional de rango completo pasa a después del viaje (fila «Opcional (tras el viaje)»,
    fecha orientativa 25/12: la app necesita una fecha). Cabecera del viernes: «test de fuerza
    S3 / S6 / S8». Pruebas ajustadas: `contenido` compara S6-S8 con S5-S7 de antes, `e2e`,
    `test-export` y `prueba_edicion` (la celda que define N5 es ahora la de S8).

## S6: vuelta con partido de fútbol 7 el domingo 29/11 (24/11)

El usuario no entrenó del 17 al 23/11 (tampoco el lunes 23) y el domingo 29/11 juega un partido
de fútbol 7. Plan acordado en el chat (24/11), con sus dos cambios: el jueves solo espalda (sin
brazos ni hombro, que van el viernes con el torso) y el torso del viernes en el gimnasio.

123. **La semana, en el Excel (columna de S6).** Mar 24 push a RIR 1/0 + sentadilla iso 3×45 s
    (la fila del viernes, `S6=M`), sin bici. Mié 25: lo del lunes (`moverS6=X`) con isquios
    sentado 3 y aductores 2 (`S6=L`), y gemelo, hiperextensiones, isquios y aductores a RIR 2 con
    «RIR 2-3, lejos del fallo (partido el domingo)»; el tren superior, a RIR 1/0. Jue 26: la
    carrera (`moverS6=J` en la cabecera del miércoles, «repite N3») + una fila nueva «Prueba del
    partido» (10 saltitos a una pierna con la D + 6-8 cambios de dirección al 50-70 %; >2/10 = no
    juega) + espalda sin laterales sentado, curl martillo, posterior ni bayesian. Vie 27: el torso
    del sábado en el gimnasio (`S6=V` en las dos cabeceras del sábado), sin pierna 2 ni bici.
    Sáb 28: solo el iso (`S6=S` en su fila). Dom 29: fila nueva «Partido de fútbol 7» (25-30 min
    por tramos, antes iso 5×45 s y 15 min de calentamiento; >2/10, al banquillo), sin carrera.
    Series de S6: 56. En «Seguimiento rodilla», el domingo lleva la **regla de carrera** (el
    partido decide la carrera de S7 con las mañanas del lunes y el martes) y el viernes y el
    sábado, sin regla.
124. **`moverS6=X` (código nuevo).** En una cabecera: esa semana todo lo de ese día se hace el día
    X, igual que «Mover este entreno» de Hoy (`PLAN.movidosPlan`, que `movidosDe` junta con los de
    Hoy; los de Hoy mandan). La rodilla lo sigue: regla, novedad y día efectivo de la progresión.
    En «Cambios de este día» se ve «como dice el plan», sin botón de deshacer, y la nota del
    destino dice «cambio del plan». Además, **un día decisivo sin sesión («—») ya no frena la
    progresión si hubo otra sesión decisiva esa semana**: el viernes 27/11 sin pierna no impide el
    escalón de S7 si el miércoles salió en verde (con todo en «—», como en S5, sigue Mantener).
125. **Tests:** test 2 → **viernes 4/12 (S7)**: a 48 h del partido, un test al fallo cargaría el
    tendón y no se sabría a qué culpar el dolor. El test 3 y el opcional pasan a después del viaje
    (fechas orientativas 25/12 y 27/12; la app necesita una). Cabecera del viernes: «test de fuerza
    S3 / S7 (el 3.º, tras el viaje)». La bici, si S4 fue sin viernes, se estrena el martes 1/12.
    Pruebas ajustadas: las que usaban S6 como semana normal miran S7; `contenido` y `contenido-ui`
    entienden `moverSn`; prueba nueva en `cambios.test.mjs`.

## S7 tras el partido (30/11)

El partido del 29/11 fue bien: la rodilla sin molestias, pero con agujetas en gemelos, sóleo y
piramidal. El lunes 30 no puede entrenar (solo la iso) y junta la sesión del lunes con el push del
martes.

126. **La semana, en el Excel (columna de S7).** Lun 30: solo sentadilla iso 3×45 s. Mar 1: push +
    lo del lunes (`moverS7=M`), con el escalón nuevo de la prensa si esa mañana está igual o mejor
    (el partido ya lleva 48 h); gemelos 2 series a RIR 2-3 por las agujetas y una línea en el press
    inclinado: empezar por la rodilla (iso, touchdown, prensa y abducción). Sin bici el martes. Mié 2:
    pull (`moverS7=X` en el jueves); jue 3: carrera N4 (`moverS7=J` en el miércoles), a 48 h del
    escalón. Vie 4: test 2 + pierna 2 + bici; sáb, torso en casa; dom, carrera (repite). Series: 74.
    **Código nuevo: `fijoS7`** en una fila: esa semana se queda en su día aunque el día se mueva (la
    iso del sábado va al lunes con `S7=L;fijoS7`, y el resto del lunes al martes). La bici, si S4 fue
    sin viernes, se estrena el viernes 4/12. Pruebas que usaban S7 como semana normal, a S8; nueva
    prueba de `fijoS7` en `cambios.test.mjs`.

127. **La espalda del lunes (dominada, remo y pull-in), al pull del miércoles 2/12.** Petición del
    usuario para aligerar el martes. `S7=J` en esas filas: van con el pull, que esa semana se hace
    el miércoles (`moverS7=X`). El martes queda en push + rodilla, laterales, gemelo e
    hiperextensiones; las series de la semana no cambian (74).

## Volumen de S7-S8 con crujidos de hombros y codos (1/12)

128. **S7 a 59 series y todo a RIR 1; S8 a 76.** Tras dos semanas casi sin entrenar, el usuario
    nota crujidos en hombros y codos (apenas dolor). S7: −1 serie en cada ejercicio de 3 o más,
    salvo contractora y abdominales; tríceps tras nuca fuera y press francés a 1 serie; nada a
    RIR 0. El press inclinado del martes lleva la línea «antes, lo de rodilla y 1 serie de
    rotación externa W; si la barra molesta al hombro, mancuernas con agarre neutro». Petición
    del usuario: los laterales del lunes salen del martes: los de polea al pull del miércoles
    (`S7=J`) y los de mancuerna al torso del sábado (`S7=S`). S8: las series de S6 del plan de
    antes (76, en vez de 80), a revisar el lunes 7/12 según hombros y codos. Regla: los crujidos
    sin dolor no cambian nada; si un ejercicio pasa de 3/10 durante o al día siguiente está peor,
    ese ejercicio baja una serie o se cambia.

## S8 antes del viaje, con los hombros tocados (7/12)

El usuario repartió la S7 a su manera (le faltaron 3 series de isquios, 2 de gemelo y la segunda
carrera; el domingo 6/12 hizo el cuádriceps y dos de hombro lateral, y el test 2 quedó aplazado).
Sale de viaje el sábado 12/12 de madrugada (el viernes duerme ~3 h). Con los hombros algo tocados,
eligió la semana: lunes de descanso, martes pull + carrera, miércoles push, jueves test 2 + pierna 2
(así duerme bien la noche antes) y viernes el torso del sábado.

129. **La semana, en el Excel (columna de S8).** `moverS8=M` en el jueves (pull) y en el miércoles
    (carrera), `moverS8=X` en el martes (push), `moverS8=J` en el viernes (pierna 2 + test 2) y
    `moverS8=V` en el sábado (torso). El lunes, sin pierna 1: **sin escalón esta semana** (la
    prensa en «—»; el 3.º y el 4.º, después del viaje); su espalda (dominada, remo, pull-in) y los
    laterales de polea van con el pull (`S8=J`), y el gemelo y las hiperextensiones (2 @ RIR1) con
    el push del miércoles (`S8=M`); los laterales con mancuerna, fuera. La iso del sábado se queda
    el sábado 12 (`fijoS8`), ya de viaje; el domingo 13, sin carrera. Volumen: el de S7 (RIR 1, sin
    tríceps tras nuca, francés a 1) sin los laterales con mancuerna: **57 series** (antes, 76). Lo
    que faltó de S7 no se recupera: el viaje hace de descarga. **Test 2 → jueves 10/12.** La
    carrera del martes la decide el semáforo: sin la 2.ª de N4, lo normal es que repita N4.
130. **Dos días que llegan a uno que también se mueve (código).** `diasMovidos` (rodilla-calc)
    solo se quedaba con el último origen cuando el destino también se movía: el martes 8/12 perdía
    la carrera y su regla. Ahora suma todos (sesión, regla y novedad). Prueba nueva en
    `cambios.test.mjs`. Pruebas que usaban S8 como semana normal, a S4 (`cambios`, `e2e`) o a los
    días nuevos (`progresion-ui`: bici el miércoles 9/12; `rodilla-hoy-ui`: carrera el martes 8/12;
    `ejercicios-ui`: la prensa del martes 1/12); `plan.test` acepta una prensa en «—» y dos
    orígenes con el mismo ejercicio; S8 ya no admite «semana sin viernes».

## Mover un ejercicio de día y cambiarle el nombre desde Hoy (9/12)

Petición del usuario: poder cambiar el nombre de un ejercicio y que se registre como un ejercicio
nuevo, y mover ejercicios de un día a otro sin perder lo apuntado. Las dos opciones están en la
pulsación larga de cada ejercicio de Hoy (plan de volumen; el test no, porque es un enlace a Rodilla).

131. **Mover a otro día (de la misma semana).** Pulsación larga › «Mover a otro día»: lista los
    otros días de esa semana (los que ya tienen ese ejercicio salen desactivados). El ejercicio va
    detrás de lo del plan de ese día, marcado «Del martes», con la prescripción y la progresión de
    esa semana; sus series y la posición de la máquina se van con él. Se deshace con «Devolver al
    martes» (pulsación larga en el destino) o «Traer … del jueves» (Cambios de este día, en el
    origen); moverlo otra vez sigue siendo un solo cambio. Se guarda en el registro como
    `ejMovidos: [{ id, de, a }]` con el id del plan (el de antes de renombrar, que no cambia); los
    añadidos se mueven pasando su entrada de `added` de un día al otro. Los de rodilla con
    progresión se pueden mover, pero el semáforo sigue contando el día del plan (la hoja lo avisa:
    para mover también la rodilla, mover el entreno entero, 105-106). En la exportación, Notas
    dice «Movido del martes». Solo dentro de la semana, como el entreno entero (105).
132. **Cambiar el nombre = ejercicio nuevo desde ese día.** Pulsación larga › «Cambiar el nombre»:
    nombre y grupo muscular. Desde ese día (incluido) se registra con otro id (`extra-<nombre>`,
    en `extras` con `de: <id del plan>`) en todos los días en que salga, con su propio historial y
    1RM; lo apuntado antes se queda con el nombre y el id de antes (el historial no se toca). Las
    series de ese día en adelante pasan al nuevo. Series, reps, RIR, progresión y notas siguen
    siendo las del plan; los parámetros de Hoy (Plan › Ejercicios) se copian al nuevo. Si el nombre
    es el de un ejercicio que ya existe (sin tildes ni mayúsculas), se registra como ese; volver al
    nombre de antes el mismo día deshace el cambio. Se guarda como `renombres: { idDelPlan: [{
    desde, id, nombre }] }`. La pestaña Plan sigue mostrando el nombre del Excel: cambiar el plan
    sigue siendo cosa del Excel (allí, renombrar con el mismo `id=` conserva el historial; esto es
    lo contrario: historial aparte). Campos opcionales: versión 5, sin migración. Pruebas:
    `tests/mover-renombrar.test.mjs` y `tests/mover-renombrar-ui.mjs`.
133. **Seleccionar varios ejercicios para moverlos o quitarlos (9/12).** Petición del usuario. En
    Hoy, «Seleccionar varios ejercicios» (Cambios de este día) o pulsación larga › «Seleccionar
    varios» (empieza con ese marcado). Tocar un ejercicio lo marca (no lo abre); abajo, una barra
    con el número, «Todos/Ninguno», «Cancelar», «Mover a otro día» y «Quitar». Mover usa la misma
    hoja que con uno (131): si el día elegido ya tiene alguno, se mueven los demás y lo avisa; si
    los tiene todos, sale desactivado. Quitar pide confirmación (y dice cuántas series apuntadas se
    borran); los del plan se pueden volver a poner desde Cambios de este día y los añadidos se
    quitan del todo, como con uno (112). El test no se puede marcar. La selección se acaba al
    cambiar de día o de pestaña; no se guarda en el registro. Pruebas en
    `tests/mover-renombrar-ui.mjs`.

## Pendientes abiertos (7/12)

Lista viva: quitar lo que se resuelva y añadir lo nuevo.

- **Extensión de rodilla con escalera de rango (52):** sin definir por el usuario (series,
  reps, semanas, qué pasa los días de test). Las escaleras genéricas (56) ya permiten meterla
  solo desde el Excel.
- **+1 serie de deltoides posterior en todas las semanas:** aceptado por el usuario el 17/10
  (pasaría de 1→3 a 2→4), pero el Excel sigue con 1→3 (fila «Posterior polea», jueves).
- **Semana S5 (chalazión):** aplicada (116-119), y S6-S8 reajustadas (120-122).
- **Partido del 29/11:** fue bien (126). La rodilla, sin molestias el 30/11.
- **Volumen de S8:** decidido el 7/12 (129). Si el médico cambia algo o no hace el
  isométrico/torso, nada que tocar: «Quitar de este día» en Hoy. Al volver, la española 5×45 s
  del brote/viaje sigue sin cambiar de nombre (111).
- **Tras el viaje (S10, desde el 21/12):** sin columna en el Excel. Pendiente: 3.º y 4.º escalón de la
  prensa, carrera (N4/N5 según cómo acabe S8), test 3 (orientativo 25/12) y volumen según hombros.
- **Criterios para pasar a pliometría** tras llegar a ×6 (después del viaje): sin definir.
- **Sustituciones del 24/10:** lo registrado del 19 al 24/10 en «Aperturas polea», «Pullover»
  y «Dominadas medio abiertas» se pasó a «Contractora (Pec Deck)», «Pull-in» y «Jalón neutro».
  El usuario no llegó a confirmarlo.
- **Abrir un exportado con datos reales en Excel/Numbers del iPhone** para ver el recálculo
  (punto 24): solo comprobado con `formulas` y openpyxl.
