/* CaféSync · vista del técnico de campo (HU-017 a HU-032; pantallas MT-01 a MT-05)
   y ficha de parcela de gestión compartida con la cooperativa (W-05). */
(function () {
  'use strict';
  var CS = window.CS, D = CS.D, U = CS.U;
  var $ = CS.$, $all = CS.$all, esc = CS.esc;
  var T = CS.vistas.tecnico = {};
  var YO = D.USUARIOS.tecnico;
  var st = { orden: 'nombre', busqueda: '', sel: [], mapaSel: null, fichaTab: 'resumen', fotosSel: [], histTipo: '', histDesde: '', histHasta: '' };
  try { st.orden = sessionStorage.getItem('cafesync-orden') || 'nombre'; } catch (e) { /* noop */ }

  function asignadas() { return CS.datos.parcelas.filter(function (p) { return p.tecnico; }); }
  function coincide(p, q) {
    if (!q) return true;
    return (p.nombre + ' ' + CS.productor(p.productorId).nombre).toLowerCase().indexOf(q.toLowerCase()) !== -1;
  }
  CS.ordenar = function (lista, criterio) {
    var l = lista.slice();
    if (criterio === 'riesgo') l.sort(function (a, b) { return (CS.ORDEN[CS.riesgoParcela(b)] - CS.ORDEN[CS.riesgoParcela(a)]) || (CS.ultimaAlerta(b) - CS.ultimaAlerta(a)); });
    else if (criterio === 'actualizacion') l.sort(function (a, b) { return new Date(b.actualizada) - new Date(a.actualizada); });
    else l.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    return l;
  };
  CS.filaFecha = function (p) { return CS.time(p.actualizada) + (CS.desactualizada(p) ? ' <span class="tag tag-warn" data-desactualizada>Desactualizada</span>' : ''); };

  /* ---------- MT-01 Visitas pendientes (HU-027) ---------- */
  function renderVisitas(todas) {
    var urg = [], obs = [];
    todas.forEach(function (p) {
      var pend = CS.alertasActivas(p).filter(function (a) { return a.riesgo === 'alto' && !p.acciones.some(function (c) { return c.alertaId === a.id || (new Date(c.fecha) > new Date(a.fecha) && /inspecci/i.test(c.tipo)); }); });
      if (pend.length) urg.push({ p: p, a: pend[0] });
      else if (CS.riesgoParcela(p) === 'medio' || CS.estadoParcela(p) !== 'normal') obs.push(p);
    });
    var box = $('#visitas-pendientes'), h = '';
    if (!urg.length) h = '<p class="empty" data-sin-visitas>No hay visitas urgentes por realizar.</p>';
    else h = '<ul class="visit-list" role="list">' + urg.map(function (u) {
      return '<li class="visit" data-visita="' + u.p.id + '">' + CS.badgeRiesgo('alto') +
        '<div><p class="visit-title">' + esc(u.p.nombre) + ' · ' + esc(CS.productor(u.p.productorId).nombre) + '</p>' +
        '<p><strong>Motivo:</strong> ' + esc(u.a.tipo) + ' (' + esc(u.a.origen.toLowerCase()) + ') de riesgo alto sin atender, ' + CS.hace(u.a.fecha) + '.' + (u.a.zona ? ' Zona: ' + esc(u.a.zona.nombre) + '.' : '') + '</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-accion="t-ficha" data-id="' + u.p.id + '">Ver ficha</button></li>';
    }).join('') + '</ul>';
    h += '<h4 class="subhead">Pueden seguir en observación (' + obs.length + ')</h4>' + (obs.length ? '<ul class="mini-list" data-en-observacion>' + obs.map(function (p) { return '<li>' + CS.punto(CS.riesgoParcela(p)) + '<strong>' + esc(p.nombre) + '</strong> · ' + esc(CS.motivo(p)) + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Ninguna.</p>');
    box.innerHTML = h;
  }

  /* ---------- MT-01 Parcelas a mi cargo (HU-017, HU-018, HU-030) ---------- */
  function renderTabla() {
    var todas = asignadas();
    $('#tecnico-vacio').hidden = todas.length > 0;
    $('#tabla-tecnico').closest('.table-wrap').hidden = todas.length === 0;
    $('#t-count').textContent = '· ' + todas.length + ' parcelas a cargo';
    $('#orden-tecnico').value = st.orden;
    var lista = CS.ordenar(todas.filter(function (p) { return coincide(p, st.busqueda); }), st.orden);
    $('#tabla-tecnico tbody').innerHTML = lista.map(function (p) {
      var r = CS.riesgoParcela(p);
      return '<tr class="row-' + r + '" data-parcela="' + p.id + '">' +
        '<td><input type="checkbox" data-t-sel="' + p.id + '" aria-label="Seleccionar ' + esc(p.nombre) + ' para comparar"' + (st.sel.indexOf(p.id) !== -1 ? ' checked' : '') + '></td>' +
        '<th scope="row" data-label="Parcela">' + esc(p.nombre) + '</th>' +
        '<td data-label="Productor">' + esc(CS.productor(p.productorId).nombre) + '</td>' +
        '<td data-label="Estado">' + CS.badgeEstado(CS.estadoParcela(p)) + '</td>' +
        '<td data-label="Riesgo">' + CS.badgeRiesgo(r) + '</td>' +
        '<td data-label="Actualización">' + CS.filaFecha(p) + '</td>' +
        '<td><button type="button" class="btn btn-secondary btn-sm" data-accion="t-ficha" data-id="' + p.id + '">Ver ficha<span class="sr-only"> de ' + esc(p.nombre) + '</span></button></td></tr>';
    }).join('');
    $('#t-btn-comparar').textContent = 'Comparar seleccionadas (' + st.sel.length + ')';
    renderVisitas(todas);
  }

  /* ---------- MT-02 Mapa (HU-026) ---------- */
  function renderMapa() {
    var ps = asignadas();
    $('#t-mapa-cuerpo').innerHTML = CS.mapa(ps, { sel: st.mapaSel, aria: 'Mapa de parcelas asignadas' });
    var sin = ps.filter(function (p) { return !p.ubicacion; });
    $('#t-mapa-sin').innerHTML = sin.length ? '<p class="callout" data-sin-ubicacion>' + sin.map(function (p) { return '<strong>' + esc(p.nombre) + '</strong>'; }).join(', ') + ' no se muestra en el mapa porque la parcela no tiene ubicación disponible.</p>' : '';
    var p = st.mapaSel && CS.parcela(st.mapaSel);
    $('#t-mapa-resumen').innerHTML = p ? resumenMapa(p, 't-ficha') : '<p class="muted">Selecciona una parcela en el mapa.</p>';
  }
  function resumenMapa(p, accion) {
    var pr = CS.productor(p.productorId);
    return '<div data-resumen-mapa="' + p.id + '"><div class="block-head"><h4>' + esc(p.nombre) + '</h4>' + CS.badgeRiesgo(CS.riesgoParcela(p)) + '</div>' +
      '<p class="small">' + esc(pr.nombre) + ' · ' + esc(p.zona) + ' · ' + CS.num(p.hectareas) + ' ha</p>' +
      '<p class="small">Alertas activas: <strong>' + CS.alertasActivas(p).length + '</strong> · ' + esc(CS.motivo(p)) + '</p>' +
      (CS.lecturaVencida(p) ? '<p class="small">Sin datos recientes de sensores.</p>' : '<p class="small">' + CS.num(p.lectura.temp) + ' °C · ' + p.lectura.hum + ' % humedad</p>') +
      '<button type="button" class="btn btn-primary btn-sm" data-accion="' + accion + '" data-id="' + p.id + '">Ver ficha</button></div>';
  }
  CS.resumenMapa = resumenMapa;

  /* ---------- MT-05 / W-04 Comparación (HU-029, HU-047) ---------- */
  CS.htmlComparar = function (ids, rol) {
    var ps = ids.map(CS.parcela).filter(Boolean);
    if (ps.length < 2) return '<p class="callout" data-comparar-error>Debes seleccionar al menos dos parcelas para compararlas.</p>';
    var max = ps.slice().sort(function (a, b) { return (CS.ORDEN[CS.riesgoParcela(b)] - CS.ORDEN[CS.riesgoParcela(a)]) || ((b.lectura ? b.lectura.hum : 0) - (a.lectura ? a.lectura.hum : 0)); })[0];
    function ultimaVisita(p) { var v = p.acciones.filter(function (c) { return /inspecci/i.test(c.tipo); }).sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); })[0]; return v ? CS.dia(v.fecha) : 'Sin visitas'; }
    var h = '<div class="table-wrap"><table class="compare compare-big" data-comparacion><caption class="small">Comparación de ' + ps.length + ' parcelas</caption><thead><tr><th scope="col">Dato</th>' +
      ps.map(function (p) { return '<th scope="col"' + (p === max ? ' class="col-max" data-mayor-riesgo="' + p.id + '"' : '') + '>' + esc(p.nombre) + (p === max ? '<br><span class="tag tag-alert">Mayor riesgo</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    var filas = [
      ['Productor', function (p) { return esc(CS.productor(p.productorId).nombre); }],
      ['Riesgo', function (p) { return CS.badgeRiesgo(CS.riesgoParcela(p)); }],
      ['Alertas activas', function (p) { return CS.alertasActivas(p).length; }],
      ['Humedad', function (p) { return CS.lecturaVencida(p) ? 'Sin datos' : p.lectura.hum + ' %' + (CS.riesgoAmbiental(p.lectura) !== 'bajo' ? ' <span class="tag tag-alert">Riesgo</span>' : ''); }],
      ['Temperatura', function (p) { return CS.lecturaVencida(p) ? 'Sin datos' : CS.num(p.lectura.temp) + ' °C'; }],
      ['Última visita técnica', ultimaVisita]
    ];
    filas.forEach(function (f) { h += '<tr><th scope="row">' + f[0] + '</th>' + ps.map(function (p) { return '<td' + (p === max ? ' class="col-max"' : '') + '>' + f[1](p) + '</td>'; }).join('') + '</tr>'; });
    h += '</tbody></table></div>';
    var colores = ['#B71C1C', '#B38600', '#1E5AA8', '#6A1B9A', '#00796B'];
    var conDatos = ps.filter(function (p) { return p.serie14.length; });
    if (conDatos.length) {
      h += '<h4>Humedad de los últimos 14 días</h4>' + CS.grafico({
        series: conDatos.map(function (p, i) { return { nombre: p.nombre, color: colores[i % colores.length], valores: p.serie14.map(function (s) { return s.hum; }) }; }),
        etiquetas: conDatos[0].serie14.map(function (s) { return CS.corto(s.fecha); }), umbral: U.medioHumedad, umbralTexto: 'Umbral 85 %',
        aria: 'Humedad de los últimos 14 días de las parcelas comparadas' });
    }
    h += '<p class="callout callout-alto" data-sugerencia>Sugerencia: ' + (rol === 'cooperativa' ? 'concentrar primero la atención técnica en ' : 'visitar primero ') + '<strong>' + esc(max.nombre) + '</strong> (' + esc(CS.motivo(max)) + ').</p>';
    return h;
  };
  function renderComparar() { $('#t-comparar-cuerpo').innerHTML = CS.htmlComparar(st.sel, 'tecnico'); }

  /* ---------- MT-03 / W-05 Ficha de parcela de gestión ---------- */
  var PESTANAS = {
    tecnico: [['resumen', 'Resumen'], ['alertas', 'Alertas'], ['fotos', 'Fotos'], ['historial', 'Historial'], ['acciones', 'Acciones'], ['inspeccion', 'Registrar inspección']],
    cooperativa: [['resumen', 'Resumen'], ['historial', 'Historial'], ['fotos', 'Fotos'], ['intervenciones', 'Intervenciones'], ['actualizar', 'Actualizar información']]
  };
  CS.fichaGestion = function (id, rol) {
    var p = CS.parcela(id), pr = CS.productor(p.productorId);
    var tabs = PESTANAS[rol];
    if (!tabs.some(function (t) { return t[0] === st.fichaTab; })) st.fichaTab = 'resumen';
    var h = '<p class="ficha-head small" data-hu="HU-030 · HU-036">Productor: <strong>' + esc(pr.nombre) + '</strong> · Tel. ' + esc(pr.telefono) + ' · ' + esc(pr.ubicacion) + ' · ' + CS.num(p.hectareas) + ' ha · ' + (p.sensorId ? 'sensor ' + esc(p.sensorId) : 'sin sensor') + ' · ' + CS.badgeRiesgo(CS.riesgoParcela(p)) + ' ' + CS.badgeEstado(CS.estadoParcela(p)) + '</p>';
    h += '<p class="small">Última actualización: <span data-ultima-actualizacion>' + CS.time(p.actualizada) + '</span>' + (CS.desactualizada(p) ? ' <span class="tag tag-warn" data-desactualizada>Información desactualizada (más de ' + U.diasDesactualizada + ' días sin registros)</span>' : '') + '</p>';
    h += '<div class="subnav subnav-sm" role="tablist" aria-label="Secciones de la ficha" data-ficha-tabs>' + tabs.map(function (t) {
      return '<button type="button" role="tab" id="ft-' + t[0] + '" aria-controls="fp-' + t[0] + '" aria-selected="' + (t[0] === st.fichaTab) + '"' + (t[0] === st.fichaTab ? '' : ' tabindex="-1"') + ' data-ficha-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    tabs.forEach(function (t) {
      h += '<div role="tabpanel" id="fp-' + t[0] + '" aria-labelledby="ft-' + t[0] + '" class="ficha-panel"' + (t[0] === st.fichaTab ? '' : ' hidden') + '>' + panel(t[0], p, rol) + '</div>';
    });
    return { titulo: p.nombre, html: h, despues: function () {
      var tl = $('[data-ficha-tabs]');
      if (tl) CS.tablist(tl, function (b) { st.fichaTab = b.getAttribute('data-ficha-tab'); });
    } };
  };
  T.irPestana = function (t) { st.fichaTab = t; st.histTipo = ''; st.histDesde = ''; st.histHasta = ''; st.fotosSel = []; };

  function panel(t, p, rol) {
    if (t === 'resumen') return panelResumen(p, rol);
    if (t === 'alertas') return panelAlertas(p);
    if (t === 'fotos') return panelFotos(p);
    if (t === 'historial') return panelHistorial(p, rol);
    if (t === 'acciones' || t === 'intervenciones') return panelAcciones(p, t);
    if (t === 'inspeccion') return panelInspeccion(p);
    if (t === 'actualizar') return CS.htmlActualizar(p);
    return '';
  }

  /* HU-020, HU-028, HU-042, HU-040, HU-030 */
  function panelResumen(p, rol) {
    var h = '<section class="ficha-sec" data-hu="' + (rol === 'tecnico' ? 'HU-020 · HU-028' : 'HU-042') + '"><h3>Condiciones ambientales (7 días)</h3>';
    if (CS.lecturaVencida(p)) {
      h += '<div class="clima clima-sin-datos" data-clima="sin-datos"><p><strong>' + (p.lectura ? 'No hay datos actualizados' : 'No hay datos ambientales disponibles') + '</strong> de los sensores de esta parcela.</p>' +
        (p.lectura ? '<p class="small">Última medición registrada: ' + CS.time(p.lectura.fecha) + '.</p>' : '<p class="small">La parcela no tiene mediciones registradas.</p>') + '</div>';
    } else {
      var r = CS.riesgoAmbiental(p.lectura), fav = r !== 'bajo';
      h += '<div class="clima' + (fav ? ' clima-riesgo' : '') + '" data-clima="' + (fav ? 'riesgo' : 'normal') + '"><div class="clima-vals"><p><span class="clima-num">' + CS.num(p.lectura.temp) + ' °C</span><span class="small">Temperatura</span></p><p><span class="clima-num">' + p.lectura.hum + ' %</span><span class="small">Humedad</span></p></div>' +
        '<p class="small">Última medición: ' + CS.time(p.lectura.fecha) + '</p>' +
        (fav ? '<p class="clima-msg">' + CS.ICONOS.alto + ' Rango de riesgo: condiciones favorables para la aparición de plagas (roya).</p>' : '<p class="clima-msg ok">' + CS.ICONOS.bajo + ' Rango normal.</p>') + '</div>';
    }
    if (p.serie14.length) {
      var s7 = p.serie14.slice(-7);
      h += CS.grafico({ series: [{ nombre: 'Humedad (%)', color: CS.COLORES.hum, valores: s7.map(function (s) { return s.hum; }) }, { nombre: 'Temperatura (°C)', color: CS.COLORES.temp, valores: s7.map(function (s) { return s.temp; }) }],
        etiquetas: s7.map(function (s) { return CS.corto(s.fecha); }), umbral: U.medioHumedad, umbralTexto: 'Umbral de humedad (85 %)', min: 0, max: 100, alto: 160,
        aria: 'Evolución de humedad y temperatura de los últimos 7 días en ' + p.nombre });
    }
    h += '</section>';
    var act = CS.alertasActivas(p);
    h += '<section class="ficha-sec" data-hu="' + (rol === 'tecnico' ? 'HU-019 · HU-030' : 'HU-040 · HU-037') + '"><h3>' + (rol === 'tecnico' ? 'Alertas activas' : 'Evolución de alertas') + '</h3>';
    if (!act.length) h += '<p class="empty" data-sin-alertas>No existen alertas activas en esta parcela.</p>';
    act.forEach(function (a) {
      h += '<details class="det"' + (rol === 'cooperativa' ? ' open' : '') + '><summary>' + CS.badgeRiesgo(a.riesgo) + ' <strong>' + esc(a.tipo) + '</strong> · ' + esc(a.origen) + ' · ' + CS.time(a.fecha, CS.dia) + '</summary>' + CS.htmlEvolucion(a, rol) + '</details>';
    });
    h += '</section>';
    var ult = p.acciones.slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); })[0];
    h += '<section class="ficha-sec"><h3>Última acción</h3><p class="small">' + (ult ? CS.dia(ult.fecha) + ' · ' + esc(ult.tipo) + ' (' + esc(ult.responsable) + ')' : 'Sin acciones registradas.') + '</p></section>';
    return h;
  }
  /* HU-019 */
  function panelAlertas(p) {
    var act = CS.alertasActivas(p);
    if (!act.length) return '<p class="empty" data-sin-alertas>No existen alertas activas en esta parcela.</p>';
    return '<ul class="alert-list" role="list" data-hu="HU-019">' + act.map(function (a) {
      return '<li class="alert-item" data-alerta="' + a.id + '">' + CS.badgeRiesgo(a.riesgo) + '<div><p class="alert-title">' + esc(a.tipo) + '</p><p class="small">Detectada ' + CS.time(a.fecha) + ' · ' + esc(a.origen) + (a.zona ? ' · ' + esc(a.zona.nombre) : '') + '</p></div>' + CS.badgeAlerta(a.estado) + '</li>';
    }).join('') + '</ul>';
  }
  /* HU-022 */
  function panelFotos(p) {
    if (!p.fotos.length) return '<p class="empty" data-sin-fotos>Aún no hay fotografías disponibles para esta parcela.</p>';
    var fs = p.fotos.slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
    var h = '<p class="small muted">Selecciona dos fotografías y presiona “Comparar”.</p><ul class="photo-grid" role="list" data-hu="HU-022">' + fs.map(function (f) {
      return '<li><label class="photo"><input type="checkbox" data-foto-sel="' + f.id + '"' + (st.fotosSel.indexOf(f.id) !== -1 ? ' checked' : '') + '><img src="' + CS.srcFoto(f) + '" alt="Foto de ' + esc(p.nombre) + ': ' + esc(f.nota || '') + '" width="160" height="100"><span class="small">' + CS.dia(f.fecha) + (f.nota ? ' · ' + esc(f.nota) : '') + '</span></label></li>';
    }).join('') + '</ul><button type="button" class="btn btn-secondary btn-sm" data-accion="fotos-comparar" data-id="' + p.id + '">Comparar</button><div id="fotos-cmp" aria-live="polite"></div>';
    return h;
  }
  /* HU-021, HU-039 */
  function panelHistorial(p, rol) {
    var tipos = []; CS.problemas(p).forEach(function (h) { var t = h.tipo.replace(/ \(foto\)$/, ''); if (tipos.indexOf(t) === -1) tipos.push(t); });
    var hs = CS.historialProblemas(p);
    if (!hs.length) return '<p class="empty" data-sin-historial>Aún no hay registros de problemas en esta parcela.</p>';
    var h = '<form class="filters filters-hist" data-hist-filtros="' + p.id + '" data-hu="' + (rol === 'tecnico' ? 'HU-021' : 'HU-039') + '">' +
      '<div class="field"><label for="hf-tipo">Tipo de problema</label><select id="hf-tipo"><option value="">Todos</option>' + tipos.map(function (t) { return '<option' + (st.histTipo === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="hf-desde">Desde</label><input type="date" id="hf-desde" value="' + st.histDesde + '"></div>' +
      '<div class="field"><label for="hf-hasta">Hasta</label><input type="date" id="hf-hasta" value="' + st.histHasta + '"></div></form>';
    var f = hs.filter(function (x) {
      var t = x.tipo.replace(/ \(foto\)$/, '');
      if (st.histTipo && t !== st.histTipo) return false;
      if (st.histDesde && new Date(x.fecha) < new Date(st.histDesde + 'T00:00:00')) return false;
      if (st.histHasta && new Date(x.fecha) > new Date(st.histHasta + 'T23:59:59')) return false;
      return true;
    });
    h += f.length ? '<div class="table-wrap"><table class="data-table" data-historial><caption class="sr-only">Historial de problemas</caption><thead><tr><th scope="col">Problema</th><th scope="col">Gravedad</th><th scope="col">Fecha</th><th scope="col">Estado</th></tr></thead><tbody>' + f.map(function (x) {
      return '<tr><th scope="row" data-label="Problema">' + esc(x.tipo) + '</th><td data-label="Gravedad">' + CS.badgeRiesgo(x.gravedad) + '</td><td data-label="Fecha">' + CS.time(x.fecha, CS.dia) + '</td><td data-label="Estado"><span class="tag ' + (x.estado === 'activo' ? 'tag-alert' : 'tag-ok') + '">' + CS.capital(x.estado || 'registrado') + '</span></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="empty" data-sin-coincidencias>No hay registros que coincidan con el filtro.</p>';
    return h;
  }
  /* HU-032, HU-045 */
  function panelAcciones(p, t) {
    var as = p.acciones.slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
    if (!as.length) {
      var act = CS.alertasActivas(p);
      return '<p class="empty" data-sin-acciones>' + (t === 'intervenciones' && act.length ? 'El problema “' + esc(act[0].tipo) + '” aún no tiene intervenciones registradas.' : 'Aún no hay ' + (t === 'intervenciones' ? 'intervenciones' : 'acciones') + ' registradas en esta parcela.') + '</p>';
    }
    return '<div class="table-wrap" data-hu="' + (t === 'acciones' ? 'HU-032' : 'HU-045') + '"><table class="data-table" data-acciones><caption class="sr-only">' + (t === 'acciones' ? 'Acciones realizadas' : 'Intervenciones realizadas') + '</caption><thead><tr><th scope="col">Acción</th><th scope="col">Fecha</th><th scope="col">Responsable</th><th scope="col">Problema asociado</th></tr></thead><tbody>' + as.map(function (c) {
      return '<tr><th scope="row" data-label="Acción">' + esc(c.tipo) + (c.detalle ? '<br><span class="small muted">' + esc(c.detalle) + '</span>' : '') + '</th><td data-label="Fecha">' + CS.time(c.fecha, CS.dia) + '</td><td data-label="Responsable">' + esc(c.responsable) + '</td><td data-label="Problema">' + esc(c.problema || '—') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  /* MT-04: HU-023, HU-024, HU-025, HU-031 */
  function panelInspeccion(p) {
    var plagas = Object.keys(D.CATALOGO).map(function (k) { return '<option value="' + k + '">' + esc(D.CATALOGO[k].nombre + ' (' + D.CATALOGO[k].cientifico + ')') + '</option>'; }).join('');
    return '<form class="form inspection" id="form-inspeccion" novalidate data-parcela="' + p.id + '" data-hu="HU-023 · HU-024 · HU-025">' +
      '<div class="error-summary" id="insp-errores" role="alert" tabindex="-1" hidden></div>' +
      '<div class="field"><label for="insp-fecha">Fecha de inspección *</label><input type="date" id="insp-fecha" value="' + CS.hoyISO() + '" max="' + CS.hoyISO() + '"></div>' +
      '<fieldset class="field"><legend>Estado observado de la parcela *</legend><div class="radio-row">' +
      '<label><input type="radio" name="insp-estado" value="normal"> Sin problema</label>' +
      '<label><input type="radio" name="insp-estado" value="observacion"> Síntomas leves (en observación)</label>' +
      '<label><input type="radio" name="insp-estado" value="alerta"> Problema encontrado</label></div></fieldset>' +
      '<fieldset id="insp-problema-campos" class="subfieldset" hidden><legend>Plaga o enfermedad identificada</legend>' +
      '<div class="field"><label for="insp-plaga">Plaga o enfermedad (catálogo) *</label><select id="insp-plaga"><option value="">Elige del catálogo</option>' + plagas + '</select></div>' +
      '<fieldset class="field"><legend>Nivel de gravedad *</legend><div class="segmented">' +
      '<label><input type="radio" name="insp-gravedad" value="bajo"> Bajo</label><label><input type="radio" name="insp-gravedad" value="medio"> Medio</label><label><input type="radio" name="insp-gravedad" value="alto"> Alto</label></div></fieldset>' +
      '<div class="field"><label for="insp-desc">Descripción del problema</label><textarea id="insp-desc" rows="2" maxlength="300" placeholder="Ej.: Focos en Zona B, 30 % de plantas con pústulas."></textarea></div>' +
      '<div class="field"><label for="insp-fotos">Fotografías (opcional)</label><input type="file" id="insp-fotos" accept="image/*" multiple></div>' +
      '</fieldset>' +
      '<div class="field"><label for="insp-resultado">Resultado y observaciones de la inspección</label><textarea id="insp-resultado" rows="2" maxlength="300" placeholder="Ej.: Se revisaron 40 plantas del lote."></textarea></div>' +
      '<div class="field"><label for="insp-reco">Recomendación al productor (opcional)</label><textarea id="insp-reco" rows="2" maxlength="300" placeholder="Ej.: Aplicar fungicida cúprico y repetir foto en 7 días."></textarea></div>' +
      '<button type="submit" class="btn btn-primary">Guardar inspección</button>' +
      '<div class="status" id="insp-ok" role="status" aria-live="polite"></div></form>' +
      '<form class="form reco-form" id="form-reco" novalidate data-parcela="' + p.id + '" data-hu="HU-031"><h3>Recomendación al productor</h3>' +
      '<div class="field"><label for="reco-texto">Recomendación *</label><textarea id="reco-texto" rows="2" maxlength="300"></textarea></div>' +
      '<p class="field-error" id="reco-error" role="alert"></p>' +
      '<button type="submit" class="btn btn-secondary">Guardar recomendación</button><div class="status" id="reco-ok" role="status" aria-live="polite"></div></form>' +
      (p.recomendaciones.length ? '<h4>Recomendaciones registradas</h4><ul class="mini-list" data-recomendaciones>' + p.recomendaciones.slice().reverse().map(function (r) { return '<li>' + CS.dia(r.fecha) + ' · ' + esc(r.texto) + ' <span class="muted">(' + esc(r.autor) + ')</span></li>'; }).join('') + '</ul>' : '');
  }

  function guardarInspeccion(f) {
    var p = CS.parcela(f.getAttribute('data-parcela')), errores = [];
    var fch = $('#insp-fecha').value, est = f.querySelector('input[name="insp-estado"]:checked');
    var con = est && est.value === 'alerta', plaga = $('#insp-plaga').value, grav = f.querySelector('input[name="insp-gravedad"]:checked');
    $all('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });
    if (!fch) errores.push(['insp-fecha', 'Falta el campo obligatorio: fecha de la inspección.']);
    if (!est) errores.push(['insp-estado', 'Falta el campo obligatorio: estado observado de la parcela.']);
    if (con && !plaga) errores.push(['insp-plaga', 'Debes seleccionar la plaga o enfermedad identificada.']);
    if (con && !grav) errores.push(['insp-gravedad', 'Debes seleccionar un nivel de gravedad.']);
    var box = $('#insp-errores');
    if (errores.length) {
      box.innerHTML = '<p><strong>No se guardó la inspección.</strong> Revisa:</p><ul>' + errores.map(function (x) {
        var d = x[0] === 'insp-estado' || x[0] === 'insp-gravedad' ? f.querySelector('input[name="' + x[0] + '"]') : $('#' + x[0]);
        if (d) d.setAttribute('aria-invalid', 'true');
        return '<li data-error="' + x[0] + '">' + esc(x[1]) + '</li>';
      }).join('') + '</ul>';
      box.hidden = false; box.focus(); return;
    }
    box.hidden = true;
    var iso = CS.isoDesdeFecha(fch), texto = $('#insp-resultado').value.trim(), reco = $('#insp-reco').value.trim();
    var archivos = $('#insp-fotos') ? Array.prototype.slice.call($('#insp-fotos').files) : [];
    var nombre = con ? D.CATALOGO[plaga].nombre : null;
    CS.mutar(p, function () {
      p.estadoManual = est.value === 'observacion' ? 'observacion' : (est.value === 'normal' ? 'normal' : null); p.riesgoManual = null;
      if (!con) p.historial.push({ id: CS.uid('h'), tipo: 'Inspección: ' + CS.ESTADOS[est.value].toLowerCase() + (texto ? ' (' + texto + ')' : ''), categoria: 'inspeccion', gravedad: null, estado: est.value === 'normal' ? 'resuelto' : 'activo', fecha: iso });
      if (est.value === 'normal') {
        p.alertas.forEach(function (a) { if (CS.activa(a)) a.estado = 'resuelta'; });
        p.historial.forEach(function (hh) { if (hh.estado === 'activo') hh.estado = 'resuelto'; });
      }
      if (con) {
        var a = { id: CS.uid('al'), tipo: nombre, origen: 'Inspección', riesgo: grav.value, estado: 'confirmada', fecha: iso, zona: null,
          registros: [{ fecha: iso, riesgo: grav.value, valor: null, nota: $('#insp-desc').value.trim() || 'Registrado en inspección' }], observaciones: [] };
        p.alertas.push(a);
        p.historial.push({ id: CS.uid('h'), tipo: nombre, categoria: 'inspeccion', gravedad: grav.value, estado: 'activo', fecha: iso, descripcion: $('#insp-desc').value.trim() });
      }
      p.acciones.push({ id: CS.uid('ac'), tipo: 'Inspección', fecha: iso, responsable: YO + ' (técnico)', problema: nombre || '—',
        detalle: CS.ESTADOS[est.value] + (texto ? ' · ' + texto : '') + (con ? ' · gravedad ' + grav.value : '') + (archivos.length ? ' · ' + archivos.length + ' foto(s)' : '') });
      if (reco) p.recomendaciones.push({ fecha: iso, texto: reco, autor: YO + ' (técnico)' });
    }, YO, 'Inspección registrada');
    archivos.forEach(function (file) {
      var lr = new FileReader();
      lr.onload = function () { CS.reducirFoto(lr.result).then(function (m) { p.fotos.unshift({ id: CS.uid('f'), src: m, fecha: iso, nota: 'Inspección' + (nombre ? ' · ' + nombre : '') }); CS.guardar(); CS.renderTodo(); }); };
      lr.readAsDataURL(file);
    });
    CS.renderTodo();
    var ok = $('#insp-ok');
    if (ok) ok.innerHTML = '<span data-inspeccion-ok>Inspección guardada. Estado de la parcela: <strong>' + CS.ESTADOS[CS.estadoParcela(p)] + '</strong> · prioridad de intervención: <strong>riesgo ' + CS.riesgoParcela(p) + '</strong>.</span>';
    CS.toast('Inspección guardada en ' + p.nombre + '.');
  }
  function guardarReco(f) {
    var p = CS.parcela(f.getAttribute('data-parcela')), t = $('#reco-texto').value.trim(), err = $('#reco-error');
    if (!t) { err.textContent = 'Debes escribir una recomendación antes de guardar.'; $('#reco-texto').setAttribute('aria-invalid', 'true'); $('#reco-texto').focus(); return; }
    var ahora = new Date().toISOString();
    CS.mutar(p, function () {
      p.recomendaciones.push({ fecha: ahora, texto: t, autor: YO + ' (técnico)' });
      p.historial.push({ id: CS.uid('h'), tipo: 'Recomendación: ' + t, categoria: 'recomendacion', gravedad: null, estado: '', fecha: ahora });
    }, YO, 'Recomendación registrada');
    CS.renderTodo();
    var ok = $('#reco-ok'); if (ok) ok.innerHTML = '<span data-reco-ok>Recomendación guardada el ' + CS.fecha(ahora) + '. Ya es visible para el productor y en el historial de la parcela.</span>';
    CS.toast('Recomendación enviada al productor.');
  }

  /* ---------- eventos ---------- */
  T.init = function () {
    $('#orden-tecnico').addEventListener('change', function (e) {
      st.orden = e.target.value;
      try { sessionStorage.setItem('cafesync-orden', st.orden); } catch (er) { /* noop */ }
      renderTabla();
    });
    $('#buscar-tecnico').addEventListener('submit', function (e) {
      e.preventDefault();
      st.busqueda = $('#buscar-tecnico-input').value.trim();
      var n = asignadas().filter(function (p) { return coincide(p, st.busqueda); }).length;
      $('#buscar-tecnico-msg').innerHTML = !st.busqueda ? '' : (n ? n + ' resultado(s) para “' + esc(st.busqueda) + '”.' : '<span data-sin-resultados>No se encontraron resultados para “' + esc(st.busqueda) + '”.</span>');
      renderTabla();
    });
    $('#buscar-tecnico-input').addEventListener('search', function () { if (!this.value) { st.busqueda = ''; $('#buscar-tecnico-msg').textContent = ''; renderTabla(); } });
    $('#tabla-tecnico').addEventListener('change', function (e) {
      var c = e.target.closest('[data-t-sel]'); if (!c) return;
      var id = c.getAttribute('data-t-sel');
      st.sel = st.sel.filter(function (x) { return x !== id; }); if (c.checked) st.sel.push(id);
      $('#t-btn-comparar').textContent = 'Comparar seleccionadas (' + st.sel.length + ')';
      $('#t-comparar-error').textContent = '';
    });
    $('#t-btn-comparar').addEventListener('click', function () {
      if (st.sel.length < 2) { $('#t-comparar-error').textContent = 'Debes seleccionar al menos dos parcelas para compararlas.'; return; }
      $('#t-comparar-error').textContent = '';
      CS.ir('tecnico', 'comparar');
    });
    $('#t-mapa-cuerpo').addEventListener('click', function (e) { var b = e.target.closest('[data-pin]'); if (b) { st.mapaSel = b.getAttribute('data-pin'); renderMapa(); var n = $('[data-pin="' + st.mapaSel + '"]'); if (n) n.focus(); } });
    CS.accion('t-ficha', function (el) { var id = el.getAttribute('data-id'); T.irPestana('resumen'); CS.abrir(function () { return CS.fichaGestion(id, 'tecnico'); }); });
    CS.accion('fotos-comparar', function (el) {
      var p = CS.parcela(el.getAttribute('data-id')), out = $('#fotos-cmp');
      if (st.fotosSel.length !== 2) { out.innerHTML = '<p class="callout" data-fotos-error>Selecciona exactamente dos fotografías para compararlas.</p>'; return; }
      var fs = st.fotosSel.map(function (id) { return p.fotos.filter(function (f) { return f.id === id; })[0]; }).sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
      out.innerHTML = '<div class="photo-compare" data-fotos-comparadas>' + fs.map(function (f) { return '<figure><img src="' + CS.srcFoto(f) + '" alt="Foto del ' + CS.dia(f.fecha) + '" width="260" height="160"><figcaption>' + CS.time(f.fecha, CS.dia) + (f.nota ? ' · ' + esc(f.nota) : '') + '</figcaption></figure>'; }).join('') + '</div>';
    });
    document.addEventListener('change', function (e) {
      var c = e.target.closest('[data-foto-sel]');
      if (c) { var id = c.getAttribute('data-foto-sel'); st.fotosSel = st.fotosSel.filter(function (x) { return x !== id; }); if (c.checked) st.fotosSel.push(id); return; }
      var hf = e.target.closest('[data-hist-filtros]');
      if (hf) { st.histTipo = $('#hf-tipo').value; st.histDesde = $('#hf-desde').value; st.histHasta = $('#hf-hasta').value; CS.renderDialogo(); var x = document.getElementById(e.target.id); if (x) x.focus(); return; }
      if (e.target.name === 'insp-estado') { $('#insp-problema-campos').hidden = e.target.value !== 'alerta'; }
    });
    document.addEventListener('submit', function (e) {
      if (e.target.id === 'form-inspeccion') { e.preventDefault(); guardarInspeccion(e.target); }
      if (e.target.id === 'form-reco') { e.preventDefault(); guardarReco(e.target); }
    });
  };
  T.render = function () { renderTabla(); renderMapa(); renderComparar(); };
  T.state = st;
})();
