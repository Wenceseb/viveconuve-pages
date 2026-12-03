export const extraModels = [
  {
    id: 'nes',
    author: 'Nes, Janszky, Wisløff, Støylen y Karlsen',
    year: 2013,
    title: 'Age-predicted maximal heart rate in healthy subjects: The HUNT fitness study',
    url: 'https://pubmed.ncbi.nlm.nih.gov/22376273/',
    variables: 'Edad en años',
    units: 'lpm',
    protocol: 'Ecuación poblacional derivada de pruebas máximas',
    population: 'Adultos sanos del estudio HUNT',
    formula: 'FCmáx = 211 − 0,64 × edad',
    limitations:
      'SEE publicado 10,8 lpm; no es un techo individual. La máxima medida conserva prioridad. Alcance operativo aquí 20–81 años.',
    version: '1.0',
  },
  {
    id: 'pallares-2012',
    author: 'Jesús G. Pallarés y Ricardo Morán-Navarro',
    year: 2012,
    title: 'Propuesta metodológica para el entrenamiento de la resistencia cardiorrespiratoria',
    url: 'https://activitysport.wordpress.com/wp-content/uploads/2012/11/resistencia_2012_jsportshealthres_gpallares_metod_ento_resist.pdf',
    variables: 'VAM y, opcionalmente, FC máxima',
    units: '% VAM, km/h y s/km; FC en lpm',
    protocol: 'Propuesta metodológica; tablas 1 y 2',
    population:
      'Entrenamiento de resistencia; revisión, no validación individual en usuarios de la web',
    formula:
      'Ocho intensidades originales R0, R1, R2, R3, R3+, R4, R5 y R6, con columna propia de %VAM',
    limitations:
      'Se mantienen los huecos publicados y R3+ como punto 100 %. RPE no especificado. R6 requiere contexto de velocidad máxima; no basta con superar un porcentaje de VAM.',
    version: '1.0',
  },
  {
    id: 'vdot',
    author: 'Jack Daniels y Jimmy Gilbert',
    year: 1979,
    title: 'Oxygen Power: Performance Tables for Distance Runners',
    url: 'https://www.vivamarathon.com/OxygenPower.htm',
    variables: 'Distancia (m), duración (min), velocidad (m/min)',
    units: 'VDOT, índice de rendimiento',
    protocol: 'Ecuaciones de los apéndices A y B; equivalencias entre 1500 m y maratón',
    population:
      'Corredores estudiados por los autores; n y error individual no especificados en los apéndices consultados',
    formula:
      'O₂ = −4,60 + 0,182258v + 0,000104v²; fracción = 0,8 + 0,1894393e^(−0,012778t) + 0,2989558e^(−0,1932605t); VDOT = O₂ / fracción',
    limitations:
      'No es VO₂máx medido. Las equivalencias suponen preparación adecuada en ambas distancias y condiciones comparables. Sin extrapolación a ultradistancia ni tabla de percentiles inventada.',
    version: '1.0',
  },
  {
    id: 'riegel',
    author: 'Peter S. Riegel',
    year: 1981,
    title: 'Athletic Records and Human Endurance',
    url: 'https://www.rrtc.net/Articles/ARHE.pdf',
    variables: 'Dos pares distancia-tiempo del usuario',
    units: 'Distancia y tiempo coherentes; exponente adimensional',
    protocol: 'Modelo potencia; el exponente de esta aplicación se ajusta a dos marcas',
    population:
      'El artículo modeló récords deportivos; no valida predicciones individuales de los usuarios',
    formula: 't = a × distancia^b; aquí b = ln(t₂/t₁) / ln(d₂/d₁)',
    limitations:
      'No se usa 1,06 como constante universal. Dos marcas no permiten estimar un intervalo estadístico fiable ni garantizan resistencia en maratón.',
    version: '1.0',
  },
  {
    id: 'banister',
    author: 'Banister; ecuaciones reproducidas por Iwasaki, Zhang, Zuckerman y Levine',
    year: 2003,
    title: 'Dose-response relationship of the cardiovascular adaptation to endurance training',
    url: 'https://doi.org/10.1152/japplphysiol.00482.2003',
    variables: 'Duración (min), FC media, de reposo y máxima medida; coeficientes elegidos',
    units: 'UA TRIMP',
    protocol: 'Fracción de reserva y ponderación exponencial',
    population: 'Coeficientes poblacionales masculinos o femeninos; no ajustados individualmente',
    formula:
      'TRIMP = min × r × a × e^(b×r), r = (FCmedia−FCreposo)/(FCmáx−FCreposo); (a,b) = (0,64;1,92) o (0,86;1,67)',
    limitations:
      'La FC media oculta intervalos. No intercambiable con otros métodos de carga. La fuente de 2003 reproduce las ecuaciones explícitamente; no se atribuye una nueva validación al sitio.',
    version: '1.0',
  },
  {
    id: 'friel',
    author: 'Joe Friel',
    year: 2009,
    title: 'Quick Guide to Setting Zones · Running heart rate',
    url: 'https://www.trainingpeaks.com/learn/articles/joe-friel-s-quick-guide-to-setting-zones/',
    variables: 'FC umbral de carrera conocida o estimada con protocolo específico',
    units: 'lpm y %FC umbral',
    protocol:
      'Propuesta de entrenador; test 30 min y media de últimos 20 min para aproximar FC umbral',
    population: 'Aplicación práctica a corredores; no es una ecuación de diagnóstico',
    formula:
      'Bandas Z1 <85, Z2 85–89, Z3 90–94, Z4 95–99, Z5a 100–102, Z5b 103–106, Z5c >106 %FC umbral',
    limitations:
      'No equivale a %FCmáx o %reserva. No identifica automáticamente VT2, MLSS o un umbral de laboratorio. No se asigna un error no publicado.',
    version: '1.0',
  },
];
