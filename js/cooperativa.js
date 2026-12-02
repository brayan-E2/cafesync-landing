/* CaféSync · vista de la empresa o cooperativa (HU-033 a HU-048; pantallas W-01 a W-09). */
(function () {
  'use strict';
  var CS = window.CS, D = CS.D, U = CS.U;
  var $ = CS.$, $all = CS.$all, esc = CS.esc;
  var C = CS.vistas.cooperativa = {};
  var YO = D.USUARIOS.cooperativa;
  var st = { mapaRiesgo: 'todos', mapaSel: null, busqueda: '', riesgo: '', zona: '', ordenRiesgo: false, productor: '', sel: [], prodFiltro: 'todos', prodSel: null, alertas: 'activas', reporte: null };

  function zonas() { var z = []; CS.datos.parcelas.forEach(function (p) { if (z.indexOf(p.zona) === -1) z.push(p.zona); }); return z.sort(); }
  function opcionesZona(sel) { var v = $(sel).value; $(sel).innerHTML = '<option value="">Todas</option>' + zonas().map(function (z) { return '<option>' + esc(z) + '</option>'; }).join(''); $(sel).value = v; }
  function todasAlertas() {
    var l = [];
    CS.datos.parcelas.forEach(function (p) { p.alertas.forEach(function (a) { l.push({ p: p, a: a }); }); });
    return l.sort(function (x, y) { return new Date(y.a.fecha) - new Date(x.a.fecha); });
  }
  function productoresEnRiesgo() {
    return CS.datos.productores.map(function (pr) {
      var ps = CS.datos.parcelas.filter(function (p) { return p.productorId === pr.id; });
      var enr = ps.filter(function (p) { return CS.riesgoParcela(p) !== 'bajo'; });
      return { pr: pr, ps: ps, enr: enr, max: CS.maxRiesgo(ps.map(CS.riesgoParcela)) };
    });
  }

  /* ---------- W-01 Dashboard (HU-043, HU-034, HU-041, HU-037) ---------- */
  function renderDashboard() {
    var ps = CS.datos.parcelas, box = $('#c-dashboard-cuerpo');
    if (!ps.length) { box.innerHTML = '<p class="empty block" data-sin-indicadores>No hay información suficiente para mostrar indicadores.</p>'; return; }
    var cuenta = { alto: 0, medio: 0, bajo: 0 };
    ps.forEach(function (p) { cuenta[CS.riesgoParcela(p)]++; });
    var activas = todasAlertas().filter(function (x) { return CS.activa(x.a); });
    var conAlerta = ps.filter(function (p) { return CS.alertasActivas(p).length; }).length;
    var prodR = productoresEnRiesgo().filter(function (x) { return x.enr.length; }).length;
    var desact = ps.filter(CS.desactualizada).length;
    var ultima = ps.reduce(function (m, p) { return new Date(p.actualizada) > new Date(m) ? p.actualizada : m; }, ps[0].actualizada);
    var h = '<ul class="kpis" role="list" data-hu="HU-043">' + [
      ['Parcelas monitoreadas', ps.length, '', 'total'], ['Parcelas en riesgo alto', cuenta.alto, 'kpi-alto', 'alto'], ['Parcelas con alerta', conAlerta, '', 'con-alerta'],
      ['Alertas activas', activas.length, '', 'alertas'], ['Productores con parcelas en riesgo', prodR, '', 'productores'], ['Sin actualizar (+7 días)', desact, 'kpi-warn', 'desactualizadas']
    ].map(function (k) { return '<li class="kpi ' + k[2] + '" data-kpi="' + k[3] + '"><span class="kpi-value">' + k[1] + '</span><span class="kpi-label">' + k[0] + '</span></li>'; }).join('') + '</ul>';
    h += '<p class="small muted" data-indicadores-fecha>Indicadores calculados con la información más reciente registrada (' + CS.fecha(ultima) + ').</p>';
    var top = CS.ordenar(ps, 'riesgo').slice(0, 4);
    h += '<div class="split split-wide">';
    h += '<div class="block" data-hu="HU-034 · HU-037"><div class="block-head"><h4>Parcelas con mayor riesgo</h4><button type="button" class="btn btn-ghost btn-sm" data-accion="c-ver-todas">Ver todas</button></div>' +
      '<div class="table-wrap"><table class="data-table"><caption class="sr-only">Parcelas con mayor riesgo</caption><thead><tr><th scope="col">Parcela</th><th scope="col">Productor</th><th scope="col">Riesgo</th><th scope="col">Humedad</th><th scope="col">Alertas</th></tr></thead><tbody>' +
      top.map(function (p) { return '<tr class="row-' + CS.riesgoParcela(p) + '"><th scope="row" data-label="Parcela"><button type="button" class="link" data-accion="c-ficha" data-id="' + p.id + '">' + esc(p.nombre) + '</button></th><td data-label="Productor">' + esc(CS.productor(p.productorId).nombre) + '</td><td data-label="Riesgo">' + CS.badgeRiesgo(CS.riesgoParcela(p)) + '</td><td data-label="Humedad">' + (CS.lecturaVencida(p) ? 'Sin datos' : p.lectura.hum + ' %') + '</td><td data-label="Alertas">' + CS.alertasActivas(p).length + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
    var ns = CS.datos.notificaciones.filter(function (n) { return n.rol === 'cooperativa'; });
    h += '<div class="block notice-block" data-hu="HU-041"><div class="block-head"><h4>Alertas de riesgo alto</h4><span class="tag tag-alert">' + ns.length + ' avisos</span></div>' +
      (ns.length ? '<ul class="notif-list" id="notif-cooperativa">' + ns.slice(0, 5).map(function (n) {
        return '<li class="notif" data-notif="' + n.id + '"><div><p class="notif-title">' + CS.ICONOS.alto + ' ' + esc(n.titulo) + '</p><p>' + esc(n.texto) + '</p><p class="small muted">' + CS.time(n.fecha) + '</p></div>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-accion="c-ficha" data-id="' + n.parcelaId + '">Ver detalle</button></li>';
      }).join('') + '</ul>' : '<p class="empty" id="notif-cooperativa">No hay avisos de riesgo alto.</p>') + '</div></div>';
    var dias = [];
    for (var i = 13; i >= 0; i--) dias.push(Date.now() - i * D.DIA);
    var serie = { alto: [], medio: [], bajo: [] };
    dias.forEach(function (t, idx) {
      var c = { alto: 0, medio: 0, bajo: 0 };
      ps.forEach(function (p) { c[idx === dias.length - 1 ? CS.riesgoParcela(p) : CS.riesgoEn(p, t)]++; });
      serie.alto.push(c.alto); serie.medio.push(c.medio); serie.bajo.push(c.bajo);
    });
    h += '<div class="panel-grid"><div class="block" data-hu="HU-043"><h4>Estado de las parcelas en el tiempo (14 días)</h4>' + CS.grafico({
      series: [{ nombre: 'Riesgo bajo', color: CS.COLORES.bajo, valores: serie.bajo }, { nombre: 'Riesgo medio', color: CS.COLORES.medio, valores: serie.medio }, { nombre: 'Riesgo alto', color: CS.COLORES.alto, valores: serie.alto }],
      etiquetas: dias.map(function (t) { return CS.corto(new Date(t).toISOString()); }), min: 0, max: ps.length, alto: 170,
      aria: 'Cantidad de parcelas por nivel de riesgo en los últimos 14 días. Hoy: ' + cuenta.alto + ' alto, ' + cuenta.medio + ' medio, ' + cuenta.bajo + ' bajo.' }) + '</div>';
    h += '<div class="block" data-hu="HU-043"><h4>Distribución por nivel de riesgo</h4><ul class="bars" role="list" data-distribucion>' + ['bajo', 'medio', 'alto'].map(function (r) {
      return '<li><span class="bar-label">Riesgo ' + r + '</span><span class="bar-num" data-dist="' + r + '">' + cuenta[r] + '</span><span class="bar"><span class="bar-fill bar-' + r + '" style="width:' + Math.round(cuenta[r] / ps.length * 100) + '%"></span></span></li>';
    }).join('') + '</ul></div></div>';
    box.innerHTML = h;
  }

  /* ---------- W-02 Mapa (HU-038) ---------- */
  function renderMapa() {
    opcionesZona('#c-mapa-zona');
    var tipos = []; todasAlertas().forEach(function (x) { if (CS.activa(x.a) && tipos.indexOf(x.a.tipo) === -1) tipos.push(x.a.tipo); });
    var vt = $('#c-mapa-tipo').value;
    $('#c-mapa-tipo').innerHTML = '<option value="">Todos</option>' + tipos.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join(''); $('#c-mapa-tipo').value = vt;
    var z = $('#c-mapa-zona').value, t = $('#c-mapa-tipo').value;
    $all('[data-c-mapa-riesgo]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-c-mapa-riesgo') === st.mapaRiesgo)); });
    var ps = CS.datos.parcelas.filter(function (p) {
      return (st.mapaRiesgo === 'todos' || CS.riesgoParcela(p) === st.mapaRiesgo) && (!z || p.zona === z) && (!t || CS.alertasActivas(p).some(function (a) { return a.tipo === t; }));
    });
    $('#c-mapa-cuerpo').innerHTML = CS.mapa(ps, { sel: st.mapaSel, aria: 'Mapa de parcelas afiliadas' });
    var sinUb = ps.filter(function (p) { return !p.ubicacion; });
    $('#c-mapa-msg').innerHTML = !ps.length ? '<span data-mapa-vacio>No hay parcelas que coincidan con el filtro.</span>' :
      'Mostrando ' + (ps.length - sinUb.length) + ' parcela(s) en el mapa' + (st.mapaRiesgo !== 'todos' ? ' con riesgo ' + st.mapaRiesgo : '') + '.' + (sinUb.length ? ' Sin ubicación registrada: ' + sinUb.map(function (p) { return esc(p.nombre); }).join(', ') + '.' : '');
    var porZona = {};
    CS.datos.parcelas.forEach(function (p) { if (CS.riesgoParcela(p) !== 'bajo') { porZona[p.zona] = porZona[p.zona] || { n: 0, max: 'bajo' }; porZona[p.zona].n++; porZona[p.zona].max = CS.maxRiesgo([porZona[p.zona].max, CS.riesgoParcela(p)]); } });
    var zs = Object.keys(porZona).sort(function (a, b) { return (CS.ORDEN[porZona[b].max] - CS.ORDEN[porZona[a].max]) || porZona[b].n - porZona[a].n; });
    $('#c-mapa-zonas').innerHTML = '<h4>Zonas con más riesgo</h4>' + (zs.length ? '<ul class="mini-list" data-zonas-riesgo>' + zs.map(function (k) { return '<li>' + CS.punto(porZona[k].max) + '<strong>' + esc(k) + '</strong> · ' + porZona[k].n + ' parcela(s) en riesgo</li>'; }).join('') + '</ul>' : '<p class="small muted">Ninguna zona con parcelas en riesgo.</p>');
    var p = st.mapaSel && CS.parcela(st.mapaSel);
    $('#c-mapa-resumen').innerHTML = p ? CS.resumenMapa(p, 'c-ficha') : '<p class="muted">Selecciona un punto para ver el resumen de la parcela.</p>';
  }

  /* ---------- W-03 Parcelas (HU-033, HU-034, HU-037, HU-042) y W-04 comparar (HU-047) ---------- */
  function renderParcelas() {
    opcionesZona('#c-filtro-zona');
    var todas = CS.datos.parcelas;
    $('#cooperativa-vacio').hidden = todas.length > 0;
    var q = st.busqueda.toLowerCase();
    var lista = todas.filter(function (p) {
      return (!st.riesgo || CS.riesgoParcela(p) === st.riesgo) && (!st.zona || p.zona === st.zona) && (!st.productor || p.productorId === st.productor) &&
        (!q || (p.nombre + ' ' + CS.productor(p.productorId).nombre).toLowerCase().indexOf(q) !== -1);
    });
    lista = st.ordenRiesgo ? CS.ordenar(lista, 'riesgo') : CS.ordenar(lista, 'nombre');
    $('#c-ordenar-riesgo').setAttribute('aria-pressed', String(st.ordenRiesgo));
    var msg = [];
    if (st.productor) msg.push('Parcelas de ' + esc(CS.productor(st.productor).nombre) + ' <button type="button" class="link" data-accion="c-quitar-productor">Quitar filtro</button>');
    if (todas.length && !lista.length) msg.push('<span data-sin-resultados>' + (st.riesgo ? 'No hay parcelas con riesgo ' + st.riesgo + '.' : 'No se encontraron parcelas que coincidan.') + '</span>');
    else if (st.riesgo || st.zona || q) msg.push('Mostrando ' + lista.length + ' de ' + todas.length + ' parcelas.');
    $('#c-parcelas-msg').innerHTML = msg.join(' ');
    $('#tabla-cooperativa').closest('.table-wrap').hidden = !lista.length;
    $('#tabla-cooperativa tbody').innerHTML = lista.map(function (p) {
      var r = CS.riesgoParcela(p), sin = CS.lecturaVencida(p), fav = !sin && CS.riesgoAmbiental(p.lectura) !== 'bajo';
      return '<tr class="row-' + r + '" data-parcela="' + p.id + '">' +
        '<td><input type="checkbox" data-c-sel="' + p.id + '" aria-label="Seleccionar ' + esc(p.nombre) + ' para comparar"' + (st.sel.indexOf(p.id) !== -1 ? ' checked' : '') + '></td>' +
        '<th scope="row" data-label="Parcela">' + esc(p.nombre) + '</th>' +
        '<td data-label="Productor">' + esc(CS.productor(p.productorId).nombre) + '</td>' +
        '<td data-label="Zona">' + esc(p.zona) + '</td>' +
        '<td data-label="Estado">' + CS.badgeEstado(CS.estadoParcela(p)) + '</td>' +
        '<td data-label="Riesgo">' + CS.badgeRiesgo(r) + '</td>' +
        '<td data-label="Motivo">' + esc(CS.motivo(p)) + '</td>' +
        '<td data-label="Humedad" data-ambiente="' + (sin ? 'sin-datos' : (fav ? 'riesgo' : 'normal')) + '">' + (sin ? '<span class="tag">Sin datos disponibles</span>' : p.lectura.hum + ' %' + (fav ? ' <span class="tag tag-alert">Favorable para plagas</span>' : ' <span class="tag tag-ok">Normal</span>')) + '</td>' +
        '<td data-label="Temp.">' + (sin ? '—' : CS.num(p.lectura.temp) + ' °C') + '</td>' +
        '<td data-label="Alertas">' + CS.alertasActivas(p).length + '</td>' +
        '<td data-label="Actualización">' + CS.filaFecha(p) + '</td>' +
        '<td><button type="button" class="btn btn-secondary btn-sm" data-accion="c-ficha" data-id="' + p.id + '">Ver detalle<span class="sr-only"> de ' + esc(p.nombre) + '</span></button></td></tr>';
    }).join('');
    $('#c-btn-comparar').textContent = 'Comparar (' + st.sel.length + ')';
    if (!$('#c-comparar').hidden) $('#c-comparar-cuerpo').innerHTML = CS.htmlComparar(st.sel, 'cooperativa');
  }

  /* ---------- W-06 Productores (HU-036, HU-044) ---------- */
  function renderProductores() {
    $all('[data-c-prod]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-c-prod') === st.prodFiltro)); });
    var l = productoresEnRiesgo();
    if (st.prodFiltro === 'riesgo') l = l.filter(function (x) { return x.enr.length; }).sort(function (a, b) { return CS.ORDEN[b.max] - CS.ORDEN[a.max] || b.enr.length - a.enr.length; });
    var box = $('#c-productores-tabla');
    if (!l.length) { box.innerHTML = '<p class="empty" data-sin-productores>' + (st.prodFiltro === 'riesgo' ? 'No hay productores con parcelas en riesgo.' : 'Aún no hay productores afiliados.') + '</p>'; }
    else box.innerHTML = '<div class="table-wrap"><table class="data-table" id="tabla-productores"><caption class="sr-only">Productores afiliados</caption><thead><tr><th scope="col">Productor</th><th scope="col">Zona</th><th scope="col">Parcelas</th><th scope="col">En riesgo</th><th scope="col">Riesgo máx.</th><th scope="col">Contacto</th><th scope="col"><span class="sr-only">Ver</span></th></tr></thead><tbody>' +
      l.map(function (x) {
        return '<tr data-productor="' + x.pr.id + '"' + (st.prodSel === x.pr.id ? ' class="is-sel"' : '') + '><th scope="row" data-label="Productor">' + esc(x.pr.nombre) + '</th><td data-label="Zona">' + esc(x.pr.zona) + '</td><td data-label="Parcelas">' + x.ps.length + '</td><td data-label="En riesgo" data-en-riesgo>' + x.enr.length + '</td><td data-label="Riesgo máx.">' + CS.badgeRiesgo(x.max) + '</td><td data-label="Contacto">' + esc(x.pr.telefono) + '</td>' +
          '<td><button type="button" class="btn btn-secondary btn-sm" data-accion="c-productor" data-id="' + x.pr.id + '">Ver<span class="sr-only"> ' + esc(x.pr.nombre) + '</span></button></td></tr>';
      }).join('') + '</tbody></table></div>';
    if (st.prodSel) renderProductor(st.prodSel, false);
  }
  function renderProductor(id, foco) {
    var pr = CS.productor(id), ps = CS.datos.parcelas.filter(function (p) { return p.productorId === id; });
    var alertas = [], hist = [];
    ps.forEach(function (p) {
      CS.alertasActivas(p).forEach(function (a) { alertas.push({ p: p, a: a }); });
      CS.problemas(p).forEach(function (h) { hist.push({ p: p, h: h }); });
    });
    hist.sort(function (a, b) { return new Date(b.h.fecha) - new Date(a.h.fecha); });
    var enr = ps.filter(function (p) { return CS.riesgoParcela(p) !== 'bajo'; });
    var box = $('#productor-detalle');
    box.innerHTML = '<article class="producer-detail" data-detalle-productor="' + id + '"><h4>' + esc(pr.nombre) + '</h4>' +
      '<p class="small muted">' + esc(pr.ubicacion) + ' · ' + ps.length + ' parcela(s) · ' + CS.num(ps.reduce(function (s, p) { return s + p.hectareas; }, 0)) + ' ha en total · Tel. ' + esc(pr.telefono) + ' · Afiliado desde ' + esc(pr.afiliadoDesde) + '</p>' +
      '<h5>Parcelas</h5><ul class="mini-list">' + ps.map(function (p) { return '<li>' + CS.punto(CS.riesgoParcela(p)) + '<strong>' + esc(p.nombre) + '</strong> ' + CS.badgeRiesgo(CS.riesgoParcela(p)) + ' <span class="small muted">' + CS.alertasActivas(p).length + ' alerta(s)</span> <button type="button" class="link" data-accion="c-ficha" data-id="' + p.id + '">Ver detalle<span class="sr-only"> de ' + esc(p.nombre) + '</span></button></li>'; }).join('') + '</ul>' +
      '<h5>Alertas activas</h5>' + (alertas.length ? '<ul class="mini-list">' + alertas.map(function (x) { return '<li>' + CS.badgeRiesgo(x.a.riesgo) + ' ' + esc(x.a.tipo) + ' · ' + esc(x.p.nombre) + ' · ' + CS.dia(x.a.fecha) + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Sin alertas activas.</p>') +
      '<h5>Historial de problemas</h5>' + (hist.length ? '<ul class="mini-list">' + hist.map(function (x) { return '<li>' + esc(x.h.tipo) + ' · ' + esc(x.p.nombre) + ' · ' + CS.dia(x.h.fecha) + ' · ' + esc(x.h.estado || 'registrado') + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Sin registros.</p>') +
      (enr.length ? '<button type="button" class="btn btn-primary" data-accion="c-ver-parcelas-productor" data-id="' + id + '">Ver parcelas en riesgo del productor (' + enr.length + ')</button>' : '<button type="button" class="btn btn-secondary" data-accion="c-ver-parcelas-productor" data-id="' + id + '">Ver parcelas del productor</button>') +
      '</article>';
    if (foco) box.focus();
  }

  /* ---------- W-07 Alertas (HU-035, HU-040, HU-041) ---------- */
  function renderAlertas() {
    var fp = $('#f-alerta-productor'), fpa = $('#f-alerta-parcela'), vp = fp.value, vpa = fpa.value;
    fp.innerHTML = '<option value="">Todos</option>' + CS.datos.productores.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('');
    fpa.innerHTML = '<option value="">Todas</option>' + CS.datos.parcelas.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('');
    fp.value = vp; fpa.value = vpa;
    $('#c-aviso-alto').checked = !!CS.datos.ajustes.avisoRiesgoAlto;
    $all('[data-c-al]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-c-al') === st.alertas)); });
    var fr = $('#f-alerta-riesgo').value, fo = $('#f-alerta-origen').value;
    var l = todasAlertas().filter(function (x) {
      var ok = st.alertas === 'revisadas' ? !CS.activa(x.a) : CS.activa(x.a);
      if (st.alertas === 'alto') ok = ok && x.a.riesgo === 'alto';
      return ok && (!fp.value || x.p.productorId === fp.value) && (!fpa.value || x.p.id === fpa.value) && (!fr || x.a.riesgo === fr) && (!fo || x.a.origen === fo);
    });
    $('#c-alertas-tabla').innerHTML = l.length ? '<div class="table-wrap"><table class="data-table" id="tabla-alertas"><caption class="sr-only">Alertas de productores</caption><thead><tr><th scope="col">Alerta</th><th scope="col">Productor</th><th scope="col">Parcela</th><th scope="col">Origen</th><th scope="col">Riesgo</th><th scope="col">Estado</th><th scope="col">Fecha</th><th scope="col"><span class="sr-only">Acciones</span></th></tr></thead><tbody>' +
      l.map(function (x) {
        var t = CS.tendencia(CS.registrosOrdenados(x.a));
        return '<tr class="row-' + x.a.riesgo + '" data-alerta="' + x.a.id + '"><th scope="row" data-label="Alerta">' + esc(x.a.tipo) + (t === 'aumentando' ? ' <span class="tag tag-alert" data-creciente>En aumento</span>' : '') + '</th><td data-label="Productor">' + esc(CS.productor(x.p.productorId).nombre) + '</td><td data-label="Parcela">' + esc(x.p.nombre) + '</td><td data-label="Origen">' + esc(x.a.origen) + '</td><td data-label="Riesgo">' + CS.badgeRiesgo(x.a.riesgo) + '</td><td data-label="Estado">' + CS.badgeAlerta(x.a.estado) + '</td><td data-label="Fecha">' + CS.time(x.a.fecha, CS.dia) + '</td>' +
          '<td><div class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-accion="c-evolucion" data-id="' + x.a.id + '">Ver evolución</button><button type="button" class="btn btn-ghost btn-sm" data-accion="c-ficha" data-id="' + x.p.id + '">Ver parcela</button></div></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="empty" data-sin-alertas>No hay alertas que coincidan con el filtro.</p>';
    var dias = [], vals = [];
    for (var i = 29; i >= 0; i--) {
      var t0 = Date.now() - i * D.DIA; dias.push(CS.corto(new Date(t0).toISOString()));
      vals.push(todasAlertas().filter(function (x) { return new Date(x.a.registros[0] ? CS.registrosOrdenados(x.a)[0].fecha : x.a.fecha).getTime() <= t0 && (CS.activa(x.a) || new Date(x.a.fecha).getTime() > t0); }).length);
    }
    $('#c-alertas-grafico').innerHTML = CS.grafico({ series: [{ nombre: 'Alertas activas', color: CS.COLORES.alto, valores: vals }], etiquetas: dias, min: 0, alto: 150,
      aria: 'Alertas activas en los últimos 30 días: de ' + vals[0] + ' a ' + vals[vals.length - 1] }) +
      '<p class="small muted">Las alertas activas pasaron de ' + vals[0] + ' a ' + vals[vals.length - 1] + ' en los últimos 30 días.</p>';
  }
  function verEvolucion(id) {
    var x = CS.buscarAlerta(id), box = $('#c-evolucion');
    box.innerHTML = '<div class="subpanel" data-evolucion="' + id + '"><h4>' + esc(x.a.tipo) + ' · ' + esc(x.p.nombre) + '</h4>' + CS.htmlEvolucion(x.a, 'cooperativa') + '</div>';
    box.focus();
  }

  /* ---------- W-09 Actualizar parcela y alerta (HU-048) ---------- */
  CS.htmlActualizar = function (p) {
    var act = CS.alertasActivas(p), r = CS.riesgoParcela(p);
    var h = '<form class="form" id="form-actualizar" novalidate data-parcela="' + p.id + '" data-hu="HU-048">' +
      '<fieldset class="field"><legend>Estado de la parcela (nivel de riesgo) *</legend><div class="segmented">' +
      ['bajo', 'medio', 'alto'].map(function (v) { return '<label><input type="radio" name="act-riesgo" value="' + v + '"' + (v === r ? ' checked' : '') + '> ' + CS.capital(v) + '</label>'; }).join('') + '</div></fieldset>';
    if (act.length) {
      h += '<div class="field-row"><div class="field"><label for="act-alerta">Alerta</label><select id="act-alerta">' + act.map(function (a) { return '<option value="' + a.id + '">' + esc(a.tipo + (a.zona ? ' · ' + a.zona.nombre : '')) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="act-estado-alerta">Estado de la alerta</label><select id="act-estado-alerta">' + ['nueva', 'en_atencion', 'confirmada', 'revisada', 'resuelta'].map(function (e) { return '<option value="' + e + '"' + (e === act[0].estado ? ' selected' : '') + '>' + CS.ESTADOS_ALERTA[e] + '</option>'; }).join('') + '</select></div></div>';
    } else h += '<p class="small muted">La parcela no tiene alertas activas.</p>';
    h += '<div class="field"><label for="act-revision">Próxima revisión</label><input type="date" id="act-revision" min="' + CS.hoyISO() + '" value="' + (p.proximaRevision || '') + '"></div>' +
      '<div class="field"><label for="act-comentario">Comentario *</label><textarea id="act-comentario" rows="2" maxlength="300" placeholder="Ej.: Visita programada para el 6 de octubre."></textarea></div>' +
      '<p class="field-error" id="act-error" role="alert"></p>' +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">Guardar cambios</button><button type="button" class="btn btn-secondary" data-accion="cerrar-dialogo">Cancelar</button></div>' +
      '<div class="status" id="act-ok" role="status" aria-live="polite"></div></form>';
    h += '<h4>Registro de actualizaciones</h4>' + (p.actualizaciones.length ? '<ul class="mini-list" data-actualizaciones>' + p.actualizaciones.slice(0, 8).map(function (u) { return '<li>' + CS.time(u.fecha) + ' · <strong>' + esc(u.usuario) + '</strong> · ' + esc(u.cambio) + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Sin actualizaciones registradas.</p>');
    return h;
  };
  function guardarActualizacion(f) {
    var p = CS.parcela(f.getAttribute('data-parcela')), err = $('#act-error');
    var r = f.querySelector('input[name="act-riesgo"]:checked'), com = $('#act-comentario').value.trim();
    $all('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });
    if (!r) { err.textContent = 'Falta el campo obligatorio: estado de la parcela.'; return; }
    if (!com) { err.textContent = 'Falta el campo obligatorio: comentario de la actualización.'; $('#act-comentario').setAttribute('aria-invalid', 'true'); $('#act-comentario').focus(); return; }
    err.textContent = '';
    var cambios = ['Riesgo de la parcela: ' + r.value];
    CS.mutar(p, function () {
      p.riesgoManual = r.value;
      if ($('#act-alerta')) {
        var a = CS.alerta(p, $('#act-alerta').value), e = $('#act-estado-alerta').value;
        if (a.estado !== e) { cambios.push('Alerta “' + a.tipo + '”: ' + CS.ESTADOS_ALERTA[a.estado] + ' → ' + CS.ESTADOS_ALERTA[e]); a.estado = e; }
        if (e === 'resuelta') p.historial.forEach(function (hh) { if (hh.estado === 'activo' && hh.tipo.indexOf(a.tipo.split(' ')[1] || a.tipo) !== -1) hh.estado = 'resuelto'; });
      }
      var rev = $('#act-revision').value;
      if (rev) { p.proximaRevision = rev; cambios.push('Próxima revisión: ' + CS.dia(CS.isoDesdeFecha(rev))); }
      cambios.push(com);
    }, YO, '');
    p.actualizaciones[0].cambio = cambios.join(' · ');
    CS.guardar();
    CS.renderTodo();
    var ok = $('#act-ok');
    if (ok) ok.innerHTML = '<span data-actualizacion-ok>Cambios guardados el ' + CS.fecha(p.actualizada) + ' por ' + esc(YO) + '. Ya se reflejan en el dashboard y en el detalle de la parcela.</span>';
    CS.toast('Información de ' + p.nombre + ' actualizada.');
  }

  /* ---------- W-08 Reportes (HU-046) ---------- */
  function initReporte() {
    var hoy = CS.hoyISO(), d = new Date(Date.now() - 30 * D.DIA); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    $('#rep-hasta').value = hoy; $('#rep-desde').value = d.toISOString().slice(0, 10);
    $('#form-reporte').addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#rep-error'), de = $('#rep-desde'), ha = $('#rep-hasta');
      [de, ha].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (!de.value || !ha.value) { err.textContent = 'Falta el campo obligatorio: período del reporte (fecha desde y hasta).'; (de.value ? ha : de).setAttribute('aria-invalid', 'true'); (de.value ? ha : de).focus(); $('#rep-preview').innerHTML = '<p class="muted">No se generó el reporte.</p>'; st.reporte = null; return; }
      if (de.value > ha.value) { err.textContent = 'La fecha “desde” no puede ser posterior a la fecha “hasta”.'; de.setAttribute('aria-invalid', 'true'); de.focus(); return; }
      err.textContent = '';
      generarReporte(de.value, ha.value);
    });
    CS.accion('c-descargar', function () {
      if (!st.reporte) return;
      var r = st.reporte;
      if (r.formato === 'pdf') CS.descargar(CS.pdf(r.titulo, r.lineas), 'cafesync-reporte-' + r.desde + '_' + r.hasta + '.pdf');
      else CS.descargar(CS.csv(r.filas), 'cafesync-reporte-' + r.desde + '_' + r.hasta + '.csv');
      $('#rep-ok').textContent = 'Descarga iniciada (' + (r.formato === 'pdf' ? 'PDF' : 'Excel/CSV') + ').';
    });
  }
  function generarReporte(desde, hasta) {
    var z = $('#rep-zona').value, pr = $('#rep-productor').value, t0 = new Date(desde + 'T00:00:00'), t1 = new Date(hasta + 'T23:59:59');
    var cont = $all('input[name="rep-cont"]:checked').map(function (c) { return c.value; });
    var formato = document.querySelector('input[name="rep-formato"]:checked').value;
    var ps = CS.datos.parcelas.filter(function (p) { return (!z || p.zona === z) && (!pr || p.productorId === pr); });
    function enRango(f) { var t = new Date(f); return t >= t0 && t <= t1; }
    var lineas = [{ texto: 'Cooperativa Valle Verde · Período: ' + CS.dia(t0.toISOString()) + ' al ' + CS.dia(t1.toISOString()) + (z ? ' · Zona: ' + z : '') + (pr ? ' · Productor: ' + CS.productor(pr).nombre : '') }, { texto: 'Generado por ' + YO + ' el ' + CS.fecha(new Date().toISOString()) }, ''];
    var filas = [['Parcela', 'Productor', 'Zona', 'Estado', 'Riesgo', 'Alertas activas', 'Alertas en el período', 'Intervenciones en el período', 'Humedad (%)', 'Temperatura (°C)', 'Última actualización']];
    var html = '<h4>Reporte del estado de las parcelas</h4><p class="small">' + esc(lineas[0].texto) + '</p>';
    var resumen = { alto: 0, medio: 0, bajo: 0 };
    ps.forEach(function (p) { resumen[CS.riesgoParcela(p)]++; });
    lineas.push({ texto: 'Resumen: ' + ps.length + ' parcelas · riesgo alto ' + resumen.alto + ' · medio ' + resumen.medio + ' · bajo ' + resumen.bajo, estilo: 'h' });
    html += '<p data-reporte-resumen><strong>' + ps.length + ' parcelas</strong> · riesgo alto ' + resumen.alto + ' · medio ' + resumen.medio + ' · bajo ' + resumen.bajo + '</p>';
    html += '<div class="table-wrap"><table class="data-table" data-reporte><caption class="sr-only">Vista previa del reporte</caption><thead><tr><th scope="col">Parcela</th><th scope="col">Estado</th><th scope="col">Riesgo</th><th scope="col">Alertas</th><th scope="col">Intervenciones</th></tr></thead><tbody>';
    ps.forEach(function (p) {
      var al = p.alertas.filter(function (a) { return a.registros.some(function (r) { return enRango(r.fecha); }) || enRango(a.fecha); });
      var iv = p.acciones.filter(function (c) { return enRango(c.fecha); });
      var r = CS.riesgoParcela(p), sin = CS.lecturaVencida(p);
      filas.push([p.nombre, CS.productor(p.productorId).nombre, p.zona, CS.ESTADOS[CS.estadoParcela(p)], r, CS.alertasActivas(p).length, al.length, iv.length, sin ? 'sin datos' : p.lectura.hum, sin ? 'sin datos' : p.lectura.temp, CS.fecha(p.actualizada)]);
      lineas.push({ texto: p.nombre + ' (' + CS.productor(p.productorId).nombre + ', ' + p.zona + ')', estilo: 'h' });
      if (cont.indexOf('estado') !== -1) lineas.push('  Estado: ' + CS.ESTADOS[CS.estadoParcela(p)] + ' · Riesgo ' + r + ' · Motivo: ' + CS.motivo(p) + ' · Actualizada: ' + CS.fecha(p.actualizada));
      if (cont.indexOf('alertas') !== -1) al.forEach(function (a) { var t = CS.tendencia(CS.registrosOrdenados(a)); lineas.push('  Alerta: ' + a.tipo + ' · riesgo ' + a.riesgo + ' · ' + CS.ESTADOS_ALERTA[a.estado] + ' · ' + CS.dia(a.fecha) + (t ? ' · tendencia: ' + t : '')); });
      if (cont.indexOf('intervenciones') !== -1) iv.forEach(function (c) { lineas.push('  Intervención: ' + c.tipo + ' · ' + CS.dia(c.fecha) + ' · ' + c.responsable + ' · problema: ' + (c.problema || '-')); });
      if (cont.indexOf('ambiente') !== -1) lineas.push('  Condiciones: ' + (sin ? 'sin datos recientes' : p.lectura.hum + ' % de humedad, ' + p.lectura.temp + ' °C'));
      lineas.push('');
      html += '<tr class="row-' + r + '"><th scope="row" data-label="Parcela">' + esc(p.nombre) + '</th><td data-label="Estado">' + CS.badgeEstado(CS.estadoParcela(p)) + '</td><td data-label="Riesgo">' + CS.badgeRiesgo(r) + '</td><td data-label="Alertas">' + al.length + '</td><td data-label="Intervenciones">' + iv.length + '</td></tr>';
    });
    html += '</tbody></table></div><button type="button" class="btn btn-primary" data-accion="c-descargar" data-reporte-descarga>Descargar ' + (formato === 'pdf' ? 'PDF' : 'Excel (CSV)') + '</button>';
    st.reporte = { titulo: 'CaféSync · Reporte del estado de las parcelas', lineas: lineas, filas: filas, formato: formato, desde: desde, hasta: hasta };
    $('#rep-preview').innerHTML = html;
    $('#rep-ok').innerHTML = '<span data-reporte-ok>Reporte generado con ' + ps.length + ' parcela(s). Ya puedes descargarlo.</span>';
    $('#rep-preview').focus();
  }

  /* ---------- eventos ---------- */
  C.init = function () {
    $all('[data-c-mapa-riesgo]').forEach(function (b) { b.addEventListener('click', function () { st.mapaRiesgo = b.getAttribute('data-c-mapa-riesgo'); renderMapa(); }); });
    ['#c-mapa-zona', '#c-mapa-tipo'].forEach(function (s) { $(s).addEventListener('change', renderMapa); });
    $('#c-mapa-cuerpo').addEventListener('click', function (e) { var b = e.target.closest('[data-pin]'); if (b) { st.mapaSel = b.getAttribute('data-pin'); renderMapa(); var n = $('#c-mapa-cuerpo [data-pin="' + st.mapaSel + '"]'); if (n) n.focus(); } });
    $('#c-buscar-parcela').addEventListener('submit', function (e) { e.preventDefault(); st.busqueda = $('#c-buscar-parcela-input').value.trim(); renderParcelas(); });
    $('#c-buscar-parcela-input').addEventListener('search', function () { if (!this.value) { st.busqueda = ''; renderParcelas(); } });
    $('#c-filtro-riesgo').addEventListener('change', function (e) { st.riesgo = e.target.value; renderParcelas(); });
    $('#c-filtro-zona').addEventListener('change', function (e) { st.zona = e.target.value; renderParcelas(); });
    $('#c-ordenar-riesgo').addEventListener('click', function () { st.ordenRiesgo = !st.ordenRiesgo; renderParcelas(); });
    $('#tabla-cooperativa').addEventListener('change', function (e) {
      var c = e.target.closest('[data-c-sel]'); if (!c) return;
      var id = c.getAttribute('data-c-sel');
      st.sel = st.sel.filter(function (x) { return x !== id; }); if (c.checked) st.sel.push(id);
      $('#c-btn-comparar').textContent = 'Comparar (' + st.sel.length + ')'; $('#c-comparar-error').textContent = '';
    });
    $('#c-btn-comparar').addEventListener('click', function () {
      if (st.sel.length < 2) { $('#c-comparar-error').textContent = 'Debes seleccionar al menos dos parcelas para compararlas.'; $('#c-comparar').hidden = true; return; }
      $('#c-comparar-error').textContent = ''; $('#c-comparar').hidden = false;
      $('#c-comparar-cuerpo').innerHTML = CS.htmlComparar(st.sel, 'cooperativa'); $('#c-comparar-titulo').focus();
    });
    $('#c-comparar-cerrar').addEventListener('click', function () { $('#c-comparar').hidden = true; });
    $all('[data-c-prod]').forEach(function (b) { b.addEventListener('click', function () { st.prodFiltro = b.getAttribute('data-c-prod'); renderProductores(); }); });
    $('#buscar-coop').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('#buscar-coop-input').value.trim().toLowerCase(), msg = $('#buscar-coop-msg');
      if (!q) { msg.textContent = 'Escribe el nombre de un productor o de una parcela.'; return; }
      var pr = CS.datos.productores.filter(function (p) { return p.nombre.toLowerCase().indexOf(q) !== -1; })[0];
      if (!pr) { var pa = CS.datos.parcelas.filter(function (p) { return p.nombre.toLowerCase().indexOf(q) !== -1; })[0]; if (pa) pr = CS.productor(pa.productorId); }
      if (!pr) { msg.innerHTML = '<span data-sin-resultados>No se encontraron resultados para “' + esc($('#buscar-coop-input').value.trim()) + '”.</span>'; st.prodSel = null; $('#productor-detalle').innerHTML = '<p class="muted">Sin resultados.</p>'; return; }
      msg.textContent = 'Resultado: ' + pr.nombre + '.';
      st.prodSel = pr.id; renderProductores(); renderProductor(pr.id, true);
    });
    ['#f-alerta-productor', '#f-alerta-parcela', '#f-alerta-riesgo', '#f-alerta-origen'].forEach(function (s) { $(s).addEventListener('change', renderAlertas); });
    $all('[data-c-al]').forEach(function (b) { b.addEventListener('click', function () { st.alertas = b.getAttribute('data-c-al'); renderAlertas(); }); });
    $('#c-aviso-alto').addEventListener('change', function (e) { CS.datos.ajustes.avisoRiesgoAlto = e.target.checked; CS.guardar(); CS.toast(e.target.checked ? 'Recibirás un aviso cuando una parcela pase a riesgo alto.' : 'Avisos de riesgo alto desactivados.'); });
    CS.accion('c-ficha', function (el) { var id = el.getAttribute('data-id'); CS.vistas.tecnico.irPestana('resumen'); CS.abrir(function () { return CS.fichaGestion(id, 'cooperativa'); }); });
    CS.accion('c-ver-todas', function () { st.riesgo = ''; st.ordenRiesgo = true; $('#c-filtro-riesgo').value = ''; CS.ir('cooperativa', 'parcelas'); });
    CS.accion('c-productor', function (el) { st.prodSel = el.getAttribute('data-id'); renderProductores(); renderProductor(st.prodSel, true); });
    CS.accion('c-ver-parcelas-productor', function (el) {
      var id = el.getAttribute('data-id'), enr = CS.datos.parcelas.filter(function (p) { return p.productorId === id && CS.riesgoParcela(p) !== 'bajo'; });
      st.productor = id; st.riesgo = ''; st.ordenRiesgo = true; $('#c-filtro-riesgo').value = '';
      if (enr.length === 1) { CS.ir('cooperativa', 'parcelas'); CS.abrir(function () { return CS.fichaGestion(enr[0].id, 'cooperativa'); }); return; }
      CS.ir('cooperativa', 'parcelas');
    });
    CS.accion('c-quitar-productor', function () { st.productor = ''; renderParcelas(); });
    CS.accion('c-evolucion', function (el) { verEvolucion(el.getAttribute('data-id')); });
    document.addEventListener('submit', function (e) { if (e.target.id === 'form-actualizar') { e.preventDefault(); guardarActualizacion(e.target); } });
    initReporte();
  };
  C.render = function () {
    renderDashboard(); renderMapa(); renderParcelas(); renderProductores(); renderAlertas();
    opcionesZona('#rep-zona');
    var v = $('#rep-productor').value;
    $('#rep-productor').innerHTML = '<option value="">Todos</option>' + CS.datos.productores.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nombre) + '</option>'; }).join('');
    $('#rep-productor').value = v;
  };
  C.state = st;
})();
