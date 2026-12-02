/* CaféSync · vista del pequeño agricultor (HU-001 a HU-016; pantallas MA-01 a MA-11). */
(function () {
  'use strict';
  var CS = window.CS, D = CS.D, U = CS.U, DX = window.CafeSyncDiagnostico;
  var $ = CS.$, $all = CS.$all, esc = CS.esc;
  var A = CS.vistas.agricultor = {};
  var st = { filtroParcelas: 'todas', filtroAlertas: 'activas', filtroHist: 'todo', histParcela: '', lote: 'pa2', foto: null, diag: null };
  var YO = D.USUARIOS.agricultor;

  function mias() { return CS.datos.parcelas.filter(function (p) { return p.productorId === 'pr1'; }); }
  function alertasMias() {
    var l = [];
    mias().forEach(function (p) { p.alertas.forEach(function (a) { l.push({ p: p, a: a }); }); });
    return l.sort(function (x, y) { return new Date(y.a.fecha) - new Date(x.a.fecha); });
  }

  /* ---------- MA-01 Inicio (HU-005, HU-014, HU-015, HU-001) ---------- */
  function renderInicio() {
    var ps = mias().slice().sort(function (a, b) { return CS.ORDEN[CS.riesgoParcela(b)] - CS.ORDEN[CS.riesgoParcela(a)]; });
    var p = ps[0];
    if (!p) { $('#a-inicio-cuerpo').innerHTML = '<div class="block"><h3>Hola, Rosa</h3><p class="empty">Aún no tienes parcelas registradas.</p></div>'; return; }
    var notif = CS.datos.notificaciones.filter(function (n) { return n.rol === 'agricultor'; })[0];
    var reco = [];
    mias().forEach(function (x) { x.recomendaciones.forEach(function (r) { reco.push({ p: x, r: r }); }); });
    reco.sort(function (a, b) { return new Date(b.r.fecha) - new Date(a.r.fecha); });
    var ult = null;
    mias().forEach(function (x) { x.historial.forEach(function (h) { if (h.categoria === 'diagnostico' && (!ult || new Date(h.fecha) > new Date(ult.h.fecha))) ult = { p: x, h: h }; }); });
    var h = '<div class="panel-grid">';
    h += '<div class="block" data-hu="HU-005 · HU-014"><div class="block-head"><h3>Hola, Rosa</h3>' + '</div>' +
      '<p class="muted small">Finca familiar · San Ignacio, Cajamarca</p>' +
      '<div class="estado-card"><div class="block-head"><h4>Estado de mi parcela · ' + esc(p.nombre) + '</h4>' + CS.badgeRiesgo(CS.riesgoParcela(p)) + '</div>' +
      climaHtml(p) +
      '<p class="small">Estado: ' + CS.badgeEstado(CS.estadoParcela(p)) + ' · Última actualización: ' + CS.time(p.actualizada) + '</p>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-accion="a-ficha" data-id="' + p.id + '">Ver detalle de la parcela</button></div></div>';
    h += '<div class="block" data-hu="HU-015 · HU-031">';
    if (notif) {
      var np = CS.parcela(notif.parcelaId);
      h += '<button type="button" class="aviso aviso-' + CS.riesgoParcela(np) + '" data-accion="a-notif" data-id="' + notif.id + '">' + CS.ICONOS.alto +
        '<span><strong>' + esc(notif.titulo) + '</strong><br>' + esc(notif.texto) + '<br><span class="small">' + CS.time(notif.fecha) + ' · Toca para ver la parcela</span></span></button>';
    } else h += '<p class="empty">No tienes avisos nuevos.</p>';
    h += '<div class="ultimo"><h4>Último análisis</h4><p class="small">' + (ult ? esc(ult.h.tipo) + ' · ' + esc(ult.p.corto) + ' · ' + CS.hace(ult.h.fecha) : 'Aún no has analizado fotos.') + '</p></div>';
    if (reco[0]) h += '<div class="callout" data-reco-productor><strong>Recomendación de tu técnico</strong> (' + CS.dia(reco[0].r.fecha) + ', ' + esc(reco[0].p.corto) + '): ' + esc(reco[0].r.texto) + '</div>';
    h += '<div class="btn-col"><button type="button" class="btn btn-primary" data-accion="ir" data-rol="agricultor" data-pantalla="diagnostico">Analizar foto de una planta</button>' +
      '<button type="button" class="btn btn-secondary" data-accion="ir" data-rol="agricultor" data-pantalla="parcelas">Ver mis parcelas</button></div></div></div>';
    $('#a-inicio-cuerpo').innerHTML = h;
  }

  function climaHtml(p) {
    if (CS.lecturaVencida(p)) {
      return '<div class="clima clima-sin-datos" data-clima="sin-datos"><p><strong>No hay datos disponibles</strong> de los sensores en las últimas ' + U.horasSinMedicion + ' horas.</p>' +
        (p.lectura ? '<p class="small">Última medición registrada: ' + CS.time(p.lectura.fecha) + '.</p>' : '<p class="small">Esta parcela aún no tiene un sensor instalado.</p>') + '</div>';
    }
    var r = CS.riesgoAmbiental(p.lectura), fav = r !== 'bajo';
    return '<div class="clima' + (fav ? ' clima-riesgo' : '') + '" data-clima="' + (fav ? 'riesgo' : 'normal') + '">' +
      '<div class="clima-vals"><p><span class="clima-num">' + CS.num(p.lectura.temp) + ' °C</span><span class="small">Temperatura</span></p>' +
      '<p><span class="clima-num">' + p.lectura.hum + ' %</span><span class="small">Humedad</span></p></div>' +
      '<p class="small">Última medición: ' + CS.time(p.lectura.fecha) + '</p>' +
      (fav ? '<p class="clima-msg">' + CS.ICONOS.alto + ' Rango de riesgo: estas condiciones favorecen la roya.</p>' : '<p class="clima-msg ok">' + CS.ICONOS.bajo + ' Rango normal para el cultivo.</p>') + '</div>';
  }
  A.climaHtml = climaHtml;

  /* ---------- MA-04/05/06 Diagnóstico por foto (HU-001, HU-002, HU-004, HU-011, HU-016) ---------- */
  function initDiagnostico() {
    var input = $('#foto-input');
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { $('#diag-status').textContent = 'El archivo elegido no es una imagen. Elige una foto JPG o PNG.'; return; }
      var lector = new FileReader();
      lector.onload = function () { mostrarPreview(lector.result); };
      lector.readAsDataURL(f);
    });
    $all('[data-sample]').forEach(function (b) { b.addEventListener('click', function () { mostrarPreview(DX.crearMuestra(b.getAttribute('data-sample'))); }); });
    $('#btn-cambiar-foto').addEventListener('click', function () { input.value = ''; input.click(); });
    $('#btn-analizar').addEventListener('click', analizar);
    $('#diag-resultado').addEventListener('click', function (e) {
      var b = e.target.closest('[data-diag]'); if (!b) return;
      var acc = b.getAttribute('data-diag');
      if (acc === 'nueva-foto') { input.value = ''; input.click(); return; }
      if (acc === 'guardar') { guardarDiagnostico(b); return; }
      var panel = acc === 'recomendaciones' ? $('#diag-reco') : $('#diag-info');
      var abrir = panel.hidden;
      if (abrir) panel.innerHTML = acc === 'recomendaciones' ? htmlRecomendaciones(st.diag) : htmlInfo(st.diag);
      panel.hidden = !abrir;
      b.setAttribute('aria-expanded', String(abrir));
    });
  }
  function mostrarPreview(src) {
    st.foto = src;
    $('#preview-img').src = src;
    $('#preview').hidden = false;
    $('#diag-resultado').hidden = true; $('#diag-vacio').hidden = false;
    $('#diag-status').textContent = 'Foto lista. Revisa la vista previa y presiona "Analizar".';
  }
  function analizar() {
    if (!st.foto) return;
    var btn = $('#btn-analizar'); btn.disabled = true;
    $('#diag-status').textContent = 'Analizando la foto…';
    DX.analizar(st.foto).then(function (res) {
      btn.disabled = false; st.diag = res;
      var box = $('#diag-resultado');
      $('#diag-vacio').hidden = true;
      if (!res.valida) {
        box.className = 'result result-error';
        box.innerHTML = '<p class="result-title" data-resultado="rechazada">No pudimos analizar esta foto</p><p>' + esc(res.mensaje) + '</p>' +
          '<button type="button" class="btn btn-primary" data-diag="nueva-foto">Tomar una nueva foto</button>';
        $('#diag-status').textContent = 'La foto no se procesó.';
      } else {
        box.className = 'result'; box.innerHTML = htmlResultado(res);
        $('#diag-status').textContent = 'Análisis terminado.';
      }
      box.hidden = false; box.focus();
    }).catch(function () { btn.disabled = false; $('#diag-status').textContent = 'No se pudo leer la imagen. Intenta con otra foto.'; });
  }
  function tituloDiag(res) {
    var cat = D.CATALOGO;
    if (res.tipo === 'roya') return 'Roya amarilla';
    if (res.tipo === 'mancha_hierro') return cat.mancha_hierro.nombre;
    if (res.tipo === 'sana') return 'No se observan manchas de roya';
    return 'No pudimos identificar el problema con seguridad';
  }
  function accionSugerida(res) {
    if (res.tipo === 'sana') return 'Acción sugerida: mantén la planta en observación durante tus recorridos.';
    if (res.riesgo === 'alto') return 'Actúa en los próximos 2 días: riesgo alto, el daño ya es visible en varias hojas. Separa las hojas dañadas y avisa a tu técnico.';
    if (res.riesgo === 'medio') return 'Acción sugerida: revisa las plantas cercanas y vuelve a tomar una foto en 3 días.';
    return 'Acción sugerida: mantén la planta en observación y vuelve a revisarla en tu próximo recorrido.';
  }
  function htmlResultado(res) {
    var sub = res.tipo === 'roya' ? D.CATALOGO.roya.cientifico : (res.tipo === 'mancha_hierro' ? D.CATALOGO.mancha_hierro.cientifico : (res.tipo === 'sana' ? 'La hoja se ve sana en esta foto' : 'La foto no muestra una hoja reconocible'));
    var h = '<figure class="diag-foto"><img src="' + st.foto + '" alt="Foto analizada" width="320" height="200"></figure>';
    h += '<p class="small muted">Posible problema</p><p class="result-title" data-resultado="' + res.tipo + '">' + esc(tituloDiag(res)) + '</p>';
    h += '<p class="muted"><em>' + esc(sub) + '</em>' + (res.confianza ? ' · Coincidencia del análisis: ' + res.confianza + ' %' : '') + '</p>';
    if (res.riesgo) {
      h += '<div class="result-risk">' + CS.badgeRiesgo(res.riesgo) + '<span class="urgency">Urgencia: <strong data-urgencia>' + esc(D.RECOMENDACIONES[res.riesgo].urgencia) + '</strong></span></div>';
      h += '<p class="callout callout-' + res.riesgo + '">' + esc(accionSugerida(res)) + '</p>';
    }
    h += '<div class="result-actions">' +
      '<button type="button" class="btn btn-primary" data-diag="recomendaciones" aria-expanded="false" aria-controls="diag-reco">Ver recomendaciones</button>' +
      '<button type="button" class="btn btn-secondary" data-diag="mas-info" aria-expanded="false" aria-controls="diag-info">Más información</button>' +
      '<button type="button" class="btn btn-ghost" data-diag="guardar">Guardar en historial</button></div>';
    h += '<div id="diag-reco" class="subpanel" hidden></div><div id="diag-info" class="subpanel" hidden></div>';
    h += '<p class="small muted">Resultado orientativo de la demostración. Confírmalo con tu técnico antes de aplicar productos.</p>';
    return h;
  }
  function htmlRecomendaciones(res) {
    var clave = res.tipo === 'incierto' ? 'incierto' : res.riesgo;
    var r = D.RECOMENDACIONES[clave];
    var h = '<h4>Qué hacer ahora</h4>';
    if (res.riesgo) h += '<p class="callout callout-' + res.riesgo + '" data-urgencia-reco>' + CS.badgeRiesgo(res.riesgo) + ' Urgencia: <strong>' + esc(r.urgencia) + '</strong>. Para riesgo medio se recomienda vigilar una vez por semana; para riesgo alto, actuar ya.</p>';
    h += '<ol class="steps-list">' + r.pasos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>';
    if (res.tipo === 'incierto' || res.riesgo === 'alto' || res.tipo === 'mancha_hierro') {
      h += '<p class="callout" data-consultar-tecnico>Te recomendamos <strong>consultar a un técnico</strong> antes de aplicar cualquier producto.</p>';
    }
    h += '<button type="button" class="btn btn-secondary btn-sm" data-accion="ir" data-rol="agricultor" data-pantalla="registrar" data-reg="accion">Registrar lo que hice</button>';
    return h;
  }
  function htmlInfo(res) {
    var info = res.tipo === 'roya' ? D.CATALOGO.roya : (res.tipo === 'mancha_hierro' ? D.CATALOGO.mancha_hierro : null);
    if (res.tipo === 'sana') return '<p>La hoja no muestra manchas naranjas ni marrones. Sigue revisando por debajo de las hojas, sobre todo en temporada de lluvias.</p>';
    if (!info || !info.descripcion) return '<p class="callout" data-info-no-disponible>La información sobre este problema aún no está disponible. Consulta a un técnico de tu cooperativa para confirmar qué es y cómo tratarlo.</p>';
    return '<h4>¿Qué es? ' + esc(info.nombre) + ' <span class="muted">(' + esc(info.cientifico) + ')</span></h4><p>' + esc(info.descripcion) + '</p>' +
      '<div class="info-grid"><div><h5>Síntomas</h5><ul>' + info.sintomas.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
      '<h5>Causas probables</h5><ul>' + info.causas.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
      '<h5>Daño que puede causar</h5><p>' + esc(info.danio) + '</p></div>' +
      '<figure><img src="' + esc(info.referencia) + '" alt="' + esc(info.referenciaAlt) + '" width="240" height="180"><figcaption class="small muted">Imagen de referencia</figcaption></figure></div>';
  }
  function guardarDiagnostico(btn) {
    var res = st.diag; if (!res || !res.valida) return;
    var p = CS.parcela($('#diag-parcela').value), zona = $('#diag-zona').value;
    btn.disabled = true;
    CS.reducirFoto(st.foto).then(function (mini) {
      CS.mutar(p, function () {
        var ahora = new Date().toISOString();
        var nombre = tituloDiag(res) + ' (foto)';
        p.fotos.unshift({ id: CS.uid('f'), src: mini, fecha: ahora, nota: zona + ' · ' + tituloDiag(res) });
        p.historial.push({ id: CS.uid('h'), tipo: res.tipo === 'sana' ? 'Hojas sanas (foto)' : nombre, categoria: 'diagnostico', gravedad: (res.tipo === 'sana' || res.tipo === 'incierto') ? null : res.riesgo, estado: (res.riesgo && res.riesgo !== 'bajo' && res.tipo !== 'sana') ? 'activo' : '', fecha: ahora });
        if (res.riesgo && res.riesgo !== 'bajo' && res.tipo !== 'sana') {
          var zonas = { 'Zona A': { x: 30, y: 40 }, 'Zona B': { x: 68, y: 36 }, 'Zona C': { x: 50, y: 75 } };
          var z = zonas[zona];
          var a = { id: CS.uid('al'), tipo: res.tipo === 'roya' ? 'Posible roya' : tituloDiag(res), origen: 'Foto', riesgo: res.riesgo, estado: 'nueva', fecha: ahora,
            zona: { x: z.x, y: z.y, r: 14, nombre: zona }, registros: [{ fecha: ahora, riesgo: res.riesgo, valor: res.confianza, nota: 'Foto del productor · ' + res.confianza + ' % de coincidencia' }], observaciones: [] };
          p.alertas.push(a);
          CS.notificar('agricultor', p.id, a.id, a.tipo + ' en ' + p.corto, 'Detectada por foto en la ' + zona + '.');
        }
      }, YO, 'Diagnóstico por foto guardado');
      btn.disabled = false;
      CS.renderTodo();
      CS.toast('Diagnóstico guardado en el historial de ' + p.nombre + '.');
    });
  }

  /* ---------- MA-02 Mis parcelas (HU-006) ---------- */
  function renderParcelas() {
    var ps = mias().filter(function (p) {
      var r = CS.riesgoParcela(p);
      return st.filtroParcelas === 'todas' || (st.filtroParcelas === 'riesgo' ? r !== 'bajo' : r === 'bajo');
    });
    $('#a-parcelas-count').textContent = '· ' + mias().length + ' parcelas registradas';
    $all('[data-a-filtro]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-a-filtro') === st.filtroParcelas)); });
    $('#parcelas-agricultor').innerHTML = ps.length ? ps.map(function (p) {
      var r = CS.riesgoParcela(p);
      return '<li><button type="button" class="parcel-card parcel-' + r + '" data-accion="a-ficha" data-id="' + p.id + '">' +
        '<span class="parcel-name">' + esc(p.nombre) + '</span>' +
        '<span class="parcel-meta">' + CS.num(p.hectareas) + ' ha · sensor ' + esc(p.sensorId) + '</span>' +
        CS.badgeRiesgo(r) + CS.badgeEstado(CS.estadoParcela(p)) +
        '<span class="parcel-clima">' + (CS.lecturaVencida(p) ? 'Sin datos recientes del sensor' : CS.num(p.lectura.temp) + ' °C · ' + p.lectura.hum + ' % humedad') + '</span>' +
        '<span class="parcel-link">Ver detalle <span aria-hidden="true">→</span></span></button></li>';
    }).join('') : '<li class="empty">No hay parcelas con este filtro.</li>';
    $('#a-mapa').innerHTML = CS.mapa(mias(), { aria: 'Mapa de mis parcelas' });
  }

  /* ---------- MA-03 Detalle de parcela (HU-005, HU-009, HU-014) ---------- */
  function fichaParcela(id) {
    var p = CS.parcela(id), act = CS.alertasActivas(p);
    var h = '<p class="small muted">' + CS.num(p.hectareas) + ' ha · sensor ' + esc(p.sensorId) + '</p>';
    h += '<section class="ficha-sec" data-hu="HU-005"><h3>Estado actual</h3><p class="ficha-estado">' + CS.badgeEstado(CS.estadoParcela(p)) + ' ' + CS.badgeRiesgo(CS.riesgoParcela(p)) + '</p>' +
      '<p class="small">Última actualización: <span data-ultima-actualizacion>' + CS.time(p.actualizada) + '</span></p>' +
      (act.length ? '<p class="small"><strong>Problemas activos:</strong></p><ul class="mini-list" data-problemas-activos>' + act.map(function (a) { return '<li>' + esc(a.tipo) + ' · ' + CS.badgeRiesgo(a.riesgo) + '</li>'; }).join('') + '</ul>' : '<p class="small" data-sin-problemas>Sin problemas activos.</p>') + '</section>';
    h += '<section class="ficha-sec" data-hu="HU-014"><h3>Condiciones ambientales</h3>' + climaHtml(p) + '</section>';
    h += '<section class="ficha-sec" data-hu="HU-009"><h3>Alertas activas y su ubicación</h3>';
    if (!act.length) h += '<p class="empty" data-sin-alertas>No hay alertas activas en esta parcela.</p>';
    act.forEach(function (a) {
      h += '<div class="alert-banner alert-banner-' + a.riesgo + '">' + CS.badgeRiesgo(a.riesgo) + ' <strong>Alerta activa' + (a.zona ? ' · ' + esc(a.zona.nombre) : '') + '</strong><p>' + esc(a.tipo) + ' · ' + esc(a.origen) + ' · ' + CS.time(a.fecha, CS.dia) + '</p>' +
        (a.zona ? CS.svgParcela(a.zona) : '<p class="callout" data-sin-ubicacion>Esta alerta no tiene una ubicación registrada dentro de la parcela.</p>') +
        '<button type="button" class="btn btn-secondary btn-sm" data-accion="a-alerta" data-id="' + a.id + '">Ver ubicación y evolución</button></div>';
    });
    h += '</section><div class="btn-row"><button type="button" class="btn btn-secondary" data-accion="ir" data-rol="agricultor" data-pantalla="historial" data-parcela="' + p.id + '">Historial</button>' +
      '<button type="button" class="btn btn-primary" data-accion="ir" data-rol="agricultor" data-pantalla="registrar" data-parcela="' + p.id + '">Registrar</button></div>';
    return { titulo: p.nombre, html: h };
  }

  /* ---------- MA-08 Detalle de alerta (HU-009, HU-010, HU-013, HU-012, HU-008) ---------- */
  function fichaAlerta(id) {
    var x = CS.buscarAlerta(id); if (!x) return { titulo: 'Alerta', html: '<p>La alerta ya no existe.</p>' };
    var p = x.p, a = x.a, regs = CS.registrosOrdenados(a);
    var h = '<p class="small muted">' + esc(p.nombre) + ' · desde el ' + CS.dia(regs[0].fecha) + ' · ' + esc(a.origen) + '</p>';
    h += '<p class="ficha-estado">' + CS.badgeRiesgo(a.riesgo) + ' ' + CS.badgeAlerta(a.estado) + '</p>';
    h += '<div class="btn-row">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-accion="toggle" data-target="al-ubic" aria-expanded="true" aria-controls="al-ubic">Ver ubicación</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-accion="toggle" data-target="al-evo" aria-expanded="true" aria-controls="al-evo">Ver evolución</button></div>';
    h += '<section class="ficha-sec" id="al-ubic" data-hu="HU-009"><h3>Ubicación</h3>' + (a.zona ? '<figure>' + CS.svgParcela(a.zona) + '<figcaption class="small">Zona afectada: <strong>' + esc(a.zona.nombre) + '</strong></figcaption></figure>'
      : '<p class="callout" data-sin-ubicacion>No hay ubicación disponible para esta alerta.</p>') + '</section>';
    h += '<section class="ficha-sec" id="al-evo" data-hu="HU-010"><h3>Evolución</h3>' + htmlEvolucion(a, 'agricultor') + '</section>';
    if (CS.activa(a)) {
      h += '<section class="ficha-sec" data-hu="HU-013"><h3>¿Revisaste la planta?</h3><p class="small">Confirma si encontraste el problema o descártalo para mantener actualizada tu parcela.</p><div class="btn-row">' +
        '<button type="button" class="btn btn-secondary" data-accion="a-descartar" data-id="' + a.id + '">Descartar alerta</button>' +
        (a.estado === 'confirmada' ? '' : '<button type="button" class="btn btn-primary" data-accion="a-confirmar" data-id="' + a.id + '">Confirmar alerta</button>') + '</div></section>';
    }
    h += '<div id="al-msg" class="status" role="status" aria-live="polite"></div>';
    h += '<section class="ficha-sec" data-hu="HU-008 · HU-012"><h3>Observaciones y acciones registradas</h3>';
    h += a.observaciones.length ? '<ul class="mini-list" data-observaciones>' + a.observaciones.map(function (o) { return '<li>' + CS.time(o.fecha) + ' · ' + esc(o.texto) + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Sin observaciones registradas.</p>';
    var accs = p.acciones.filter(function (c) { return c.alertaId === a.id; });
    h += accs.length ? '<ul class="mini-list" data-acciones-alerta>' + accs.map(function (c) { return '<li>' + CS.dia(c.fecha) + ' · <strong>' + esc(c.tipo) + '</strong>' + (c.detalle ? ' · ' + esc(c.detalle) : '') + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Sin acciones registradas.</p>';
    h += '<button type="button" class="btn btn-primary btn-sm" data-accion="ir" data-rol="agricultor" data-pantalla="registrar" data-alerta="' + a.id + '" data-reg="accion">Registrar acción realizada</button></section>';
    return { titulo: a.tipo, html: h };
  }

  function htmlEvolucion(a, rol) {
    var regs = CS.registrosOrdenados(a);
    var h = '';
    if (regs.length >= 2 && regs.every(function (r) { return r.valor != null; })) {
      var esHum = /humedad/i.test(a.tipo) || a.origen === 'Sensor';
      h += CS.grafico({ series: [{ nombre: esHum ? 'Humedad (%)' : 'Plantas afectadas / coincidencia (%)', color: esHum ? CS.COLORES.hum : CS.COLORES.alto, valores: regs.map(function (r) { return r.valor; }) }],
        etiquetas: regs.map(function (r) { return CS.corto(r.fecha); }), umbral: esHum ? U.medioHumedad : null, umbralTexto: 'Umbral de riesgo (85 %)', alto: 150,
        aria: 'Evolución de la alerta ' + a.tipo + ': ' + regs.map(function (r) { return CS.dia(r.fecha) + ' ' + r.valor; }).join(', ') });
    }
    h += '<ol class="timeline">' + regs.map(function (r) { return '<li>' + CS.time(r.fecha, CS.dia) + ' ' + CS.badgeRiesgo(r.riesgo) + ' <span>' + esc(r.nota) + '</span></li>'; }).join('') + '</ol>';
    var t = CS.tendencia(regs);
    if (!t) return h + '<p class="callout" data-tendencia="sin-datos">Solo hay un registro. Se necesitan más datos para determinar la tendencia.</p>';
    h += '<p class="callout callout-' + (t === 'aumentando' ? 'alto' : 'bajo') + '" data-tendencia="' + t + '">Tendencia: el problema está <strong>' + (t === 'se mantiene' ? 'estable (se mantiene)' : t) + '</strong>' +
      (t === 'aumentando' && rol === 'cooperativa' ? '. <strong data-propagacion>Posible problema de propagación:</strong> puede extenderse a otras plantas o parcelas.' : '.') + '</p>';
    var opts = regs.map(function (r, i) { return '<option value="' + i + '">' + CS.dia(r.fecha) + '</option>'; }).join('');
    h += '<form class="compare-form" data-comparar-registros="' + a.id + '"><span class="small"><strong>Comparar registros:</strong></span>' +
      '<label class="sr-only" for="cmp-a-' + a.id + '">Primer registro</label><select id="cmp-a-' + a.id + '" data-cmp="a">' + opts + '</select>' +
      '<label class="sr-only" for="cmp-b-' + a.id + '">Segundo registro</label><select id="cmp-b-' + a.id + '" data-cmp="b">' + opts.replace('value="' + (regs.length - 1) + '"', 'value="' + (regs.length - 1) + '" selected') + '</select></form>';
    h += '<div data-cmp-tabla="' + a.id + '">' + tablaComparar(regs[0], regs[regs.length - 1]) + '</div>';
    return h;
  }
  function tablaComparar(r1, r2) {
    return '<table class="compare"><caption class="small">Comparación entre registros</caption><thead><tr><th scope="col"></th><th scope="col">' + CS.dia(r1.fecha) + '</th><th scope="col">' + CS.dia(r2.fecha) + '</th></tr></thead><tbody>' +
      '<tr><th scope="row">Riesgo</th><td>' + CS.badgeRiesgo(r1.riesgo) + '</td><td>' + CS.badgeRiesgo(r2.riesgo) + '</td></tr>' +
      '<tr><th scope="row">Valor medido</th><td>' + (r1.valor != null ? r1.valor : '—') + '</td><td>' + (r2.valor != null ? r2.valor : '—') + '</td></tr>' +
      '<tr><th scope="row">Observación</th><td>' + esc(r1.nota) + '</td><td>' + esc(r2.nota) + '</td></tr></tbody></table>';
  }
  CS.htmlEvolucion = htmlEvolucion;
  document.addEventListener('change', function (e) {
    var f = e.target.closest('[data-comparar-registros]'); if (!f) return;
    var x = CS.buscarAlerta(f.getAttribute('data-comparar-registros')); if (!x) return;
    var regs = CS.registrosOrdenados(x.a);
    var i = +f.querySelector('[data-cmp="a"]').value, j = +f.querySelector('[data-cmp="b"]').value;
    var cont = document.querySelector('[data-cmp-tabla="' + x.a.id + '"]');
    cont.innerHTML = tablaComparar(regs[Math.min(i, j)], regs[Math.max(i, j)]);
  });

  /* HU-013 Confirmar o descartar */
  function confirmar(id, confirmada) {
    var x = CS.buscarAlerta(id), p = x.p, a = x.a;
    CS.mutar(p, function () {
      var ahora = new Date().toISOString();
      a.estado = confirmada ? 'confirmada' : 'descartada';
      p.riesgoManual = null;
      p.estadoManual = (!confirmada && !CS.alertasActivas(p).length) ? 'normal' : null;
      p.historial.push({ id: CS.uid('h'), tipo: 'Alerta ' + (confirmada ? 'confirmada' : 'descartada') + ': ' + a.tipo, categoria: 'alerta', gravedad: confirmada ? a.riesgo : null, estado: confirmada ? 'activo' : 'resuelto', fecha: ahora, resultado: confirmada ? 'Confirmada' : 'Descartada' });
      if (!confirmada) p.historial.forEach(function (hh) { if (hh.estado === 'activo' && a.tipo.indexOf(hh.tipo.replace(' (foto)', '').split(' ')[0]) !== -1) hh.estado = 'resuelto'; });
    }, YO, 'Alerta ' + (confirmada ? 'confirmada' : 'descartada'));
    CS.renderTodo();
    var msg = $('#al-msg');
    if (msg) msg.innerHTML = '<span data-confirmacion="' + (confirmada ? 'confirmada' : 'descartada') + '">Alerta ' + (confirmada ? 'confirmada' : 'descartada') + ' el ' + CS.fecha(new Date().toISOString()) + '. Estado de la parcela: <strong>' + CS.ESTADOS[CS.estadoParcela(p)] + '</strong>.</span>';
    CS.toast('Alerta ' + (confirmada ? 'confirmada' : 'descartada') + '. Se actualizó el estado de ' + p.nombre + '.');
  }

  /* ---------- MA-07 Alertas, sensores y notificaciones (HU-003, HU-015) ---------- */
  function renderAlertas() {
    var todas = alertasMias();
    var act = todas.filter(function (x) { return CS.activa(x.a); });
    $('#a-count').textContent = act.length;
    $('#a-alertas-resumen').textContent = '· ' + act.length + ' activas · ' + (todas.length - act.length) + ' revisadas';
    $all('[data-a-alertas]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-a-alertas') === st.filtroAlertas)); });
    var l = todas.filter(function (x) { return st.filtroAlertas === 'todas' || (st.filtroAlertas === 'activas' ? CS.activa(x.a) : !CS.activa(x.a)); });
    $('#a-alertas-lista').innerHTML = l.length ? l.map(function (x) {
      return '<li><button type="button" class="alert-tile alert-tile-' + x.a.riesgo + '" data-accion="a-alerta" data-id="' + x.a.id + '">' + CS.ICONOS[x.a.riesgo] +
        '<span><strong>' + esc(x.a.tipo) + ' en ' + esc(x.p.corto) + '</strong><br><span class="small">' + esc(x.a.origen) + (x.a.zona ? ' · ' + esc(x.a.zona.nombre) : '') + ' · ' + CS.time(x.a.fecha) + '</span></span>' +
        '<span class="tile-tags">' + CS.badgeRiesgo(x.a.riesgo) + CS.badgeAlerta(x.a.estado) + '</span></button></li>';
    }).join('') : '<li class="empty">No hay alertas en esta categoría.</li>';
    var ns = CS.datos.notificaciones.filter(function (n) { return n.rol === 'agricultor'; });
    $('#notif-agricultor').innerHTML = ns.length ? ns.slice(0, 6).map(function (n) {
      return '<li class="notif" data-notif="' + n.id + '"><div><p class="notif-title">' + esc(n.titulo) + '</p><p>' + esc(n.texto) + '</p><p class="small muted">' + CS.time(n.fecha) + '</p></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-accion="a-notif" data-id="' + n.id + '">Ver parcela</button></li>';
    }).join('') : '<li class="empty">No tienes notificaciones.</li>';
  }
  function initSensores() {
    $('#form-lectura').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = parseFloat($('#lectura-temp').value), h = parseFloat($('#lectura-hum').value), err = $('#lectura-error');
      $('#lectura-temp').removeAttribute('aria-invalid'); $('#lectura-hum').removeAttribute('aria-invalid');
      if (isNaN(t) || t < 0 || t > 45) { err.textContent = 'Ingresa una temperatura entre 0 y 45 °C.'; $('#lectura-temp').setAttribute('aria-invalid', 'true'); $('#lectura-temp').focus(); return; }
      if (isNaN(h) || h < 0 || h > 100) { err.textContent = 'Ingresa una humedad entre 0 y 100 %.'; $('#lectura-hum').setAttribute('aria-invalid', 'true'); $('#lectura-hum').focus(); return; }
      err.textContent = '';
      CS.registrarLectura(CS.parcela($('#lectura-parcela').value), t, h);
    });
  }
  /* Evalúa una lectura de sensores (HU-003: umbrales; HU-015: cambio importante) */
  CS.registrarLectura = function (p, t, h) {
    var nueva = { temp: t, hum: h, fecha: new Date().toISOString() }, anterior = p.lectura, riesgo = CS.riesgoAmbiental(nueva), msgs = [];
    CS.mutar(p, function () {
      p.lecturaAnterior = anterior; p.lectura = nueva; p.riesgoManual = null; p.estadoManual = null;
      p.serie24.push(nueva); if (p.serie24.length > 24) p.serie24.shift();
      if (anterior && (Math.abs(h - anterior.hum) >= U.cambioHumedad || Math.abs(t - anterior.temp) >= U.cambioTemp)) {
        var partes = [];
        if (Math.abs(h - anterior.hum) >= U.cambioHumedad) partes.push('la humedad pasó de ' + anterior.hum + ' % a ' + h + ' %');
        if (Math.abs(t - anterior.temp) >= U.cambioTemp) partes.push('la temperatura pasó de ' + CS.num(anterior.temp) + ' °C a ' + CS.num(t) + ' °C');
        CS.notificar('agricultor', p.id, null, 'Cambio importante en ' + p.nombre, CS.capital(partes.join(' y ')) + '.');
        msgs.push('Se detectó un cambio importante.');
      }
      if (riesgo !== 'bajo') {
        var a = p.alertas.filter(function (x) { return x.origen === 'Sensor' && CS.activa(x); })[0];
        var nota = 'Humedad de ' + h + ' % con ' + CS.num(t) + ' °C';
        if (a) { a.riesgo = riesgo; a.fecha = nueva.fecha; a.registros.push({ fecha: nueva.fecha, riesgo: riesgo, valor: h, nota: nota }); }
        else {
          a = { id: CS.uid('al'), tipo: 'Clima favorable para roya', origen: 'Sensor', riesgo: riesgo, estado: 'nueva', fecha: nueva.fecha, zona: null, registros: [{ fecha: nueva.fecha, riesgo: riesgo, valor: h, nota: nota }], observaciones: [] };
          p.alertas.push(a);
          p.historial.push({ id: CS.uid('h'), tipo: 'Clima favorable para roya', categoria: 'alerta', gravedad: riesgo, estado: 'activo', fecha: nueva.fecha });
        }
        CS.notificar('agricultor', p.id, a.id, 'Clima favorable para roya en ' + p.nombre, 'Condición: humedad de ' + h + ' % y temperatura de ' + CS.num(t) + ' °C (riesgo ' + riesgo + '). Estas condiciones favorecen la roya amarilla.');
        msgs.push('Condiciones de riesgo ' + riesgo + ': se envió una alerta.');
      } else msgs.push('Condiciones dentro del rango seguro. No se generó ninguna alerta; el clima de la parcela está normal.');
    }, 'Sensor ' + (p.sensorId || ''), 'Nueva lectura de sensores');
    CS.renderTodo();
    CS.toast(p.nombre + ': ' + msgs.join(' '));
    return msgs;
  };

  /* ---------- MA-09 Registrar observación o acción (HU-008, HU-012) ---------- */
  function renderRegistrar() {
    var sel = $('#reg-alerta'), prev = sel.value;
    var l = alertasMias().filter(function (x) { return CS.activa(x.a); });
    sel.innerHTML = '<option value="">Elige la alerta</option>' + l.map(function (x) { return '<option value="' + x.a.id + '">' + esc(x.a.tipo + ' · ' + x.p.corto + ' · ' + CS.corto(x.a.fecha)) + '</option>'; }).join('');
    if (prev && sel.querySelector('option[value="' + prev + '"]')) sel.value = prev;
    if (!$('#reg-fecha').value) { $('#reg-fecha').value = CS.hoyISO(); }
    $('#reg-fecha').max = CS.hoyISO();
  }
  function tipoRegistro() { return document.querySelector('input[name="reg-tipo"]:checked').value; }
  function syncTipo() {
    var acc = tipoRegistro() === 'accion';
    $('#reg-accion-campo').hidden = !acc; $('#reg-fecha-campo').hidden = !acc;
    $('#reg-texto-label').textContent = acc ? 'Detalle (opcional)' : 'Observación *';
  }
  A.prepararRegistro = function (opts) {
    if (opts.reg) { document.querySelector('input[name="reg-tipo"][value="' + opts.reg + '"]').checked = true; syncTipo(); }
    renderRegistrar();
    if (opts.alerta) $('#reg-alerta').value = opts.alerta;
    else if (opts.parcela) {
      var a = CS.alertasActivas(CS.parcela(opts.parcela))[0];
      if (a) $('#reg-alerta').value = a.id;
    }
  };
  function initRegistrar() {
    $all('input[name="reg-tipo"]').forEach(function (r) { r.addEventListener('change', syncTipo); });
    $('#form-registrar').addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#reg-error'), ok = $('#reg-ok'), aid = $('#reg-alerta').value, txt = $('#reg-texto').value.trim();
      ok.textContent = ''; $all('[aria-invalid]', e.target).forEach(function (x) { x.removeAttribute('aria-invalid'); });
      function fallo(campo, m) { err.textContent = m; campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
      if (!aid) return fallo($('#reg-alerta'), 'Elige la alerta relacionada.');
      var x = CS.buscarAlerta(aid), p = x.p, a = x.a, ahora = new Date().toISOString();
      var archivo = $('#reg-foto').files[0];
      if (tipoRegistro() === 'observacion') {
        if (!txt) return fallo($('#reg-texto'), 'Debes escribir una observación antes de guardar.');
        err.textContent = '';
        CS.mutar(p, function () { a.observaciones.push({ fecha: ahora, texto: txt, autor: YO }); p.historial.push({ id: CS.uid('h'), tipo: 'Observación: ' + txt, categoria: 'observacion', gravedad: null, estado: '', fecha: ahora }); }, YO, 'Observación registrada');
        ok.innerHTML = '<span data-reg-ok="observacion">Observación guardada el ' + CS.fecha(ahora) + ' en la alerta “' + esc(a.tipo) + '”.</span>';
      } else {
        var tipo = $('#reg-accion').value, f = $('#reg-fecha').value;
        if (!tipo) return fallo($('#reg-accion'), 'Falta el campo obligatorio: tipo de acción realizada.');
        if (!f) return fallo($('#reg-fecha'), 'Falta el campo obligatorio: fecha de la acción.');
        err.textContent = '';
        var iso = CS.isoDesdeFecha(f);
        CS.mutar(p, function () {
          p.acciones.push({ id: CS.uid('ac'), alertaId: a.id, tipo: tipo, fecha: iso, responsable: YO + ' (productora)', problema: a.tipo, detalle: txt });
          p.historial.push({ id: CS.uid('h'), tipo: tipo, categoria: 'accion', gravedad: null, estado: '', fecha: iso });
          if (a.estado === 'nueva') a.estado = 'en_atencion';
        }, YO, 'Acción registrada');
        ok.innerHTML = '<span data-reg-ok="accion">Acción “' + esc(tipo) + '” guardada en el historial de la alerta “' + esc(a.tipo) + '”.</span>';
      }
      if (archivo) {
        var lector = new FileReader();
        lector.onload = function () { CS.reducirFoto(lector.result).then(function (m) { p.fotos.unshift({ id: CS.uid('f'), src: m, fecha: ahora, nota: 'Foto del registro' }); CS.guardar(); CS.renderTodo(); }); };
        lector.readAsDataURL(archivo);
      }
      $('#reg-texto').value = ''; $('#reg-accion').value = ''; $('#reg-foto').value = '';
      CS.renderTodo();
      CS.toast('Registro guardado.');
    });
  }

  /* ---------- MA-10 Monitoreo (HU-014) ---------- */
  function renderMonitoreo() {
    $('#a-lotes').innerHTML = mias().map(function (p) { return '<button type="button" class="chip" data-a-lote="' + p.id + '" aria-pressed="' + (p.id === st.lote) + '">' + esc(p.corto) + '</button>'; }).join('');
    var p = CS.parcela(st.lote) || mias()[0], h = '';
    if (!p) { $('#a-monitoreo-cuerpo').innerHTML = '<p class="empty">Aún no tienes parcelas con sensores.</p>'; return; }
    if (CS.lecturaVencida(p)) {
      h = '<div class="clima clima-sin-datos" data-clima="sin-datos" data-hu="HU-014"><p><strong>No hay datos disponibles</strong> de los sensores de ' + esc(p.nombre) + ' en las últimas ' + U.horasSinMedicion + ' horas.</p>' +
        (p.lectura ? '<p class="small">Última medición registrada: ' + CS.time(p.lectura.fecha) + '.</p>' : '') + '</div>';
    } else {
      var r = CS.riesgoAmbiental(p.lectura);
      h = '<div class="mon-vals"><div><span class="small muted">Temperatura</span><span class="clima-num">' + CS.num(p.lectura.temp) + ' °C</span><span class="tag ' + (p.lectura.temp >= U.tempMin && p.lectura.temp <= U.tempMax ? 'tag-warn">En rango favorable para roya' : 'tag-ok">Normal') + '</span></div>' +
        '<div><span class="small muted">Humedad</span><span class="clima-num">' + p.lectura.hum + ' %</span><span class="tag ' + (r !== 'bajo' ? 'tag-alert" data-rango="riesgo">Sobre umbral' : 'tag-ok" data-rango="normal">Normal') + '</span></div></div>' +
        '<p class="small">Última medición: <span data-ultima-medicion>' + CS.time(p.lectura.fecha) + '</span> · ' + (r !== 'bajo' ? '<strong class="txt-alto">Rango de riesgo</strong>' : '<strong class="txt-ok">Rango normal</strong>') + '</p>';
      h += '<h4>Últimas 24 horas</h4>' + CS.grafico({ series: [{ nombre: 'Humedad (%)', color: CS.COLORES.hum, valores: p.serie24.map(function (s) { return s.hum; }) }, { nombre: 'Temperatura (°C)', color: CS.COLORES.temp, valores: p.serie24.map(function (s) { return s.temp; }) }],
        etiquetas: p.serie24.map(function (s) { return CS.hora(s.fecha); }), umbral: U.medioHumedad, umbralTexto: 'Umbral de humedad (85 %)', min: 0, max: 100,
        aria: 'Humedad y temperatura de las últimas 24 horas en ' + p.nombre + '. Humedad actual ' + p.lectura.hum + ' %, temperatura ' + p.lectura.temp + ' °C.' });
    }
    h += '<p class="callout">La roya avanza más rápido cuando la humedad pasa de 85 % y la temperatura está entre 18 y 28 °C.</p>';
    $('#a-monitoreo-cuerpo').innerHTML = h;
  }

  /* ---------- MA-11 Historial (HU-007) ---------- */
  function renderHistorial() {
    if (st.histParcela && !CS.parcela(st.histParcela)) st.histParcela = '';
    var sel = $('#a-hist-parcela'), v = st.histParcela;
    sel.innerHTML = '<option value="">Todas mis parcelas</option>' + mias().map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('');
    sel.value = v;
    $all('[data-a-hist]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-a-hist') === st.filtroHist)); });
    var items = [];
    mias().filter(function (p) { return !v || p.id === v; }).forEach(function (p) {
      p.historial.forEach(function (h) { items.push({ p: p, h: h }); });
      p.recomendaciones.forEach(function (r) { items.push({ p: p, h: { tipo: 'Recomendación del técnico: ' + r.texto, categoria: 'recomendacion', fecha: r.fecha, estado: '' } }); });
    });
    var f = st.filtroHist;
    items = items.filter(function (x) {
      if (f === 'todo') return true;
      if (f === 'problemas') return !!x.h.gravedad;
      if (f === 'accion') return x.h.categoria === 'accion' || x.h.categoria === 'observacion';
      return x.h.categoria === f;
    }).sort(function (a, b) { return new Date(b.h.fecha) - new Date(a.h.fecha); });
    var ICO = { diagnostico: '📷', alerta: '⚠', accion: '✎', observacion: '✎', inspeccion: '🔍', recomendacion: '💬' };
    var cuerpo = $('#a-historial-cuerpo');
    if (!items.length) {
      cuerpo.innerHTML = '<p class="empty" data-sin-historial>' + (f === 'problemas' || f === 'todo' ? 'Aún no hay registros de problemas en ' + (v ? esc(CS.parcela(v).nombre) : 'tus parcelas') + '.' : 'Aún no hay registros en esta categoría.') + '</p>';
      return;
    }
    cuerpo.innerHTML = '<ul class="history" role="list">' + items.map(function (x) {
      return '<li data-hist-cat="' + x.h.categoria + '"><span class="hist-ico" aria-hidden="true">' + (ICO[x.h.categoria] || '•') + '</span><span><strong>' + esc(x.h.tipo) + '</strong><br><span class="small muted">' + esc(x.p.corto) + (x.h.gravedad ? ' · riesgo ' + x.h.gravedad : '') + '</span></span>' +
        CS.time(x.h.fecha, CS.dia) + (x.h.estado ? '<span class="tag ' + (x.h.estado === 'activo' ? 'tag-alert' : 'tag-ok') + '">' + CS.capital(x.h.estado) + '</span>' : '<span></span>') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---------- eventos ---------- */
  A.init = function () {
    initDiagnostico(); initSensores(); initRegistrar();
    $all('[data-a-filtro]').forEach(function (b) { b.addEventListener('click', function () { st.filtroParcelas = b.getAttribute('data-a-filtro'); renderParcelas(); }); });
    $all('[data-a-alertas]').forEach(function (b) { b.addEventListener('click', function () { st.filtroAlertas = b.getAttribute('data-a-alertas'); renderAlertas(); }); });
    $all('[data-a-hist]').forEach(function (b) { b.addEventListener('click', function () { st.filtroHist = b.getAttribute('data-a-hist'); renderHistorial(); }); });
    $('#a-hist-parcela').addEventListener('change', function (e) { st.histParcela = e.target.value; renderHistorial(); });
    $('#a-lotes').addEventListener('click', function (e) { var b = e.target.closest('[data-a-lote]'); if (b) { st.lote = b.getAttribute('data-a-lote'); renderMonitoreo(); } });
    $('#a-mapa').addEventListener('click', function (e) { var b = e.target.closest('[data-pin]'); if (b) CS.abrir(function () { return fichaParcela(b.getAttribute('data-pin')); }); });
    CS.accion('a-ficha', function (el) { CS.abrir(function () { return fichaParcela(el.getAttribute('data-id')); }); });
    CS.accion('a-alerta', function (el) { var id = el.getAttribute('data-id'); CS.abrir(function () { return fichaAlerta(id); }); });
    CS.accion('a-notif', function (el) {
      var n = CS.datos.notificaciones.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (n) CS.abrir(function () { return fichaParcela(n.parcelaId); });
    });
    CS.accion('a-confirmar', function (el) { confirmar(el.getAttribute('data-id'), true); });
    CS.accion('a-descartar', function (el) { confirmar(el.getAttribute('data-id'), false); });
    A.prepararHistorial = function (pid) { st.histParcela = pid || ''; st.filtroHist = 'todo'; };
  };
  A.render = function () {
    var opts = mias().map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('');
    ['#diag-parcela', '#lectura-parcela'].forEach(function (s) { var v = $(s).value; $(s).innerHTML = opts; if (v) $(s).value = v; });
    renderInicio(); renderParcelas(); renderAlertas(); renderRegistrar(); renderMonitoreo(); renderHistorial();
  };
  A.fichaParcela = fichaParcela; A.fichaAlerta = fichaAlerta;
})();
