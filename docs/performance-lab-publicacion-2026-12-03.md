# ViveConUve Performance Lab — versión de publicación

Fecha: 3 de diciembre de 2026. Publicación autorizada expresamente por Uve en esta conversación después de la primera revisión local.

Ruta: `https://viveconuve.com/performance-lab.html`. La comprobación HTTPS y del despliegue se realiza al concluir la publicación. Este documento sustituye al inventario de pendientes de la primera entrega local.

## Funcionalidad entregada

Los quince ámbitos del encargo disponen de una vía funcional, sin registro y con entradas deportivas inicialmente vacías:

1. **Evaluación:** test de cinco minutos, otro test continuo con confirmación de alcance, VAM directa, ritmo directo y estimación desde Vpico del protocolo de Cerezuela-Espejo. Contexto, fecha, FC, RPE, medición y observaciones.
2. **Referencia de trabajo:** ajuste por velocidad, ritmo o porcentaje, independiente del test original; actualización de las prescripciones cuando cambia la referencia.
3. **VO₂máx:** Cooper y Uth independientes, dato medido declarado y comparación gráfica. Referencias por edad, sexo y modalidad consultables en la fuente FRIEND actualizada, sin clasificación clínica automática.
4. **Umbrales:** VT1, VT2, LT1, LT2 y MLSS separados; introducción de datos medidos y referencias poblacionales de Cerezuela-Espejo identificadas como tales. Los datos introducidos no se reemplazan por porcentajes del grupo.
5. **Zonas:** tres zonas con umbrales individuales, cinco bandas convencionales cardíacas, R0–R6 completo de Pallarés y Morán-Navarro, y el modelo distinto R0–R3+ de Cerezuela-Espejo. Se conservan huecos y puntos publicados. Los modelos no se mezclan.
6. **Ritmos:** %VAM, VAM +/− segundos, conversiones, tabla 40–170 %, pasos, distancia personalizada y velocidad de cinta. Los extremos de las tablas son conversiones, no recomendaciones.
7. **Sesiones:** analizador determinista español con revisión; editor visual con funciones de bloque, repeticiones, anidación, orden y borrado. Tiempo, distancia, %VAM, segundos, ritmo, FC o zona. Totales, tiempos de carrera/descanso, intensidad, distancia cuando es calculable, línea temporal, distribución y ECOs cuando se asignan explícitamente sus ocho intensidades.
8. **Frecuencia cardíaca:** máxima medida con prioridad, histórica o referencia manual; Tanaka o Nes/HUNT optativos; reserva, Karvonen, %FCmáx y zonas de FC umbral de Joe Friel para running.
9. **Recuperación:** FC final y puntos de 30, 60, 90, 120 y 180 segundos, descenso absoluto y relativo, objetivo observado, gráfica y comparación de registros con tipo y protocolo coincidentes. Sin diagnóstico.
10. **Carga:** session-RPE, ECOs con factores de modalidad y corrección del segundo segmento de transición, Edwards y Banister. Seguimiento por día, semana y mes manteniendo los métodos separados. Monotonía y strain solo con siete días observados y desviación positiva. Los descansos se declaran expresamente.
11. **Rendimiento:** tiempo matemático constante, potencia de Riegel ajustada a dos marcas, VDOT desde ecuaciones originales y comparación CS dentro del intervalo de esfuerzos realmente evaluado. No se convierte una VAM aislada en una promesa de competición.
12. **HYROX:** simulador integrado con ocho carreras y estaciones, individual/dobles y categoría, Roxzone, objetivo, ritmo necesario, distribución e impacto de mejorar una estación. Enlace al planificador completo existente para escenarios A/B y biblioteca de reglas/cargas.
13. **Velocidad crítica:** regresión de tres a diez esfuerzos, CS, D′, R², error, residuos y gráfico; coherencia de los datos y alcance de duración comprobados.
14. **Histórico:** guardado voluntario, apertura explícita, actualización de registros, borrado individual, comparación, curvas de evolución y recuperación de copias JSON validadas. Sin sincronización de datos ni cuenta compartida.
15. **Informes:** informe legible con secciones y entradas, impresión/PDF, CSV, JSON con archivo local y copia de resumen para análisis. Tarjeta PNG sin datos por defecto; la referencia de trabajo solo se incluye al marcar una opción expresa.

## Modelos y fórmulas añadidos tras la revisión

