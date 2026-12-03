# ViveConUve Performance Lab — primera entrega local del 3 de diciembre de 2026

> Documento histórico de la primera revisión. Las funciones que aquí figuraban pendientes se completaron para la versión de publicación: consultar [informe final](performance-lab-publicacion-2026-12-03.md).

## Estado y acceso

Implementación funcional integrada en el sitio estático, preparada para revisión local. Ruta generada: `/performance-lab.html`. Desde la raíz de `public-site`, `npm run dev` sirve `http://127.0.0.1:8081/performance-lab.html` después de `npm run build`.

No se ha publicado ni enviado código a GitHub. `AGENTS.md` y `docs/mantenimiento-editorial.md` exigen revisar el resultado y aprobar su publicación; un push a main despliega automáticamente. La aprobación debe corresponder al resultado concreto. La entrega no pretende dar por completados todos los puntos del encargo original: el inventario siguiente identifica las limitaciones funcionales y científicas.

## Auditoría técnica previa

La fuente activa está en `public-site`; las carpetas `source` y las entregas históricas no son la fuente de publicación actual. Se encontró un proyecto Node ESM con generación de páginas mediante `scripts/build.mjs`, metadatos JSON en HTML, plantillas compartidas, módulos JavaScript nativos y salida `dist` regenerable. No había una calculadora VAM local. Sí había calculadora de parciales, planificador HYROX, progreso, biblioteca de estaciones, estilos y mecanismos de privacidad reutilizables.

Se mantienen el logo original, encabezado, navegación, pie, fuentes locales y estructura editorial. El Lab añade estilos acotados a `.lab`: fondo blanco, verde de texto existente, naranja `#F2470A` para entrada al test, rojo `#990F19` para acciones y verde `#5F8E0A` para gráficos. El modo oscuro afecta al área de aplicación. Se utiliza el rojo oscuro para texto y botones por contraste; el naranja de marca se reserva para elementos adecuados. No se instala ningún framework, biblioteca gráfica, servicio remoto ni dependencia adicional.

Se conservaron los cambios y documentos preexistentes del usuario, incluidos `docs/crecimiento-2026-11-17.md` y los documentos que ya estaban sin seguimiento. No se editó contenido deportivo personal ni crónicas.

## Inventario operativo

