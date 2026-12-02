/* CaféSync · núcleo compartido: estado, reglas de negocio, componentes visuales
   (etiquetas de riesgo, gráficos de líneas, mapa) y exportación de reportes. */
(function () {
  'use strict';

  var D = window.CafeSyncData;
  var U = D.UMBRALES;
  var CLAVE = 'cafesync-demo-v2';
  var ORDEN = { alto: 3, medio: 2, bajo: 1 };
  var ACTIVAS = ['nueva', 'confirmada', 'en_atencion'];
  var ESTADOS_ALERTA = { nueva: 'Nueva', confirmada: 'Confirmada', en_atencion: 'En atención', revisada: 'Revisada', descartada: 'Descartada', resuelta: 'Resuelta' };
  var ESTADOS = { normal: 'Normal', observacion: 'En observación', alerta: 'Con alerta' };

  var CS = window.CS = {
    D: D, U: U, ORDEN: ORDEN, ESTADOS: ESTADOS, ESTADOS_ALERTA: ESTADOS_ALERTA, datos: null,
    ui: {}, vistas: {}
  };

  /* ---------------- utilidades ---------------- */
  CS.$ = function (s, c) { return (c || document).querySelector(s); };
  CS.$all = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  CS.esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var fmt = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  var fmtDia = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  var fmtCorto = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short' });
  var fmtHora = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });
  CS.fecha = function (iso) { return fmt.format(new Date(iso)); };
  CS.dia = function (iso) { return fmtDia.format(new Date(iso)); };
  CS.corto = function (iso) { return fmtCorto.format(new Date(iso)); };
  CS.hora = function (iso) { return fmtHora.format(new Date(iso)); };
  CS.time = function (iso, f) { return '<time datetime="' + iso + '">' + (f || CS.fecha)(iso) + '</time>'; };
  CS.hoyISO = function () { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  CS.isoDesdeFecha = function (f) { return new Date(f + 'T12:00:00').toISOString(); };
  CS.capital = function (t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  CS.uid = function (p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e4); };
  CS.num = function (n) { return String(n).replace('.', ','); };
  CS.hace = function (iso) {
    var h = Math.round((Date.now() - new Date(iso).getTime()) / D.HORA);
    if (h < 1) return 'hace menos de 1 hora';
    if (h < 48) return 'hace ' + h + ' h';
    return 'hace ' + Math.round(h / 24) + ' días';
  };

  /* ---------------- persistencia ---------------- */
  CS.cargar = function () {
    try { var g = localStorage.getItem(CLAVE); if (g) { CS.datos = JSON.parse(g); return; } } catch (e) { /* sin almacenamiento */ }
    CS.datos = D.crearDatos();
  };
  CS.guardar = function () { try { localStorage.setItem(CLAVE, JSON.stringify(CS.datos)); } catch (e) { /* sin persistencia */ } };
  CS.reiniciar = function () { try { localStorage.removeItem(CLAVE); sessionStorage.clear(); } catch (e) { /* noop */ } CS.datos = D.crearDatos(); };

  CS.productor = function (id) { return CS.datos.productores.filter(function (p) { return p.id === id; })[0]; };
  CS.parcela = function (id) { return CS.datos.parcelas.filter(function (p) { return p.id === id; })[0]; };
  CS.alerta = function (p, id) { return p.alertas.filter(function (a) { return a.id === id; })[0]; };
  CS.buscarAlerta = function (id) {
    for (var i = 0; i < CS.datos.parcelas.length; i++) { var a = CS.alerta(CS.datos.parcelas[i], id); if (a) return { p: CS.datos.parcelas[i], a: a }; }
    return null;
  };

  /* ---------------- reglas de negocio ---------------- */
  CS.activa = function (a) { return ACTIVAS.indexOf(a.estado) !== -1; };
  CS.alertasActivas = function (p) { return p.alertas.filter(CS.activa); };
  CS.riesgoAmbiental = function (l) {
    if (!l) return null;
    var tempOk = l.temp >= U.tempMin && l.temp <= U.tempMax;
    if (l.hum >= U.altoHumedad && tempOk) return 'alto';
    if (l.hum >= U.medioHumedad) return 'medio';
    return 'bajo';
  };
  CS.lecturaVencida = function (p) { return !p.lectura || (Date.now() - new Date(p.lectura.fecha).getTime()) > U.horasSinMedicion * D.HORA; };
  CS.desactualizada = function (p) { return (Date.now() - new Date(p.actualizada).getTime()) > U.diasDesactualizada * D.DIA; };
  CS.maxRiesgo = function (l) { return l.reduce(function (m, r) { return r && ORDEN[r] > ORDEN[m] ? r : m; }, 'bajo'); };
  CS.riesgoParcela = function (p) {
    if (p.riesgoManual) return p.riesgoManual;
    var rs = CS.alertasActivas(p).map(function (a) { return a.riesgo; });
    if (!CS.lecturaVencida(p)) rs.push(CS.riesgoAmbiental(p.lectura));
    return CS.maxRiesgo(rs);
  };
  CS.estadoParcela = function (p) {
    if (CS.alertasActivas(p).length) return 'alerta';
    if (p.estadoManual === 'observacion') return 'observacion';
    if (p.estadoManual === 'normal') return 'normal';
    if (CS.riesgoParcela(p) !== 'bajo') return 'observacion';
    return 'normal';
  };
  CS.alertaPrincipal = function (p) {
    return CS.alertasActivas(p).sort(function (a, b) { return (ORDEN[b.riesgo] - ORDEN[a.riesgo]) || (new Date(b.fecha) - new Date(a.fecha)); })[0];
  };
  CS.ultimaAlerta = function (p) { return p.alertas.reduce(function (m, a) { return Math.max(m, new Date(a.fecha).getTime()); }, 0); };
  CS.motivo = function (p) {
    var a = CS.alertaPrincipal(p);
    if (a) return a.tipo + ' (' + a.origen.toLowerCase() + ')';
    if (!CS.lecturaVencida(p) && CS.riesgoAmbiental(p.lectura) !== 'bajo') return 'Humedad de ' + p.lectura.hum + ' % favorable para roya';
    if (p.riesgoManual && p.riesgoManual !== 'bajo') return 'Nivel asignado por la cooperativa';
    return 'Sin riesgo detectado';
  };
  CS.tendencia = function (regs) {
    if (regs.length < 2) return null;
    var a = regs[regs.length - 2], b = regs[regs.length - 1];
    var d = ORDEN[b.riesgo] - ORDEN[a.riesgo];
    if (!d && a.valor != null && b.valor != null) d = Math.abs(b.valor - a.valor) < 2 ? 0 : (b.valor > a.valor ? 1 : -1);
    return d > 0 ? 'aumentando' : (d < 0 ? 'disminuyendo' : 'se mantiene');
  };
  CS.registrosOrdenados = function (a) { return a.registros.slice().sort(function (x, y) { return new Date(x.fecha) - new Date(y.fecha); }); };
  CS.problemas = function (p) { return p.historial.filter(function (h) { return !!h.gravedad || h.categoria === 'inspeccion'; }); };
  CS.historialProblemas = function (p) { return CS.problemas(p).slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); }); };

  /* Riesgo histórico de una parcela en una fecha (para indicadores en el tiempo) */
  CS.riesgoEn = function (p, t) {
    var rs = p.alertas.map(function (a) {
      var regs = a.registros.filter(function (r) { return new Date(r.fecha).getTime() <= t; });
      return regs.length ? regs.sort(function (x, y) { return new Date(x.fecha) - new Date(y.fecha); })[regs.length - 1].riesgo : null;
    });
    return CS.maxRiesgo(rs);
  };

  /* Notificaciones (HU-003, HU-015, HU-041) */
  CS.notificar = function (rol, parcelaId, alertaId, titulo, texto) {
    CS.datos.notificaciones.unshift({ id: CS.uid('n'), rol: rol, parcelaId: parcelaId, alertaId: alertaId || null, fecha: new Date().toISOString(), titulo: titulo, texto: texto });
  };
  /* Aplica un cambio a una parcela; si pasa a riesgo alto, avisa a la cooperativa (HU-041) */
  CS.mutar = function (p, fn, usuario, cambio) {
    var antes = CS.riesgoParcela(p);
    fn();
    p.actualizada = new Date().toISOString();
    if (usuario) p.actualizaciones.unshift({ fecha: p.actualizada, usuario: usuario, cambio: cambio || 'Actualización' });
    var despues = CS.riesgoParcela(p);
    if (despues === 'alto' && antes !== 'alto' && CS.datos.ajustes.avisoRiesgoAlto) {
      var pr = CS.productor(p.productorId), a = CS.alertaPrincipal(p);
      CS.notificar('cooperativa', p.id, a ? a.id : null, 'Riesgo alto en ' + p.nombre, 'Productor: ' + pr.nombre + '. Motivo: ' + CS.motivo(p) + '.');
      CS.toast('Aviso enviado a la cooperativa: ' + p.nombre + ' pasó a riesgo alto.');
    }
    CS.guardar();
  };

  /* ---------------- componentes visuales ---------------- */
  var ICONOS = {
    alto: '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" focusable="false"><path d="M10 2 1 18h18L10 2Zm-1 6h2v5H9V8Zm0 6h2v2H9v-2Z" fill="currentColor"/></svg>',
    medio: '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 5h2v6H9zM9 13h2v2H9z" fill="currentColor"/></svg>',
    bajo: '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="m6 10 3 3 5-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };
  CS.ICONOS = ICONOS;
  CS.badgeRiesgo = function (r) {
    if (!r) return '<span class="risk risk-na">Sin determinar</span>';
    return '<span class="risk risk-' + r + '" data-riesgo="' + r + '">' + ICONOS[r] + 'Riesgo ' + r + '</span>';
  };
  CS.badgeEstado = function (e) { return '<span class="state state-' + e + '" data-estado="' + e + '">' + ESTADOS[e] + '</span>'; };
  CS.badgeAlerta = function (e) { return '<span class="tag tag-' + (ACTIVAS.indexOf(e) !== -1 ? 'alert' : 'ok') + '" data-estado-alerta="' + e + '">' + ESTADOS_ALERTA[e] + '</span>'; };
  CS.punto = function (r) { return '<span class="dot dot-' + r + '" aria-hidden="true"></span>'; };

  CS.toast = function (msg) {
    var t = CS.$('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(CS.toast._t);
    CS.toast._t = setTimeout(function () { t.hidden = true; }, 4500);
  };

  /* Gráfico de líneas en SVG. series: [{nombre, color, valores:[n]}] */
  var COLORES = { hum: '#1E5AA8', temp: '#2E7D32', alto: '#B71C1C', medio: '#B38600', bajo: '#2E7D32' };
  CS.COLORES = COLORES;
  CS.grafico = function (o) {
    var W = 560, H = o.alto || 180, P = { l: 36, r: 12, t: 12, b: 26 };
    var todos = [];
    o.series.forEach(function (s) { s.valores.forEach(function (v) { if (v != null) todos.push(v); }); });
    if (o.umbral != null) todos.push(o.umbral);
    var min = o.min != null ? o.min : Math.floor(Math.min.apply(null, todos) - 2);
    var max = o.max != null ? o.max : Math.ceil(Math.max.apply(null, todos) + 2);
    if (max === min) max = min + 1;
    var n = o.etiquetas.length;
    function x(i) { return P.l + (n < 2 ? 0 : i * (W - P.l - P.r) / (n - 1)); }
    function y(v) { return P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b); }
    var g = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + CS.esc(o.aria) + '" preserveAspectRatio="none">';
    for (var k = 0; k <= 4; k++) {
      var v = min + k * (max - min) / 4, yy = y(v);
      g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#E3E8E3"/>' +
        '<text x="' + (P.l - 6) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#546E7A">' + Math.round(v) + '</text>';
    }
    var paso = Math.max(1, Math.ceil(n / 7));
    o.etiquetas.forEach(function (e, i) {
      if (i % paso === 0 || i === n - 1) g += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#546E7A">' + CS.esc(e) + '</text>';
    });
    if (o.umbral != null) {
      g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(o.umbral) + '" y2="' + y(o.umbral) + '" stroke="#B71C1C" stroke-width="1.5" stroke-dasharray="5 4"/>';
    }
    o.series.forEach(function (s) {
      var pts = s.valores.map(function (v, i) { return v == null ? null : x(i).toFixed(1) + ',' + y(v).toFixed(1); }).filter(Boolean).join(' ');
      g += '<polyline points="' + pts + '" fill="none" stroke="' + s.color + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
      s.valores.forEach(function (v, i) { if (v != null && (n <= 14)) g += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="2.8" fill="' + s.color + '"/>'; });
    });
    g += '</svg>';
    var ley = '<ul class="legend" role="list">' + o.series.map(function (s) { return '<li><span class="swatch" style="background:' + s.color + '"></span>' + CS.esc(s.nombre) + '</li>'; }).join('') +
      (o.umbral != null ? '<li><span class="swatch swatch-dash"></span>' + CS.esc(o.umbralTexto || 'Umbral de riesgo') + '</li>' : '') + '</ul>';
    return '<figure class="chart-wrap">' + g + ley + '</figure>';
  };

  /* Mapa esquemático de la zona cafetalera con pines por parcela (HU-026, HU-038) */
  CS.mapa = function (parcelas, opts) {
    opts = opts || {};
    var fondo = '<svg class="map-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<rect width="100" height="100" fill="#E6F0E2"/>' +
      '<path d="M0 70 Q30 55 55 62 T100 48 V100 H0Z" fill="#D3E6CC"/>' +
      '<path d="M60 0 Q80 25 100 18 V0Z" fill="#D3E6CC"/>' +
      '<path d="M8 0 C14 20 6 35 14 55 S12 85 20 100" stroke="#9EC5E8" stroke-width="3.2" fill="none"/>' +
      '<path d="M0 64 L100 40" stroke="#EFD9B4" stroke-width="2.4" fill="none"/>' +
      '<text x="68" y="10" font-size="3.4" fill="#4E6B4E">San Ignacio</text><text x="22" y="47" font-size="3.4" fill="#4E6B4E">Jaén</text><text x="72" y="92" font-size="3.4" fill="#4E6B4E">Moyobamba</text></svg>';
    var pins = parcelas.filter(function (p) { return p.ubicacion; }).map(function (p) {
      var r = CS.riesgoParcela(p), pr = CS.productor(p.productorId);
      return '<button type="button" class="pin pin-' + r + (opts.sel === p.id ? ' is-sel' : '') + '" style="left:' + p.ubicacion.x + '%;top:' + p.ubicacion.y + '%" data-pin="' + p.id + '" aria-label="' + CS.esc(p.nombre + ', ' + pr.nombre + ', riesgo ' + r) + '">' +
        '<svg viewBox="0 0 24 32" width="22" height="30" aria-hidden="true" focusable="false"><path d="M12 1C6 1 1.5 5.5 1.5 11.3 1.5 19 12 31 12 31s10.5-12 10.5-19.7C22.5 5.5 18 1 12 1Z" fill="currentColor" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="11" r="4" fill="#fff"/></svg>' +
        '<span class="pin-label">' + CS.esc(p.corto || p.nombre) + '</span></button>';
    }).join('');
    return '<div class="map" role="group" aria-label="' + CS.esc(opts.aria || 'Mapa de parcelas') + '">' + fondo + pins + '</div>';
  };

  /* Esquema de una parcela con la zona afectada resaltada (HU-009) */
  CS.svgParcela = function (zona) {
    return '<svg class="mapa-parcela" viewBox="0 0 100 70" role="img" aria-label="Esquema de la parcela con la zona afectada resaltada: ' + CS.esc(zona.nombre) + '">' +
      '<rect x="1" y="1" width="98" height="68" rx="5" fill="#E3F2E4" stroke="#2E7D32" stroke-width="1"/>' +
      '<path d="M30 1 C36 25 26 40 34 69" stroke="#9EC5E8" stroke-width="2.4" fill="none"/>' +
      '<path d="M1 48 L99 30" stroke="#EFD9B4" stroke-width="1.8" fill="none"/>' +
      '<circle cx="' + zona.x + '" cy="' + (zona.y * 0.7) + '" r="' + zona.r * 0.7 + '" fill="rgba(229,57,53,.30)" stroke="#B71C1C" stroke-width="1.2" stroke-dasharray="3 2"/>' +
      '<circle cx="' + zona.x + '" cy="' + (zona.y * 0.7) + '" r="2.2" fill="#B71C1C"/>' +
      '<text x="' + (zona.x + 4) + '" y="' + (zona.y * 0.7 - 3) + '" font-size="5" font-weight="700" fill="#263238">' + CS.esc(zona.nombre) + '</text></svg>';
  };

  /* Miniatura de una foto registrada (muestras dibujadas o fotos reales reducidas) */
  CS.srcFoto = function (f) {
    if (f.src.indexOf('sample:') === 0) {
      CS._cacheFotos = CS._cacheFotos || {};
      var k = f.src.slice(7);
      if (!CS._cacheFotos[k]) CS._cacheFotos[k] = window.CafeSyncDiagnostico.crearMuestra(k);
      return CS._cacheFotos[k];
    }
    return f.src;
  };
  CS.reducirFoto = function (src) {
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () {
        var e = Math.min(1, 320 / img.naturalWidth), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * e); c.height = Math.round(img.naturalHeight * e);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = function () { res(src); };
      img.src = src;
    });
  };

  /* ---------------- exportación (HU-046) ---------------- */
  function aLatin1(t) {
    return String(t).replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/→/g, '->').replace(/≥/g, '>=').replace(/…/g, '...')
      .replace(/[^\x00-\xFF]/g, '?');
  }
  CS.pdf = function (titulo, lineas) {
    var envueltas = [];
    lineas.forEach(function (l) {
      var t = aLatin1(l.texto != null ? l.texto : l), est = l.estilo || 'n';
      if (!t) { envueltas.push({ t: '', e: est }); return; }
      var max = est === 'h' ? 70 : 96;
      while (t.length > max) { var c = t.lastIndexOf(' ', max); if (c < 20) c = max; envueltas.push({ t: t.slice(0, c), e: est }); t = t.slice(c).replace(/^ /, '    '); }
      envueltas.push({ t: t, e: est });
    });
    var porPag = 52, paginas = [];
    for (var i = 0; i < envueltas.length; i += porPag) paginas.push(envueltas.slice(i, i + porPag));
    function escp(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
    var objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    var kids = [];
    paginas.forEach(function (pg, idx) {
      var y = 800, s = 'BT\n';
      if (idx === 0) { s += '/F2 15 Tf 50 ' + y + ' Td (' + escp(aLatin1(titulo)) + ') Tj ET\nBT\n'; y -= 26; }
      pg.forEach(function (l) {
        s += (l.e === 'h' ? '/F2 11 Tf' : '/F1 10 Tf') + ' 1 0 0 1 50 ' + y + ' Tm (' + escp(l.t) + ') Tj\n';
        y -= l.e === 'h' ? 17 : 14;
      });
      s += 'ET\nBT /F1 8 Tf 1 0 0 1 50 30 Tm (' + escp(aLatin1('CaféSync · página ' + (idx + 1) + ' de ' + paginas.length)) + ') Tj ET';
      var cId = objs.length, pId = cId + 1;
      objs[cId] = '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream';
      objs[pId] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cId + ' 0 R >>';
      kids.push(pId + ' 0 R');
    });
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    var out = '%PDF-1.4\n', off = [];
    for (var k = 1; k < objs.length; k++) { off[k] = out.length; out += k + ' 0 obj\n' + objs[k] + '\nendobj\n'; }
    var xref = out.length;
    out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (k = 1; k < objs.length; k++) out += ('0000000000' + off[k]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length);
    for (k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 0xFF;
    return new Blob([bytes], { type: 'application/pdf' });
  };
  CS.csv = function (filas) {
    var t = filas.map(function (f) { return f.map(function (c) { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n');
    return new Blob(['﻿' + t], { type: 'text/csv;charset=utf-8' });
  };
  CS.descargar = function (blob, nombre) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  };

  /* ---------------- pestañas genéricas (WAI-ARIA) ---------------- */
  CS.tablist = function (lista, onSel) {
    var tabs = CS.$all('[role="tab"]', lista);
    function sel(t, foco) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
        var pnl = document.getElementById(x.getAttribute('aria-controls'));
        if (pnl) pnl.hidden = !on;
      });
      if (foco) t.focus();
      if (onSel) onSel(t);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { sel(t, true); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') n = tabs[0];
        if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); sel(n, true); }
      });
    });
    return { seleccionar: function (id, foco) { var t = document.getElementById(id); if (t) sel(t, foco); } };
  };
})();