- **Pallarés y Morán-Navarro (2012):** columna %VAM de la tabla 1 verificada visualmente en el original. R0 <65; R1 65–75; R2 75–85; R3 90–95; R3+ 100; R4 105–120; R5 120–140; R6 >160 y velocidad máxima. La columna FC es independiente. RPE no especificado por esas tablas. [Original](https://activitysport.wordpress.com/wp-content/uploads/2012/11/resistencia_2012_jsportshealthres_gpallares_metod_ento_resist.pdf).
- **Daniels y Gilbert (1979):** coste `−4,60 + 0,182258v + 0,000104v²`, con velocidad en m/min; fracción `0,8 + 0,1894393e^(−0,012778t) + 0,2989558e^(−0,1932605t)`, con tiempo en minutos. VDOT = coste/fracción. Tiempos equivalentes resueltos numéricamente, sin reproducir tablas protegidas. Índice de rendimiento, no VO₂máx medido. [Apéndices de Oxygen Power](https://www.vivamarathon.com/OxygenPower.htm).
- **Riegel (1981):** `t = a × distancia^b`; aquí se ajusta `b` a dos marcas. No se precarga el 1,06 genérico. [Athletic Records and Human Endurance](https://www.rrtc.net/Articles/ARHE.pdf).
- **ECOs:** los factores base 0,75 / 0,5 / 1 se conservan. En el segundo segmento se suma 0,10 al factor de ciclismo o 0,15 al de carrera; no se aplica a toda una competición híbrida. [Cejuela-Anta y Esteve-Lanao, 2011](https://doi.org/10.4100/jhse.2011.62.03).
- **Banister:** `min × r × a × exp(b×r)`; `r=(FCmedia−FCreposo)/(FCmáx−FCreposo)`; coeficientes elegidos explícitamente `(0,64;1,92)` o `(0,86;1,67)`. Ecuaciones comprobadas en el apéndice de [Iwasaki, Zhang, Zuckerman y Levine, 2003](https://doi.org/10.1152/japplphysiol.00482.2003).
- **FC umbral Friel:** siete bandas de running publicadas por el autor, separadas de %FCmáx y reserva. Se comprueba reposo < umbral ≤ máxima medida cuando esos datos están disponibles. [Fuente del autor](https://www.trainingpeaks.com/learn/articles/joe-friel-s-quick-guide-to-setting-zones/).
- **Nes/HUNT:** `211−0,64×edad`; SEE publicado 10,8 lpm. Máxima medida prioritaria. [Original](https://pubmed.ncbi.nlm.nih.gov/22376273/).
- **Referencias FRIEND:** consulta del trabajo actualizado por edad, sexo y modalidad, sin transferir automáticamente percentiles de pruebas de gases a estimaciones de campo. [Kaminsky y colaboradores, 2022](https://doi.org/10.1016/j.mayocp.2021.08.020).

La biblioteca integrada conserva también Berthon, Cerezuela-Espejo, Billat, Cooper, Uth, Karvonen, Tanaka, Borg, Foster, Edwards y Galbraith. Cada registro especifica variables, unidades, protocolo, población, fuente, alcance y versión. No se afirma una validación clínica de la aplicación ni una precisión individual que las fuentes no proporcionan.

## Arquitectura y archivos

Fuente nueva: `content/pages/performance-lab.html`, con enlace desde Recursos. JavaScript nativo separado por responsabilidad, sin nuevas dependencias:

- Cálculo y modelos: `lab-core.js`, `lab-performance-models.js`, `lab-models.js`, `lab-extra-models.js`.
- Interfaz general y presentación: `lab-main.js`, `lab-view.js`, `lab.css`.
- Fisiología y carga: `lab-physiology.js`, `lab-advanced.js`, `lab-cardio-models.js`, `lab-resistance.js`.
- Sesiones: `lab-session.js`, `lab-editor.js`, `lab-session-ui.js`.
- Rendimiento e híbrido: `lab-race.js`, `lab-vdot.js`, `lab-hyrox.js`.
- Datos: `lab-archive.js`, `lab-backup.js`, `lab-history-model.js`, `lab-history.js`.
- Entrega al usuario: `lab-exports.js`, `lab-report.js`, `lab-report-view.js`.

Estos módulos residen en `public/assets/tools/`. El build les aplica hash coherente e invalida imports. `scripts/lib/validate.mjs` mantiene los presupuestos y reconoce la página como herramienta. `tests/performance-lab.test.mjs` prueba unidades y modelos; `scripts/lab-browser-check.mjs` prueba recorridos completos. `package.json` añade `check:lab` y el workflow de Pages lo ejecuta antes del despliegue. Su límite de build se amplía a 20 minutos para incluir todas las regresiones, sin reducir comprobaciones existentes.

## Pruebas

- **Automáticas:** 68 pruebas pasan; generación y validación de 49 páginas, enlaces, scripts, imágenes, metadatos y presupuestos.
- **Formato:** Prettier y `git diff --check`.
- **Seguridad de dependencias:** `npm audit --audit-level=low`, cero vulnerabilidades en la auditoría ejecutada.
- **Navegador Lab:** 390, 768 y 1440 px; formulario vacío, referencia independiente, cálculos, tablas científicas, VDOT, TRIMP, HYROX, sesiones, importación/actualización, copia local, borrado, CSV seguro, tarjetas optativas y PDF sintético.
- **Regresiones:** navegación general, herramientas anteriores y planificador HYROX. GitHub Actions vuelve a ejecutar los controles de agenda, guía y distribución antes de publicar.

Evidencias locales en `.cache/performance-lab/`, fuera de los archivos publicados. Datos exclusivamente sintéticos en tests; las fuentes de producción no contienen marcas personales ni escenarios precargados.

## Accesibilidad

Etiquetas, nombres accesibles del editor, navegación por teclado, foco visible, botones y gráficos seleccionables, tablas con encabezados y áreas desplazables. Diseño sin desbordamiento general en móvil/tableta/escritorio. Modo claro/oscuro con variables de contraste; corregidos los títulos del informe que inicialmente heredaban un color inapropiado.

Axe se ejecuta con reglas A/AA y WCAG 2.1/2.2 aplicables. Es una verificación automatizada y de recorridos concretos, no una certificación universal de WCAG ni una prueba con toda la diversidad de lectores de pantalla.

## Rendimiento

Sin framework ni biblioteca gráfica añadida. HTML <65 kB, cada módulo JS <12 kB y CSS <50 kB, comprobados por el validador. Fonts e imágenes de marca reutilizadas localmente. Los módulos de otras páginas no se incluyen como UI del Lab. Los tiempos de localhost no se presentan como Core Web Vitals de campo; esa evidencia necesita tráfico real posterior a publicación.

## Privacidad y seguridad

Todos los cálculos se ejecutan en el navegador. Identificadores de analítica/publicidad vacíos; sin envío de valores fisiológicos a APIs, IA, publicidad o analítica. Sin valores deportivos en URLs. La tarjeta excluye datos por defecto. Los informes solo se descargan o copian a petición del usuario.

Almacenamiento voluntario en `viveconuve.performance-lab.v1`, sin restauración automática. Importaciones con límites de tamaño, cantidad, estructura y campos permitidos; rechazo de valores no finitos y claves peligrosas. Texto introducido mostrado mediante `textContent`, sin HTML ejecutable. CSV neutraliza prefijos de fórmulas. Borrado del Lab independiente de otras herramientas.

El navegador compartido no es una cuenta privada: localStorage no está cifrado. Los archivos descargados requieren borrado desde el dispositivo. El alojamiento puede mantener registros de visitas, aunque no recibe los campos. La política y el texto de la herramienta explican la finalidad y el control local; cualquier futura sincronización exige revisar de nuevo sus obligaciones. Fuentes: [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/), [LOPDGDD](https://www.boe.es/eli/es/lo/2018/12/05/3/) y [AEPD](https://www.aepd.es/guias/guia-cookies.pdf).

## SEO

Una URL semántica indexable, title y description propios, H1 único, canonical, Open Graph, WebApplication y BreadcrumbList. Sitemap generado automáticamente y entrada desde Recursos. Contenido metodológico y preguntas frecuentes en HTML, sin depender de JavaScript para que existan. Enlaces a entrenamiento, recuperación, estaciones, planificador y contenidos existentes. Sin páginas duplicadas de escaso contenido ni marcado que prometa resultados inexistentes.

No se inventan volúmenes de búsqueda, posiciones, tráfico o garantías de indexación. La comparación cualitativa de herramientas y la estrategia de intenciones están en el informe inicial. Las verificaciones de indexación y Core Web Vitals de campo corresponden al seguimiento posterior, no a una simulación local.

## Mantenimiento y límites permanentes del método

Modificar fuentes, no `dist`. Centralizar nuevas ecuaciones y aportar fuente original, protocolo, unidades y pruebas antes de habilitarlas. Ejecutar `npm run check`, `npm run format:check`, `npm run check:lab` y regresiones pertinentes. El despliegue automático no omite los controles de otras secciones.

El analizador admite una gramática explícita y solicita corrección ante ambigüedad; no promete comprender cualquier texto. La FC o zona sin velocidad no permite deducir distancia. Los huecos en zonas publicadas no se rellenan. No se equiparan umbrales distintos, métodos de carga o datos con protocolos diferentes. No se generan diagnósticos ni alertas fiables de lesión.

Las ampliaciones futuras del encargo —potencia de Erg, FTP, fuerza, FIT/TCX/GPX e integraciones autorizadas— quedan fuera de esta versión, con núcleo y módulos separados para añadirlas sin rehacer la aplicación.
