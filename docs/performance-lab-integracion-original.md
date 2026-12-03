# Performance Lab: integración del original · 3 de diciembre de 2026

Corrección posterior: el test muestra FC media y pico registrados aunque falte una referencia máxima. La autorización voluntaria para usar el pico provisional se sitúa junto a los datos básicos y los mensajes explican los requisitos de porcentajes y Karvonen. La prescripción del test utiliza su propia referencia cardíaca, evitando arrastrar campos anteriores de Inicio; al volver, los campos de Inicio reflejan esa referencia. Se añade regresión del flujo pico/media sin referencia, consentimiento provisional, reposo y referencia explícita.

## Revisión integral posterior

Audio móvil: activación explícita desde el toque del usuario, comprobación del estado tras `resume()`, dos pulsos de confirmación y prueba independiente del cronómetro. Los errores y el bloqueo de activación se muestran sin detener los avisos visuales; la espera está limitada a tres segundos. Pruebas del generador de audio y del cronómetro con audio bloqueado añadidas. Técnica acorde con las [recomendaciones de Web Audio de MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices). La escucha física en el teléfono del usuario requiere su confirmación. El aviso al guardar ahora indica expresamente que los tests se conservan en Evolución dentro de ese navegador y ofrece descarga para las sesiones temporales.

Se amplía `check:lab` con recorridos completos de perfil, los once protocolos de campo, zonas personalizadas, ritmo por umbral/zona, exportación de series, ECOs/sRPE/descanso, HYROX, comparación de evaluaciones, copia/restauración y cronómetro con reloj simulado. Todos usan datos sintéticos y comprueban resultados y persistencia, además de abrir las pantallas.

Incidencias corregidas: validación explícita de la fuente cardíaca en Perfil para evitar descartar silenciosamente la máxima; limpieza de referencias temporales al cambiar perfil o restaurar copia; inclusión de la sesión construida en los informes de series; exportación de HYROX inmediatamente después de guardar y tras recargar; rechazo de archivos de copia con registros incompletos o fechas inválidas. La impresión permite envolver las columnas y utiliza página apaisada; se comprueba que la tabla completa no desborde su contenedor en modo impresión.

La suite Node pasa a 88 pruebas. La revisión de navegador mantiene 390/768/1440 px, ambos temas, copias, cuatro formatos deportivos, exportaciones y caché sin conexión. Esto aporta cobertura de los casos comprobados; no constituye una garantía de ausencia universal de errores ni certifica sonido o suspensión en cada dispositivo físico.

La aplicación de `/performance-lab.html` utiliza el motor del ZIP facilitado por el propietario. El archivo original y su extracción permanecen fuera del repositorio. La página anterior se sustituye: existe una sola aplicación, sin iframe ni dependencia de Netlify.

## Comparación funcional

| Área del original | Integración | Mejora o diferencia |
| --- | --- | --- |
| Motor de velocidad, ritmo, test máximo de 300 s y VO₂máx de campo | `pl-engine.js`, reutilizado | Mismas fórmulas y condiciones del original; el VO₂máx permanece vinculado al test original, nunca a la VAM ajustada |
| VT1, MLSS, VT2 en Evolución | Conservados y disponibles en Inicio y en el test sin guardar | Velocidades, ritmos, punto medio orientativo, FC y reserva, significado y aplicaciones |
| Pallarés R0–R6 y Cerezuela R0–R3+ | `pl-zones.js`, reutilizado íntegramente | Selector y tabla única de prescripción; porcentajes propios de cada método, sin rellenar huecos |
| Entrada mediante test | Formulario original completo | Entrada directa por km/h o min:ss/km y ajuste independiente de la VAM de trabajo |
| FC media, pico, último minuto, histórica, referencia, reposo y final | Conservados | Referencia configurable en el propio test y resultados cardíacos visibles antes de guardar |
| Recuperación a 30, 60, 90, 120, 180 y 300 s; tiempos hasta FC objetivo | Conservados | Diferencias absolutas y porcentuales; cronómetro y avisos originales |
| Ritmos por velocidad, segundos/km, %VAM, %umbral o zona personalizada/científica | Conservados | Min:ss/km, VAM ± segundos, conversión inversa a %VAM, cinta y duración personalizada |
| Constructor de series e intervalos | Conservado | Parciales independientes del formulario de sesión; se conservan bloques editables y texto estructurado de la web anterior |
| Tests funcional de 30 min, Cooper, habla, deriva, marcas de carrera y velocidad crítica/D′ | Conservados | Parámetros fijos del protocolo informativos; entradas del usuario vacías |
| Laboratorio, lactato y zonas personalizadas | Conservados | Mediciones declaradas visibles por separado y con prioridad sobre referencias poblacionales |
| ECOs y session-RPE | Conservados | Días de descanso expresos, monotonía y strain solo con siete días observados; sin fabricar ceros |
| FIT, TCX, GPX y CSV; gráficos, intervalos y bytes originales | `pl-import.js`, reutilizado | Selección explícita de archivos locales; intervalos enviados al mismo formulario de test |
| Simulador HYROX, escenarios y simulacros guardados | Conservados | Sin objetivos personales precargados; dobles y relevos siguen disponibles en el planificador de la web |
| Historial, evolución, comparación e informes | Conservados | Sin modificar los tests al ajustar la VAM; copias locales de las herramientas complementarias |
| JSON, CSV, texto, impresión/PDF, PNG y copias de seguridad | Conservados | Copias compatibles con esquema original y validación reforzada de archivos |
| Perfil e IndexedDB | Conservados | Perfil totalmente vacío; modo temporal si IndexedDB está bloqueado, con aviso visible |
| Offline | Adaptado | Service worker limitado a `/performance-lab.html`; precarga recursos estáticos, sin controlar el resto del sitio |
| VDOT, modelo potencia de dos marcas, Cooper/Uth, Friel, Karvonen, Tanaka/Nes y cargas adicionales de la web anterior | Conservados en Más herramientas | Comparten la VAM de trabajo; modelos y límites identificados, sin una segunda calculadora |