| Área | Funcionalidad real | Límite |
| --- | --- | --- |
| Test | Cinco minutos, velocidad media de otro test continuo, VAM directa, ritmo directo y VAM desde Vpico del protocolo de Cerezuela-Espejo | Cinco minutos exige 5:00; otro test exige confirmación antes de usarlo como referencia; Vpico se restringe al rango observado 18–22 km/h |
| Ajuste | km/h, min:ss/km o cambio porcentual; diferencia absoluta y relativa | El test original permanece independiente; cambiar sus entradas invalida el resultado anterior |
| Ritmos | % VAM, VAM +/− segundos, ritmo, velocidad, distancia/tiempo, distancia personalizada | Conversiones matemáticas, sin recomendaciones automáticas |
| Intensidades | Tabla 40–170 % en pasos de 1, 5 o 10 puntos; deslizador habilitado solo tras introducir un porcentaje | Un extremo matemático no es una intensidad sostenible |
| Pasos | 50 a 5000 m y distancia personalizada | A velocidad constante, sin fatiga ni pausas |
| Cinta | Conversión ritmo ↔ km/h | Sin equivalencia universal de pendiente |
| Umbrales | Entrada independiente de VT1, VT2, LT1, LT2 y MLSS | Los datos son declarados por el usuario, no certificados por la aplicación |
| Zonas | Tres zonas con VT1 y VT2 introducidos; tablas 3 y 4 de Cerezuela-Espejo como referencia poblacional separada; cinco bandas operativas de FC | Las bandas publicadas terminan en R3+; no se inventan R4–R6 ni equivalencias entre modelos |
| VO₂máx | Cooper 12 min, Uth con FC máxima medida, y dato medido declarado; comparación gráfica independiente | Sin promedio entre métodos; Uth exige confirmar su población y edad 21–51; no hay VO₂máx universal a partir de VAM |
| FC | Preferencia por máxima medida, luego histórica, luego referencia manual; Tanaka optativo; reserva, %FCmáx, Karvonen, pico y media relativos | FC pico de test no se promueve a máxima real; FC umbral se conserva sin fabricar zonas no verificadas |
| Recuperación | HRR30/60/90/120/180, descenso relativo, gráfico, objetivo y tiempo observado | Requiere tipo y protocolo/postura; no interpolación, diagnóstico ni clasificación clínica |
| Carga | Session-RPE, ECOs básico por modalidad y ocho intensidades originales, TRIMP por zonas Edwards | Métodos separados; ECOs sin corrección por transición; sin coeficiente HYROX |
| Sesiones | Analizador determinista español; revisión previa; editor visual con tramos, grupos, anidación, repetición, orden y borrado | No interpreta cualquier lenguaje natural; rechaza las partes no reconocidas; máximo cinco niveles y 1000 tramos |
| Resumen de sesión | Duración, carrera, descanso pasivo, distancia, ritmo efectivo y global, pasos en orden, línea temporal y tres zonas si hay umbrales | Recuperación activa cuenta como carrera; no atribuye carga ECOs sin su metodología |
| Velocidad crítica | Tres a diez esfuerzos, regresión distancia-tiempo, CS, D′, R², error residual, residuos y gráfico | Esfuerzos 3–15 min; comprueba coherencia; D′ no se equipara a una reserva fisiológica medida |
| Rendimiento | Tiempos constantes y curva de potencia ajustada a dos marcas recientes introducidas | Proyección exploratoria sin coeficiente prefijado; no VDOT ni garantía de rendimiento |
| HYROX | Acceso al planificador existente con ocho carreras, estaciones y transiciones, categorías, escenarios y exportación | Se reutiliza el flujo operativo; no se ha creado un segundo simulador divergente |
| Histórico | Instantáneas voluntarias, comparación A/B, evolución de umbrales, VO₂máx, FC y CS; comparación HRR con protocolos equivalentes; carga diaria, semanal y mensual | No guarda automáticamente ni sincroniza; la carga necesita fecha de sesión propia; monotonía/strain requieren siete días registrados y dispersión positiva |
| Informes | Texto de entradas y resultados disponibles, JSON con histórico, CSV, copia para análisis, impresión/PDF | El usuario elige qué datos comparte; sin envío directo a asistentes o redes |
| Tarjeta social | PNG descargable sin datos deportivos ni personales | Tarjeta de la herramienta; no tarjeta de resultados con valores optativos |
| Accesibilidad | Etiquetas, controles nativos, foco visible, teclado, regiones de tabla desplazables, modo oscuro y adaptación móvil | Axe automatizado no equivale a certificación WCAG completa |

## Arquitectura y archivos

Todos los nuevos módulos publicados están en `public/assets/tools/`:

- `lab-core.js`: funciones puras, validación, unidades y modelos matemáticos.
- `lab-models.js`: registro de fuentes, protocolo, población, variables, limitaciones y versión; glosario.
- `lab-main.js`: referencia, ajuste, ritmos, pasos, tres zonas y modo de uso.
- `lab-physiology.js`: Cooper, Uth y tablas poblacionales diferenciadas.
- `lab-advanced.js`: frecuencia cardíaca, recuperación, carga y velocidad crítica.
- `lab-session.js`: analizador determinista y evaluación recursiva sin DOM.
- `lab-editor.js` y `lab-session-ui.js`: edición visual, confirmación y visualización de sesiones.
- `lab-race.js`: proyecciones exploratorias desde dos marcas.
- `lab-view.js`: construcción segura del DOM, tablas, métricas, gráficos y descarga.
- `lab-archive.js` y `lab-report.js`: almacenamiento voluntario, comparación, informes y tarjeta.
- `lab-history-model.js` y `lab-history.js`: agrupación temporal, monotonía, strain, curvas por indicador y comparación de recuperación con protocolos equivalentes.
- `lab.css`: estilos aislados, responsive y reglas de impresión.

Página nueva: `content/pages/performance-lab.html`. Enlace añadido a `content/pages/recursos.html`. Integración en `scripts/build.mjs`, con hash de la familia de módulos para invalidar cachés e imports coherentes. El validador reconoce la nueva página como herramienta, conservando todos sus presupuestos. `package.json` añade `check:lab`.

Pruebas: `tests/performance-lab.test.mjs` y `scripts/lab-browser-check.mjs`. No hay datos de pruebas en el HTML o los módulos productivos. Se almacenan exclusivamente en pruebas y `.cache`, fuera de `dist`.

El núcleo puede ampliarse con nuevos módulos de potencia, Erg o fuerza sin duplicar conversiones ni incorporar servicios externos. La familia compartida de hash también incluye las herramientas antiguas, conservando su mecanismo de publicación existente.

## Inventario de ecuaciones

