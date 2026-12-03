# Mejoras de uso diario · 3 de diciembre de 2026

Petición: resumen al abrir, guardado comprensible, comparación útil y recuperación a pantalla completa.

| Mejora | Comportamiento |
| --- | --- |
| Resumen inicial | Muestra el último test y su fecha, su VAM estimada o velocidad media, y la VAM de trabajo actual. Accesos al informe, zonas e historial. Un estado vacío explica cómo empezar. |
| Referencia para próximas visitas | Se conserva únicamente al pulsar Guardar referencia. Mantiene separado el original del ajuste y no altera tests históricos. Si está ligada a un test, su VO₂máx sigue correspondiendo al original. Se incluye en la copia de seguridad; las copias anteriores siguen siendo compatibles. |
| Guardado claro | El informe indica que el test está en ese dispositivo/navegador y ofrece Ver mi historial y Descargar copia de mis datos. Si el almacenamiento está bloqueado, se identifica expresamente la sesión temporal. |
| Comparación | Destaca diferencias de VAM, FC media y recuperación a 60 s. Identifica ritmo similar o distinto y muestra duración, superficie, sensor, temperatura, desnivel, recuperación y postura como coincidentes, diferentes o sin datos. Seleccionar el mismo registro genera una indicación. No clasifica automáticamente los cambios como mejoras clínicas. |
| Recuperación ampliada | Diálogo que ocupa el área del navegador, con cronómetro grande, próximo aviso, controles de sonido y campos táctiles mayores. Reutiliza los mismos nodos y el mismo cronómetro del test: no crea una segunda sesión ni duplica datos. Se cierra con Volver al test o Escape y devuelve el foco. La captura de FC permanece dentro del formulario al abrir y cerrar. |

No se garantiza funcionamiento con pantalla bloqueada ni se ocultan necesariamente los controles del navegador móvil. Los datos permanecen locales; no se añade cuenta ni sincronización. La copia JSON es la vía para trasladarlos o conservarlos fuera del navegador.

Validación: pruebas de diferencias y condiciones ausentes, restauración de la referencia sin alterar el original ni fabricar VO₂máx, persistencia tras recarga, diálogo a 390/768/1440 px, accesibilidad automatizada, conservación de entradas de FC y próximo aviso con reloj simulado. Se mantienen los recorridos completos de perfil, once protocolos, historial, importación, informes, copias, carga e HYROX.
