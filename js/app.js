/* CaféSync · inicialización, navegación, diálogo compartido y mapa de las 48 HU. */
(function () {
  'use strict';
  var CS = window.CS, $ = CS.$, $all = CS.$all, esc = CS.esc;

  /* ---------- acciones delegadas ---------- */
  var acciones = {};
  CS.accion = function (nombre, fn) { acciones[nombre] = fn; };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-accion]');
    if (el && acciones[el.getAttribute('data-accion')]) { e.preventDefault(); acciones[el.getAttribute('data-accion')](el, e); }
  });

  /* ---------- diálogo compartido ---------- */
  var actual = null, ultimoFoco = null;
  CS.abrir = function (fn) {
    actual = fn;
    var dlg = $('#ficha');
    CS.renderDialogo();
    if (!dlg.open) { ultimoFoco = document.activeElement; dlg.showModal(); }
    $('#ficha-titulo').focus();
  };
  CS.renderDialogo = function () {
    if (!actual || !$('#ficha').open && !actual) return;
    var r = actual();
    $('#ficha-titulo').textContent = r.titulo;
    var cuerpo = $('#ficha-cuerpo'), scroll = cuerpo.parentNode.scrollTop;
    cuerpo.innerHTML = r.html;
    if (r.despues) r.despues();
    cuerpo.parentNode.scrollTop = scroll;
  };
  CS.cerrarDialogo = function () { var d = $('#ficha'); if (d.open) d.close(); };
  CS.accion('cerrar-dialogo', function () { CS.cerrarDialogo(); });
  CS.accion('toggle', function (el) {
    var t = document.getElementById(el.getAttribute('data-target')); if (!t) return;
    t.hidden = !t.hidden; el.setAttribute('aria-expanded', String(!t.hidden));
  });

  /* ---------- navegación entre roles y pantallas ---------- */
  var navs = {};
  var rolTabs;
  CS.ir = function (rol, pantalla, opts) {
    opts = opts || {};
    CS.cerrarDialogo();
    rolTabs.seleccionar('tab-' + rol, false);
    var pref = { agricultor: 'a', tecnico: 't', cooperativa: 'c' }[rol];
    if (pantalla && navs[rol]) navs[rol].seleccionar('t-' + pref + '-' + pantalla, false);
    if (rol === 'agricultor' && pantalla === 'registrar') CS.vistas.agricultor.prepararRegistro(opts);
    if (rol === 'agricultor' && pantalla === 'historial') { CS.vistas.agricultor.prepararHistorial(opts.parcela); }
    CS.renderTodo();
    var destino = pantalla ? document.getElementById(pref + '-' + pantalla) : document.getElementById('panel-' + rol);
    var demo = document.getElementById('demo');
    if (demo.getBoundingClientRect().top < -200 || demo.getBoundingClientRect().top > window.innerHeight) demo.scrollIntoView();
    if (destino && opts.foco !== false) destino.focus({ preventScroll: true });
  };
  CS.accion('ir', function (el) {
    CS.ir(el.getAttribute('data-rol'), el.getAttribute('data-pantalla'), { parcela: el.getAttribute('data-parcela'), alerta: el.getAttribute('data-alerta'), reg: el.getAttribute('data-reg') });
  });

  function initNav() {
    var btn = $('.nav-toggle'), menu = $('#menu-principal');
    btn.addEventListener('click', function () {
      var abierto = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!abierto));
      btn.querySelector('.sr-only').textContent = abierto ? 'Abrir menú' : 'Cerrar menú';
      menu.classList.toggle('open', !abierto);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); menu.classList.remove('open'); btn.querySelector('.sr-only').textContent = 'Abrir menú'; }
    });
    $all('a[data-ir]').forEach(function (a) {
      a.addEventListener('click', function () { CS.ir(a.getAttribute('data-ir'), a.getAttribute('data-pantalla'), { foco: false }); });
    });
    rolTabs = CS.tablist($('#tabs-rol'));
    navs.agricultor = CS.tablist($('#nav-agricultor'));
    navs.tecnico = CS.tablist($('#nav-tecnico'));
    navs.cooperativa = CS.tablist($('#nav-cooperativa'));
  }

  /* ---------- contacto ---------- */
  function initContacto() {
    $('#form-contacto').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = $('#c-nombre'), c = $('#c-correo'), ok = true;
      [n, c].forEach(function (x) { x.removeAttribute('aria-invalid'); $('#' + x.id + '-error').textContent = ''; });
      if (n.value.trim().length < 3) { ok = false; n.setAttribute('aria-invalid', 'true'); n.setAttribute('aria-describedby', 'c-nombre-error'); $('#c-nombre-error').textContent = 'Escribe tu nombre y apellido.'; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.value.trim())) { ok = false; c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'c-correo-error'); $('#c-correo-error').textContent = 'Escribe un correo válido, por ejemplo nombre@correo.com.'; }
      if (!ok) { (n.getAttribute('aria-invalid') ? n : c).focus(); $('#contacto-ok').textContent = ''; return; }
      $('#contacto-ok').textContent = '¡Gracias, ' + n.value.trim().split(' ')[0] + '! Recibimos tu solicitud y te escribiremos a ' + c.value.trim() + '.';
      e.target.reset();
    });
  }

  /* ---------- render global ---------- */
  CS.limpiarMensajes = function () {
    ['#t-comparar-error', '#c-comparar-error', '#reg-error', '#reg-ok', '#rep-error', '#rep-ok', '#lectura-error', '#buscar-coop-msg', '#buscar-tecnico-msg', '#diag-status'].forEach(function (s) { var e = $(s); if (e) e.textContent = ''; });
    var c = $('#c-comparar'); if (c) c.hidden = true;
  };
  CS.renderTodo = function () {
    CS.vistas.agricultor.render();
    CS.vistas.tecnico.render();
    CS.vistas.cooperativa.render();
    if ($('#ficha').open) CS.renderDialogo();
  };

  function init() {
    CS.cargar();
    initNav();
    CS.vistas.agricultor.init();
    CS.vistas.tecnico.init();
    CS.vistas.cooperativa.init();
    initContacto();
    $('#ficha-cerrar').addEventListener('click', CS.cerrarDialogo);
    $('#ficha').addEventListener('close', function () {
      if ($('#ficha').open) return; /* el diálogo ya se volvió a abrir con otro contenido */
      actual = null;
      if (ultimoFoco && ultimoFoco.focus && document.contains(ultimoFoco)) ultimoFoco.focus();
    });
    $('#ficha').addEventListener('click', function (e) { if (e.target === this) CS.cerrarDialogo(); });
    $('#btn-reset').addEventListener('click', function () {
      CS.reiniciar(); CS.limpiarMensajes();
      CS.vistas.tecnico.state.sel = []; CS.vistas.tecnico.state.orden = 'nombre'; CS.vistas.tecnico.state.busqueda = '';
      CS.vistas.cooperativa.state.sel = []; CS.vistas.cooperativa.state.productor = '';
      $('#buscar-tecnico-input').value = ''; $('#buscar-tecnico-msg').textContent = '';
      CS.renderTodo();
      CS.toast('Se restablecieron los datos de ejemplo.');
    });
    CS.renderTodo();
  }

  /* Acceso para pruebas automatizadas (escenarios con conjuntos de datos vacíos) */
  window.CafeSync = {
    get datos() { return CS.datos; },
    set datos(v) { CS.datos = v; CS.renderTodo(); },
    renderTodo: function () { CS.renderTodo(); },
    ir: function (r, p) { CS.ir(r, p, { foco: false }); },
    riesgoParcela: function (id) { return CS.riesgoParcela(CS.parcela(id)); },
    estadoParcela: function (id) { return CS.estadoParcela(CS.parcela(id)); },
    reiniciar: function () { CS.reiniciar(); CS.limpiarMensajes(); CS.renderTodo(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