| Cálculo | Implementación / condiciones |
| --- | --- |
| Velocidad | m × 3,6 / s |
| Ritmo | 3600 / km/h, internamente s/km |
| Paso | distancia m / (km/h / 3,6) |
| Porcentaje VAM | VAM × porcentaje / 100 |
| VAM + segundos | 3600 / (ritmo VAM s/km + segundos); exige denominador positivo |
| Ajuste porcentual | VAM original × (1 + cambio / 100) |
| MAS desde Vpico | 0,8348 × Vpico + 2,308, solo con el protocolo y alcance declarados |
| Cooper | 22,351 × km en 12 min − 11,288; duración obligatoria 720 s |
| Uth | 15,3 × FC máxima medida / FC reposo, con alcance explícito |
| Reserva FC | FC máxima − FC reposo |
| Karvonen | FC reposo + fracción × reserva |
| Tanaka | 208 − 0,7 × edad, optativo; no techo individual |
| HRR | FC final − FC en cada tiempo observado |
| Descenso relativo | HRR / FC final × 100 |
| Session-RPE | duración min × RPE 0–10 |
| ECOs básico | suma(minutos × peso original) × factor de modalidad; sin transición |
| Edwards | suma(minutos en banda × peso 1–5) |
| Monotonía y strain | media / desviación poblacional de siete cargas diarias observadas; strain = suma semanal × monotonía; sin resultado si faltan días o SD = 0 |
| Velocidad crítica | mínimos cuadrados de d = CS × t + D′; error residual sqrt(SSE/(n−2)); R² = 1−SSE/SST |
| Proyección de potencia | b = ln(t₂/t₁)/ln(d₂/d₁); t(d) = t₁(d/d₁)^b; ajuste exploratorio a dos puntos |

Redondeo solo al presentar. Se admite coma o punto decimal. Los formatos temporales validan los segundos; se rechazan blancos, divisiones por cero, infinitos, tiempos imposibles e incoherencias entre FC media y pico. Los límites de tamaño y complejidad previenen estructuras excesivas. Los campos opcionales no se convierten en ceros. Los huecos en las bandas publicadas se conservan; no se rellenan con porcentajes de otras fuentes.

## Bibliografía revisada y alcance

La biblioteca integrada enlaza fuentes y evita atribuir fórmulas de calculadoras de terceros. La revisión ha permitido implementar los métodos del inventario; no constituye una revisión sistemática exhaustiva de toda la literatura solicitada.

