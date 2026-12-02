/* CaféSync · datos de ejemplo de la demostración.
   Los nombres de productores, parcelas, cooperativa y técnico coinciden con los
   mockups de Figma (W-01 a W-09, MA-01 a MA-11, MT-01 a MT-05).
   Las fechas se calculan respecto al momento en que se abre la página. */
(function () {
  'use strict';

  var HORA = 3600 * 1000;
  var DIA = 24 * HORA;
  function hace(ms) { return new Date(Date.now() - ms).toISOString(); }

  /* Umbrales de riesgo para la roya amarilla. Hemileia vastatrix necesita agua
     libre sobre la hoja y temperaturas moderadas (Talhinhas et al., 2017);
     se usa la humedad relativa como aproximación. */
  var UMBRALES = {
    altoHumedad: 90, medioHumedad: 85, tempMin: 18, tempMax: 28,
    cambioHumedad: 15, cambioTemp: 4,
    horasSinMedicion: 24, diasDesactualizada: 7
  };

  var CATALOGO = {
    roya: {
      nombre: 'Roya amarilla', cientifico: 'Hemileia vastatrix',
      descripcion: 'Es un hongo que forma un polvillo naranja debajo de la hoja. Con mucha humedad se pasa rápido a otras plantas y hace caer las hojas.',
      sintomas: ['Manchas amarillas que luego se vuelven naranjas, sobre todo por debajo de la hoja.', 'Polvillo naranja que se queda en los dedos al tocar la mancha.', 'Caída de hojas antes de tiempo.'],
      causas: ['Lluvias frecuentes y mucha humedad sobre las hojas.', 'Temperaturas templadas, entre 18 y 28 °C.', 'Plantas debilitadas o con poca nutrición.'],
      danio: 'Si no se controla, la planta se queda sin hojas, el grano no madura bien y baja la cosecha y la calidad de la taza.',
      referencia: 'assets/img/ref-roya.svg',
      referenciaAlt: 'Ilustración de referencia: envés de una hoja de café con manchas circulares naranjas y polvillo'
    },
    mancha_hierro: { nombre: 'Mancha de hierro', cientifico: 'Cercospora coffeicola', descripcion: null },
    ojo_gallo: { nombre: 'Ojo de gallo', cientifico: 'Mycena citricolor', descripcion: null },
    broca: { nombre: 'Broca del café', cientifico: 'Hypothenemus hampei', descripcion: null },
    antracnosis: { nombre: 'Antracnosis', cientifico: 'Colletotrichum spp.', descripcion: null }
  };

  var RECOMENDACIONES = {
    alto: {
      urgencia: 'Inmediata',
      pasos: [
        'Separa y marca las plantas afectadas. Evita pasar de esta zona a otras sin limpiar herramientas.',
        'Retira las hojas muy dañadas y recógelas del suelo para que no sigan contagiando.',
        'Consulta el producto con un técnico: pregúntale qué fungicida, en qué dosis y en qué momento usarlo en tu zona.',
        'Vuelve a tomar una foto en 7 días para comparar si el problema baja o sube.'
      ]
    },
    medio: {
      urgencia: 'Próxima (en los siguientes 3 días)',
      pasos: [
        'Revisa por debajo las hojas de las plantas cercanas.',
        'Vigila la zona al menos una vez por semana.',
        'Toma una nueva foto en 3 días para ver si las manchas crecen.',
        'Consulta con tu técnico en su próxima visita.'
      ]
    },
    bajo: {
      urgencia: 'Monitoreo',
      pasos: [
        'Mantén la planta en observación durante tus recorridos.',
        'Vuelve a tomar una foto si aparecen manchas nuevas.'
      ]
    },
    incierto: {
      urgencia: 'Consulta a un técnico',
      pasos: [
        'No pudimos identificar el problema con seguridad.',
        'Toma otra foto de cerca, con luz de día, por el envés de la hoja.',
        'Muestra la planta a tu técnico o a la cooperativa antes de aplicar cualquier producto.'
      ]
    }
  };

  var USUARIOS = {
    agricultor: 'Rosa Cárdenas Huamán',
    tecnico: 'Nicolás Tacayama',
    cooperativa: 'Ana Torres · Coordinadora'
  };

  var PRODUCTORES = [
    { id: 'pr1', nombre: 'Rosa Cárdenas Huamán', telefono: '987 654 214', zona: 'San Ignacio', ubicacion: 'San Ignacio, Cajamarca', afiliadoDesde: '2019' },
    { id: 'pr2', nombre: 'Julio Quispe', telefono: '965 112 870', zona: 'Jaén', ubicacion: 'Jaén, Cajamarca', afiliadoDesde: '2021' },
    { id: 'pr3', nombre: 'Teodoro Huamán', telefono: '944 330 113', zona: 'Moyobamba', ubicacion: 'Moyobamba, San Martín', afiliadoDesde: '2018' },
    { id: 'pr4', nombre: 'Pedro Llontop', telefono: '951 207 884', zona: 'Jaén', ubicacion: 'Jaén, Cajamarca', afiliadoDesde: '2022' },
    { id: 'pr5', nombre: 'Lucía Fernández', telefono: '938 004 502', zona: 'Jaén', ubicacion: 'Jaén, Cajamarca', afiliadoDesde: '2023' }
  ];

  /* Serie de lecturas generada de forma determinista alrededor de la lectura actual */
  function rnd(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function serie(seed, temp, hum, puntos, pasoMs, finMs, tendenciaHum) {
    var r = rnd(seed), out = [];
    for (var i = puntos - 1; i >= 0; i--) {
      var f = i / Math.max(1, puntos - 1);
      out.push({
        fecha: hace(finMs + i * pasoMs),
        temp: Math.round((temp + (r() - 0.5) * 2.4 - f * 0.6) * 10) / 10,
        hum: Math.max(40, Math.min(100, Math.round(hum - f * tendenciaHum + (r() - 0.5) * 4)))
      });
    }
    out[out.length - 1].temp = temp; out[out.length - 1].hum = hum;
    return out;
  }
  function sensor(seed, t, h, msAtras, tendencia) {
    return {
      lectura: { temp: t, hum: h, fecha: hace(msAtras) },
      serie24: serie(seed, t, h, 24, HORA, msAtras, tendencia / 3),
      serie14: serie(seed + 7, t, h, 14, DIA, msAtras, tendencia)
    };
  }
  function foto(tipo, ms, nota) { return { id: 'f' + Math.round(ms / 1000) + tipo, src: 'sample:' + tipo, fecha: hace(ms), nota: nota }; }

  function parcela(base, s) {
    var p = base;
    p.lectura = s ? s.lectura : null;
    p.lecturaAnterior = s ? s.serie24[s.serie24.length - 2] : null;
    p.serie24 = s ? s.serie24 : [];
    p.serie14 = s ? s.serie14 : [];
    ['alertas', 'historial', 'acciones', 'fotos', 'recomendaciones', 'actualizaciones'].forEach(function (k) { if (!p[k]) p[k] = []; });
    return p;
  }

  function crearDatos() {
    return {
      productores: JSON.parse(JSON.stringify(PRODUCTORES)),
      ajustes: { avisoRiesgoAlto: true },
      parcelas: [
        parcela({
          id: 'pa1', nombre: 'San José · Lote 3', corto: 'Lote 3', productorId: 'pr1', zona: 'San Ignacio', hectareas: 0.5, sensorId: 'S-014', variedad: 'Catimor',
          tecnico: true, ubicacion: { x: 70, y: 28 }, actualizada: hace(1 * HORA),
          alertas: [
            { id: 'al1', tipo: 'Posible roya', origen: 'Foto', riesgo: 'alto', estado: 'nueva', fecha: hace(26 * HORA),
              zona: { x: 68, y: 36, r: 14, nombre: 'Zona B' },
              registros: [
                { fecha: hace(9 * DIA), riesgo: 'bajo', valor: 4, nota: 'Pocas manchas en 2 plantas' },
                { fecha: hace(4 * DIA), riesgo: 'medio', valor: 12, nota: 'Manchas en 6 plantas de la misma fila' },
                { fecha: hace(26 * HORA), riesgo: 'alto', valor: 30, nota: 'Foto del productor · 87 % de coincidencia' }
              ], observaciones: [] },
            { id: 'al2', tipo: 'Humedad sobre umbral', origen: 'Sensor', riesgo: 'medio', estado: 'nueva', fecha: hace(3 * DIA),
              zona: null,
              registros: [
                { fecha: hace(3 * DIA), riesgo: 'medio', valor: 86, nota: 'Humedad de 86 %' },
                { fecha: hace(2 * DIA), riesgo: 'medio', valor: 89, nota: 'Humedad de 89 %' },
                { fecha: hace(1 * HORA), riesgo: 'medio', valor: 93, nota: 'Humedad de 93 % (3 días seguidos sobre el umbral)' }
              ], observaciones: [] }
          ],
          historial: [
            { id: 'h1', tipo: 'Roya amarilla (foto)', categoria: 'diagnostico', gravedad: 'alto', estado: 'activo', fecha: hace(26 * HORA) },
            { id: 'h2', tipo: 'Humedad alta', categoria: 'alerta', gravedad: 'medio', estado: 'activo', fecha: hace(3 * DIA) },
            { id: 'h3', tipo: 'Ojo de gallo', categoria: 'inspeccion', gravedad: 'medio', estado: 'resuelto', fecha: hace(140 * DIA) }
          ],
          acciones: [
            { id: 'ac1', tipo: 'Inspección y recomendación', fecha: hace(20 * DIA), responsable: 'Nicolás Tacayama (técnico)', problema: 'Ojo de gallo', detalle: 'Se revisaron 30 plantas del lote' }
          ],
          fotos: [foto('roya', 26 * HORA, 'Zona B · foto del productor'), foto('inicial', 4 * DIA, 'Zona B'), foto('inicial', 9 * DIA, 'Zona B · primeras manchas')],
          recomendaciones: [{ fecha: hace(20 * DIA), texto: 'Retirar hojas con manchas y repetir la foto en 7 días.', autor: 'Nicolás Tacayama (técnico)' }]
        }, sensor(14, 25, 93, 1 * HORA, 8)),
        parcela({
          id: 'pa2', nombre: 'El Mirador · Lote 2', corto: 'Lote 2', productorId: 'pr1', zona: 'San Ignacio', hectareas: 0.7, sensorId: 'S-015', variedad: 'Caturra',
          tecnico: true, ubicacion: { x: 61, y: 40 }, actualizada: hace(2 * HORA),
          alertas: [
            { id: 'al3', tipo: 'Humedad alta', origen: 'Sensor', riesgo: 'medio', estado: 'confirmada', fecha: hace(3 * DIA),
              zona: { x: 38, y: 56, r: 16, nombre: 'Zona A' },
              registros: [
                { fecha: hace(7 * DIA), riesgo: 'bajo', valor: 78, nota: 'Humedad de 78 %' },
                { fecha: hace(3 * DIA), riesgo: 'medio', valor: 85, nota: 'Humedad de 85 %' },
                { fecha: hace(2 * HORA), riesgo: 'medio', valor: 88, nota: 'Humedad de 88 % durante 3 días' }
              ], observaciones: [] }
          ],
          historial: [
            { id: 'h4', tipo: 'Humedad alta', categoria: 'alerta', gravedad: 'medio', estado: 'activo', fecha: hace(3 * DIA) },
            { id: 'h5', tipo: 'Mancha de hierro (foto)', categoria: 'diagnostico', gravedad: 'medio', estado: 'resuelto', fecha: hace(75 * DIA) }
          ],
          acciones: [
            { id: 'ac2', tipo: 'Retiro de hojas dañadas', fecha: hace(2 * DIA), responsable: 'Rosa Cárdenas Huamán (productora)', problema: 'Humedad alta', detalle: 'Zona A, 12 plantas revisadas' }
          ],
          fotos: [foto('marron', 75 * DIA, 'Hoja con manchas marrones')]
        }, sensor(15, 24, 88, 2 * HORA, 10)),
        parcela({
          id: 'pa3', nombre: 'La Esperanza · Lote 1', corto: 'Lote 1', productorId: 'pr1', zona: 'San Ignacio', hectareas: 0.8, sensorId: 'S-013', variedad: 'Typica',
          tecnico: true, ubicacion: { x: 55, y: 22 }, actualizada: hace(30 * HORA),
          historial: [
            { id: 'h6', tipo: 'Hojas sanas (foto)', categoria: 'diagnostico', gravedad: null, estado: '', fecha: hace(8 * DIA) }
          ],
          fotos: [foto('sana', 8 * DIA, 'Hojas sanas')]
        }, sensor(13, 21, 76, 30 * HORA, 2)),
        parcela({
          id: 'pa4', nombre: 'Santa Rita', corto: 'Santa Rita', productorId: 'pr2', zona: 'Jaén', hectareas: 1.0, sensorId: 'S-021', variedad: 'Catimor',
          tecnico: true, ubicacion: { x: 30, y: 58 }, actualizada: hace(5 * HORA),
          alertas: [
            { id: 'al4', tipo: 'Humedad 90 %', origen: 'Sensor', riesgo: 'alto', estado: 'nueva', fecha: hace(5 * HORA), zona: null,
              registros: [
                { fecha: hace(2 * DIA), riesgo: 'medio', valor: 87, nota: 'Humedad de 87 %' },
                { fecha: hace(5 * HORA), riesgo: 'alto', valor: 90, nota: 'Humedad de 90 % con 23 °C' }
              ], observaciones: [] },
            { id: 'al5', tipo: 'Posible roya', origen: 'Foto', riesgo: 'alto', estado: 'nueva', fecha: hace(20 * HORA),
              zona: { x: 32, y: 62, r: 12, nombre: 'Lote norte' },
              registros: [{ fecha: hace(20 * HORA), riesgo: 'alto', valor: 25, nota: 'Foto del productor' }], observaciones: [] }
          ],
          historial: [
            { id: 'h7', tipo: 'Humedad alta', categoria: 'alerta', gravedad: 'alto', estado: 'activo', fecha: hace(5 * HORA) },
            { id: 'h8', tipo: 'Roya amarilla (foto)', categoria: 'diagnostico', gravedad: 'alto', estado: 'activo', fecha: hace(20 * HORA) }
          ],
          fotos: [foto('roya', 20 * HORA, 'Lote norte')]
        }, sensor(21, 23, 90, 5 * HORA, 6)),
        parcela({
          id: 'pa5', nombre: 'Las Palmas', corto: 'Las Palmas', productorId: 'pr3', zona: 'Moyobamba', hectareas: 1.5, sensorId: 'S-031', variedad: 'Bourbon',
          tecnico: false, ubicacion: { x: 78, y: 72 }, actualizada: hace(1 * DIA),
          alertas: [
            { id: 'al6', tipo: 'Roya confirmada', origen: 'Inspección', riesgo: 'medio', estado: 'en_atencion', fecha: hace(1 * DIA),
              zona: { x: 50, y: 30, r: 18, nombre: 'Borde norte' },
              registros: [
                { fecha: hace(6 * DIA), riesgo: 'bajo', valor: 5, nota: 'Focos en el borde de la parcela (5 % de plantas)' },
                { fecha: hace(1 * DIA), riesgo: 'medio', valor: 12, nota: 'Avance hacia el centro (12 % de plantas)' }
              ], observaciones: [] }
          ],
          historial: [{ id: 'h9', tipo: 'Roya amarilla', categoria: 'inspeccion', gravedad: 'medio', estado: 'activo', fecha: hace(1 * DIA) }],
          acciones: [{ id: 'ac3', tipo: 'Inspección', fecha: hace(1 * DIA), responsable: 'Equipo técnico Moyobamba', problema: 'Roya amarilla', detalle: 'Focos en 12 % de plantas' }],
          fotos: [foto('inicial', 1 * DIA, 'Borde norte')]
        }, sensor(31, 22, 86, 3 * HORA, 5)),
        parcela({
          id: 'pa6', nombre: 'Alto Huabal', corto: 'Alto Huabal', productorId: 'pr4', zona: 'Jaén', hectareas: 2.2, sensorId: 'S-022', variedad: 'Caturra',
          tecnico: true, ubicacion: { x: 18, y: 30 }, actualizada: hace(9 * DIA),
          alertas: [
            { id: 'al7', tipo: 'Cambio de temperatura', origen: 'Sensor', riesgo: 'bajo', estado: 'revisada', fecha: hace(9 * DIA), zona: null,
              registros: [{ fecha: hace(9 * DIA), riesgo: 'bajo', valor: 4, nota: 'Subió 4 °C en la tarde' }], observaciones: [] }
          ],
          historial: [{ id: 'h10', tipo: 'Broca del café', categoria: 'inspeccion', gravedad: 'bajo', estado: 'resuelto', fecha: hace(200 * DIA) }],
          acciones: [{ id: 'ac4', tipo: 'Instalación de trampas', fecha: hace(195 * DIA), responsable: 'Pedro Llontop (productor)', problema: 'Broca del café', detalle: '20 trampas' }]
        }, sensor(22, 21, 72, 9 * DIA, 3)),
        parcela({
          id: 'pa7', nombre: 'La Unión', corto: 'La Unión', productorId: 'pr5', zona: 'Jaén', hectareas: 1.2, sensorId: 'S-023', variedad: 'Catuaí',
          tecnico: true, ubicacion: { x: 40, y: 80 }, actualizada: hace(2 * HORA)
        }, sensor(23, 22, 74, 2 * HORA, 2)),
        parcela({
          id: 'pa8', nombre: 'Nueva Fortuna', corto: 'Nueva Fortuna', productorId: 'pr5', zona: 'Jaén', hectareas: 0.9, sensorId: null, variedad: 'Geisha',
          tecnico: true, ubicacion: null, actualizada: hace(3 * DIA)
        }, null)
      ],
      notificaciones: [
        { id: 'n1', rol: 'agricultor', parcelaId: 'pa2', alertaId: 'al3', fecha: hace(2 * HORA), titulo: 'Riesgo medio · Lote 2', texto: 'Humedad alta por 3 días seguidos. Favorece la roya. Revisa las hojas del Lote 2 esta semana.' },
        { id: 'n2', rol: 'agricultor', parcelaId: 'pa1', alertaId: 'al1', fecha: hace(26 * HORA), titulo: 'Posible roya en Lote 3', texto: 'Detectada por foto en la Zona B.' },
        { id: 'n3', rol: 'cooperativa', parcelaId: 'pa4', alertaId: 'al4', fecha: hace(5 * HORA), titulo: 'Riesgo alto en Santa Rita', texto: 'Productor: Julio Quispe. Motivo: humedad de 90 % con 23 °C (sensor).' },
        { id: 'n4', rol: 'cooperativa', parcelaId: 'pa1', alertaId: 'al1', fecha: hace(26 * HORA), titulo: 'Riesgo alto en San José · Lote 3', texto: 'Productora: Rosa Cárdenas Huamán. Motivo: posible roya detectada por foto (87 %).' }
      ]
    };
  }

  window.CafeSyncData = {
    UMBRALES: UMBRALES, CATALOGO: CATALOGO, RECOMENDACIONES: RECOMENDACIONES, USUARIOS: USUARIOS,
    crearDatos: crearDatos, HORA: HORA, DIA: DIA
  };
})();