## Fórmulas y fuentes contrastadas

- Velocidad: `3,6 × distancia_m / segundos`; ritmo: `3600 / km/h`. Se redondea únicamente al presentar.
- VAM de campo: únicamente 300 segundos y confirmación de esfuerzo máximo. Otro registro produce velocidad media.
- VO₂máx de campo: `1,353 + 3,163v + 0,0122586v²`, v en km/h. Ecuación de Léger–Mercier empleada explícitamente en [Berthon et al., 1997](https://paulogentil.com/pdf/A%205-min%20running%20field%20test%20as%20a%20measurement%20of%20maximal%20aerobic%20velocity.pdf). Muestra de 48 hombres; rango de velocidades de cinco minutos observado 11,7–20,9 km/h. Fuera se identifica extrapolación. No se convierte el sesgo medio del grupo en un error individual del 5 %.
- VT1 59–65 %, MLSS 72–74 % y VT2 84–87 % VAM: [Cerezuela-Espejo et al., 2018, tabla 3](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2018.01320/full). Son IC del 95 % de medias del grupo, no bandas individuales garantizadas. Se conserva el punto medio como orientación, sin llamarlo umbral medido. La tabla 4 conserva las zonas propias de este autor.
- FC máxima y reserva utilizan porcentajes publicados propios, no una transformación del porcentaje de VAM. La reserva de VT2 81–98 % se reproduce como está impresa en tabla 3, sin corregirla por conjetura. Sin FC suficiente, la celda permanece vacía y los ritmos siguen funcionando.
- [Pallarés y Morán-Navarro, 2012, tablas 1 y 2](https://activitysport.wordpress.com/wp-content/uploads/2012/11/resistencia_2012_jsportshealthres_gpallares_metod_ento_resist.pdf): límites abiertos, huecos, punto R3+ al 100 %, ausencia de FC supramáxima y de Borg preservados.
- FC de laboratorio conserva prioridad frente a referencias históricas y provisionales. La FC media describe intensidad y nunca establece artificialmente una máxima. Las mediciones individuales permanecen diferenciadas de estimaciones.

## Privacidad y compatibilidad

`blank()` no contiene datos del propietario, competición, objetivos, resultados, FC ni valores antropométricos. Los formularios de entrenamiento y fecha empiezan vacíos; las constantes de protocolos se explican sin registrarlas como resultados. Los ensayos emplean exclusivamente datos sintéticos. Se ha revisado el código nuevo para excluir nombres, edades y registros personales del ZIP.

Los datos deportivos se procesan en el navegador. La página excluye analítica y publicidad, incluso cuando hay consentimiento de otras páginas. Guardar o importar requiere una acción del usuario; cambiar la apariencia guarda esa preferencia. Importar una actividad conserva sus bytes originales localmente, que pueden incluir ubicación; esto se incluye también en la copia descargada voluntariamente.

La base IndexedDB y el esquema 1 del original se conservan. Se admiten campos adicionales `extras` para instantáneas de herramientas. No se borra ni transforma silenciosamente el histórico de la calculadora anterior: se conserva su clave de almacenamiento y, si existe, se ofrece descargarla. Los datos de otro origen, como Netlify, requieren exportar allí su copia e importarla en ViveConUve.

La arquitectura mantiene el archivo principal original para facilitar la comparación. Excepciones de presupuesto explícitas: 80 kB para `pl-app`, 20 kB para el decodificador y la plantilla complementaria; los restantes módulos conservan 12 kB. Solo se carga el nuevo punto de entrada.

## Validación y límites reales

- Las 15 comprobaciones originales se mantienen: 13 del motor/importación y 2 de almacenamiento/offline adaptadas a esta arquitectura. Se amplían con comprobaciones de VAM manual, ajustes, umbrales, FC, datos vacíos y reserva, además de la suite preexistente de modelos.
- Las pruebas de navegador cubren 390, 768 y 1440 px, temas claro/oscuro, WCAG AA automatizado, ausencia de desbordamiento de página, formularios vacíos, cálculo sin guardar, ajustes, test e historial, series, importación local, exportación y funcionamiento offline real del navegador.
- No se afirma que estas estimaciones midan umbrales individuales ni que una VAM aislada prediga HYROX o rendimiento en maratón.
- FIT admite los campos implementados y ensayados; archivos particulares y campos de desarrollador no cuentan con compatibilidad universal. La selección de intervalos rechaza pausas y discontinuidades según las reglas del original.
- El cronómetro necesita la pestaña activa. Sonido, suspensión de pantalla, instalación PWA y modo avión en cada modelo físico de teléfono requieren comprobación de dispositivo; las pruebas de navegador no certifican ese comportamiento.
- Sin conexión se requiere una primera carga correcta. El resto de la web y los enlaces externos requieren red. No se promete instalación PWA universal.
- El almacenamiento puede perderse al limpiar el navegador. La copia se descarga voluntariamente y la restauración solicita reemplazo explícito. Máximo de archivo deportivo: 12 MiB; copia JSON: 64 MiB. No hay sincronización ni cuenta.