- [Berthon et al., 1997: test de cinco minutos](https://doi.org/10.1007/s004210050153). Base del protocolo; velocidad media como estimación dependiente de ejecución.
- [Dabonneville et al., 2003: repetibilidad del test](https://pubmed.ncbi.nlm.nih.gov/12527963/). Referencia adicional sobre repetibilidad.
- [Cerezuela-Espejo, Courel-Ibáñez, Morán-Navarro, Martínez-Cava y Pallarés, 2018](https://doi.org/10.3389/fphys.2018.01320). Se revisaron las tablas originales; se distinguen los IC del grupo de la predicción individual y los distintos eventos.
- [Billat y Koralsztein, 1996](https://doi.org/10.2165/00007256-199622020-00004). Contexto de vVO₂máx; no justifica un factor universal de conversión.
- [Cooper, 1968](https://doi.org/10.1001/jama.1968.03140030033008) y [análisis teórico de la ecuación, 2021](https://doi.org/10.1016/j.bspc.2021.102885). Se distingue el origen del test de la comprobación de la ecuación; no se inventa SEE individual.
- [Uth et al., 2004](https://doi.org/10.1007/s00421-003-0988-y), texto completo en el repositorio de los autores. Se conserva el alcance del método y su error publicado.
- [Karvonen, Kentala y Mustala, 1957](https://pubmed.ncbi.nlm.nih.gov/13470504/). Conversión de reserva, sin atribuir bandas modernas al artículo original.
- [Tanaka, Monahan y Seals, 2001](https://doi.org/10.1016/S0735-1097(00)01054-8). Estimación poblacional de FC máxima.
- [Borg, 1982](https://pubmed.ncbi.nlm.nih.gov/7154893/). No se intercambian Borg 6–20 y RPE 0–10.
- [Foster, 1998: monotonía y strain](https://pubmed.ncbi.nlm.nih.gov/9662690/). Registro observacional; la herramienta no implementa umbrales clínicos ni alertas de lesión.
- [Foster et al., 2001](https://pubmed.ncbi.nlm.nih.gov/11708692/). Session-RPE.
- [Cejuela-Anta y Esteve-Lanao, 2011](https://doi.org/10.4100/jhse.2011.62.03). Se verificaron tabla 2, factores por modalidad y alcance del modelo básico; no se aplica una corrección de transición no reproducida.
- Edwards, 1993, The Heart Rate Monitor Book. Se identifica como TRIMP por bandas, no Banister.
- [Galbraith et al., 2011](https://kar.kent.ac.uk/29227/). Regresión distancia-tiempo, protocolo y límites de reproducibilidad.
- [Reglamentos oficiales HYROX](https://hyrox.com/rulebook/) y [Singles 2026/27](https://maintain.hyrox.com/rulebooks/HYROX_RulebookSingles_EN.pdf). Se confirmó la estructura de ocho carreras y estaciones; las categorías y cargas se consultan en el planificador y biblioteca existentes.

Jack Daniels/VDOT, protocolos alternativos de VO₂máx y variantes Banister permanecen sin implementación. No se atribuye el ajuste de potencia exploratorio a una versión concreta de Riegel: su exponente se estima matemáticamente de las dos marcas, sin constante precargada.

## Auditoría de privacidad y seguridad

Comprobado en código y navegador: sin cuenta, `fetch`, telemetría de valores, almacenamiento automático o parámetros deportivos en URL. `analyticsId` y `adsenseId` están vacíos; también queda excluido Metricool mediante la lógica existente. El consentimiento genérico de la web no activa rastreadores en esta herramienta.

La clave específica `viveconuve.performance-lab.v1` se escribe para guardar o eliminar registros mediante acciones explícitas. Las instantáneas no se restauran automáticamente al abrir la página. Borrado del Lab elimina esa clave y limpia sus campos; respeta los archivos de otras herramientas. JSON incluye el histórico voluntariamente guardado. CSV neutraliza celdas que empiezan por caracteres de fórmula; informes y notas se crean con `textContent`, sin interpretar HTML del usuario. Hay límites de tamaño y controles de error para almacenamiento bloqueado.

Fuentes jurídicas consultadas: [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/), [LOPDGDD](https://www.boe.es/eli/es/lo/2018/12/05/3/) y [guía de cookies AEPD](https://www.aepd.es/guias/guia-cookies.pdf). El almacenamiento del terminal también merece información y control; no se trata como ajeno a la privacidad por ser local. La interfaz informa su finalidad y permite activarlo mediante una acción expresa.

Límites: localStorage no está cifrado ni separado por cuentas. Quien tenga acceso al mismo perfil del navegador puede abrirlo. Los archivos descargados o copiados ya están bajo el control del usuario; borrar el Lab no los elimina. El servidor de alojamiento puede registrar visitas y direcciones IP, aunque no recibe los campos del formulario. No se afirma una certificación jurídica integral. Antes de añadir sincronización, cuentas, analítica o integraciones se requiere revisar responsables, finalidades, bases jurídicas y, en su caso, tratamiento de datos de salud.

## Auditoría SEO y competencia

Página propia indexable en HTML estático; title y description específicos, un H1, canonical, Open Graph e imagen existente, WebApplication y BreadcrumbList. El sitemap incorpora automáticamente la ruta. Enlace desde Recursos y enlaces hacia entrenamiento, recuperación, guía después de los 50, planificador y estaciones. No se crean múltiples páginas con el mismo formulario ni contenido escaso; la biblioteca y preguntas frecuentes se renderizan en HTML. No se usa marcado FAQ con promesas de resultados enriquecidos.

Intenciones trabajadas: calculadora VAM, test VAM cinco minutos, ritmos VAM más segundos, calculadora Karvonen, ECOs y velocidad crítica. VO₂máx y HYROX aparecen con contexto y enlaces a sus módulos. No se dispone de un estudio de volúmenes o dificultad de pago ni datos nuevos de Search Console: no se inventan cifras ni previsiones de tráfico.

Comparación cualitativa de herramientas encontradas: [TrainerStudio](https://www.trainerstudio.es/es/herramientas/test-vam), [KilyoCoach](https://www.kilyocoach.com/es/herramientas/calculadora-vam), [AgonCalc](https://www.agoncalc.it/en/mas-field/) y [Tempocito](https://tempocito.com/es/series-segun-vam). Son referencias funcionales para test, porcentajes y series. La oportunidad elegida es unir ajuste independiente, VAM + segundos, interpretación revisable de sesiones, protocolos diferenciados e histórico voluntario. No se presenta esta revisión como una auditoría exhaustiva de sus productos ni se afirma que carezcan de una función no inspeccionada.

No se ha comprobado indexación real de la URL nueva porque no está publicada. Las métricas de campo de Core Web Vitals y la atribución orgánica deben revisarse tras una eventual publicación; no se equiparan tiempos de localhost a resultados de producción.

## Comprobaciones y evidencias

- `npm run check`: 62 pruebas pasan; 49 páginas y enlaces, metadatos, scripts, imágenes y presupuestos validados.
- `npm run format:check`: correcto.
- `npm run check:lab`: escenarios 390, 768 y 1440 px, estado vacío, operaciones, error de duración, ajuste independiente, sesión de 25 tramos, FC/Karvonen, recuperación, modelos VO₂máx, bandas publicadas, proyección, almacenamiento, apertura, comparación, borrado y exportaciones. Incluye cero peticiones externas y Axe sin incidencias en los estados ejecutados.
- `npm run check:hybrid`: regresión del planificador, categorías, guardado, comparaciones, impresión y restricciones de almacenamiento.
- `npm run check:browser`: regresión general de navegación, contenido, teclado, formularios interceptados y diseño, en móvil y escritorio.

Capturas y resultados técnicos en `.cache/performance-lab/`: `empty-390.png`, `empty-768.png`, `empty-1440.png`, `calculated-*.png`, `checks.json` y exportaciones sintéticas. Estos archivos no se publican. El navegador automatizado utiliza exclusivamente datos ficticios. El control de PDF comprueba la generación de un archivo válido; no sustituye la revisión visual completa de todos los informes que un usuario pueda producir.

### Accesibilidad

Etiquetas nativas y nombres accesibles explícitos en el editor, controles de al menos 46 px, foco visible, teclado y ausencia de desbordamiento general. Axe se ejecutó en modo rápido claro y modo avanzado oscuro en los tres tamaños. No es una certificación manual completa de WCAG.

### Rendimiento

Los módulos individuales se mantienen bajo el presupuesto existente de 12 kB JavaScript; CSS bajo 50 kB y HTML bajo 65 kB. No hay nuevas dependencias. Se registran tiempos locales de navegación y transferencias, sin afirmar un resultado Lighthouse o Core Web Vitals no medido. Las capturas se revisan para comprobar legibilidad y disposición. Axe es una comprobación automatizada, no una certificación WCAG 2.2 AA: queda pendiente evaluación manual exhaustiva con lectores de pantalla y diversidad de usuarios.

## Mantenimiento y pendientes

1. Para editar: modificar fuentes, no `dist`. Mantener cálculos puros en `lab-core.js` y protocolos en el registro científico. Reproducir primero la ecuación original y después añadir pruebas con datos sintéticos.
2. Ejecutar `npm run check`, `npm run format:check`, `npm run check:lab` y las regresiones pertinentes al modificar integración o herramientas compartidas.
3. Antes de publicar: revisar la experiencia en móvil/escritorio y aprobar el texto y límites. No hacer push a main hasta obtener esa aprobación.
4. Antes de ampliar almacenamiento: versionar y migrar la clave; no cargar automáticamente datos de otro módulo. Incorporar importación solo con esquema, límites y confirmación de los datos recuperados.
5. Prioridades posteriores: protocolos adicionales contrastados de VO₂máx y referencia por edad/sexo; reproducción de R4–R6 y VDOT con derechos de uso; Banister y corrección ECOs por transición; agenda editable de cargas y comparación avanzada de semanas completas; enriquecimiento del informe y tarjetas con inclusión voluntaria de resultados.
6. El histórico compara referencias, CS y valores medidos declarados, presenta curvas por indicador y compara HRR cuando coinciden tipo y protocolo. La carga se agrupa por fechas de sesión, sin interpretar ausencias como descansos. Quedan por ampliar la edición individual de registros y la comparación de protocolos con metadatos estructurados, más allá de la coincidencia del texto declarado.
7. El editor de sesiones cubre tiempo, distancia, intensidad por VAM/ritmo, repeticiones y grupos; no calcula distancia a partir de una FC objetivo aislada ni convierte automáticamente zonas científicamente incompatibles. Etiquetas funcionales adicionales y formatos nuevos del analizador se pueden añadir sin API de pago.
8. Revisar periódicamente bibliografía y reglamentos. No inferir alertas clínicas o riesgo de lesión de las métricas de carga.

La aplicación es utilizable y comprobable en local. Los puntos anteriores impiden presentar esta entrega como el cumplimiento íntegro de los quince módulos avanzados del encargo, o como una plataforma clínicamente validada.
