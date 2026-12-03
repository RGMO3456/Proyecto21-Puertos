/* Controlador del prototipo: dos conjuntos de datos independientes (CSV original y CSV ampliado).
   Cada conjunto vive en su propio «slot» (S.slots[id]) con sus registros, su arreglo ordenado y su historial.
   Todas las vistas leen solo del conjunto activo (A()), por lo que nunca se mezclan registros. */
(function (P) {
  const $ = P.$, el = P.el, alm = P.alm, rnd = n => Math.floor(Math.random() * n);
  const CONJ = {
    original: { etiqueta: 'CSV original', esperados: 15000 },
    ampliado: { etiqueta: 'CSV ampliado', esperados: 30000 }
  };
  // Límite de filas por tabla: en pruebas, 1,000 filas tardan ~0.1 s en dibujarse; con 5,000 ya pasan de 0.6 s
  // y con 30,000 el navegador se bloquea. Por eso 1,000 es el máximo estable.
  const LIM = 1000, PRESETS = [10, 30, 50, 100, 250, 500, 1000];
  const S = { usuario: null, sesion: null, conClave: false, activo: null, n: 30, slots: { original: null, ampliado: null } };
  const A = () => S.activo ? S.slots[S.activo] : null;
  const tNs = ns => `${P.fmt(ns)} ns (${(ns / 1e6).toFixed(3)} ms)`;
  const fProm = v => Number.isInteger(v) ? P.fmt(v) : v.toLocaleString('es-MX', { maximumFractionDigits: 1 });
  const calma = () => document.body.classList.contains('reducir') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const TEXTO = P.CAMPOS.filter(c => c.t === 'str').map(c => c.n);   // campos con valores repetidos: se listan sus opciones

  /* ---------- apariencia (Configuración) ---------- */
  const CFG0 = { fondo: 'defecto', principal: 'azul', texto: 100, compacto: false, calma: false };
  const CFG = Object.assign({}, CFG0, alm.get('p21.config', {}));
  if (alm.get('p21.reducir', false)) CFG.calma = true;
  const FONDOS = [['defecto', 'Predeterminado'], ['#ffffff', 'Blanco'], ['#eceff3', 'Gris claro'], ['#e2f3ec', 'Menta'], ['#f7f1e3', 'Crema'], ['#ebe6f7', 'Lavanda'], ['#1b2638', 'Oscuro']];
  const PRINC = {   // [menú y botones, variante, acento, tinte]
    azul: ['Azul marino', '#0b2545', '#13315c', '#2f6fed', '#dbe6fb'], verde: ['Verde bosque', '#0f3d2e', '#17543f', '#1f9d6a', '#d9efe6'],
    vino: ['Vino', '#4a1230', '#651b43', '#c2417a', '#f3dbe7'], grafito: ['Grafito', '#1f2933', '#323f4b', '#607d8b', '#e1e7ec'],
    morado: ['Morado', '#2d1b5e', '#402a7d', '#7c5ce6', '#e5def8']
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mezcla = (h, o, t) => { const a = rgb(h), b = rgb(o); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const paleta = p => PRINC[p] ? PRINC[p].slice(1) : [p, mezcla(p, '#ffffff', .14), mezcla(p, '#ffffff', .35), mezcla(p, '#ffffff', .88)];
  function aplicarCfg() {
    const r = document.documentElement.style, b = document.body.classList;
    if (CFG.fondo === 'defecto') { r.removeProperty('--fondo'); b.remove('fondo-oscuro'); }
    else { r.setProperty('--fondo', CFG.fondo); b.toggle('fondo-oscuro', lum(CFG.fondo) < 0.35); }
    const [n1, n2, ac, ti] = paleta(CFG.principal);
    [['--navy', n1], ['--navy2', n2], ['--azul', ac], ['--tinte', ti]].forEach(([k, v]) => r.setProperty(k, v));
    r.fontSize = CFG.texto + '%'; b.toggle('compacto', !!CFG.compacto); b.toggle('reducir', !!CFG.calma);
  }
  const guardarCfg = () => { alm.set('p21.config', CFG); aplicarCfg(); };
  function dlgConfig() {
    const w = el('div', 'panel-cfg'), msg = el('p', 'cfg-msg');
    msg.setAttribute('role', 'alert');
    const swatch = (fila, valor, nombre, fondo, clic) => {
      const b = el('button', 'cfg-sw' + (valor === 'defecto' ? ' defecto' : '')); b.type = 'button'; b.title = nombre; b.dataset.v = valor;
      b.setAttribute('aria-label', nombre); if (fondo) b.style.background = fondo; b.addEventListener('click', clic); fila.appendChild(b); return b;
    };
    const marcar = () => w.querySelectorAll('.cfg-sw').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === 'f' ? b.dataset.v === CFG.fondo : b.dataset.v === CFG.principal)));
    // 1. Fondo
    const g1 = el('div', 'cfg-g'), f1 = el('div', 'cfg-fila'); g1.append(el('b', null, 'Color de fondo de la página'), f1);
    FONDOS.forEach(([v, n]) => { const b = swatch(f1, v, n, v === 'defecto' ? '' : v, () => { CFG.fondo = v; guardarCfg(); marcar(); }); b.dataset.g = 'f'; });
    const cf = el('input'); cf.type = 'color'; cf.title = 'Elegir otro color de fondo'; cf.setAttribute('aria-label', 'Elegir otro color de fondo'); cf.value = /^#/.test(CFG.fondo) ? CFG.fondo : '#dfe9fb';
    cf.addEventListener('input', () => { CFG.fondo = cf.value; msg.textContent = ''; guardarCfg(); marcar(); });
    f1.append(el('span', 'nota', 'o elige otro:'), cf);
    // 2. Color principal
    const g2 = el('div', 'cfg-g'), f2 = el('div', 'cfg-fila'); g2.append(el('b', null, 'Color principal (botones, tablas y acentos)'), f2);
    Object.keys(PRINC).forEach(k => { const b = swatch(f2, k, PRINC[k][0], PRINC[k][1], () => { CFG.principal = k; msg.textContent = ''; guardarCfg(); marcar(); }); b.dataset.g = 'p'; });
    const cp = el('input'); cp.type = 'color'; cp.title = 'Elegir otro color principal'; cp.setAttribute('aria-label', 'Elegir otro color principal'); cp.value = /^#/.test(CFG.principal) ? CFG.principal : PRINC[CFG.principal][1];
    cp.addEventListener('input', () => {
      if (lum(cp.value) > 0.3) { msg.textContent = 'Elige un color más oscuro: el texto blanco del menú y los botones dejaría de leerse bien.'; return; }
      msg.textContent = ''; CFG.principal = cp.value; guardarCfg(); marcar();
    });
    f2.append(el('span', 'nota', 'o elige otro:'), cp);
    // 3. Tamaño del texto
    const g3 = el('div', 'cfg-g'), st = el('select'); st.setAttribute('aria-label', 'Tamaño del texto');
    [['90', 'Pequeño'], ['100', 'Normal'], ['115', 'Grande'], ['130', 'Muy grande']].forEach(([v, n]) => st.appendChild(new Option(n, v)));
    st.value = String(CFG.texto); st.addEventListener('change', () => { CFG.texto = Number(st.value); guardarCfg(); });
    g3.append(el('b', null, 'Tamaño del texto'), st);
    // 4. Casillas
    const casilla = (txt, clave) => { const l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = !!CFG[clave]; i.addEventListener('change', () => { CFG[clave] = i.checked; guardarCfg(); }); l.append(i, document.createTextNode(' ' + txt)); return l; };
    const g4 = el('div', 'cfg-g'); g4.append(casilla('Tablas compactas (más filas a la vista)', 'compacto'), casilla('Reducir animaciones', 'calma'));
    const rst = el('button', 'btn sec chico', 'Restablecer apariencia'); rst.type = 'button';
    rst.addEventListener('click', () => { Object.assign(CFG, CFG0); guardarCfg(); $('dlg-c').replaceChildren(dlgConfig()); });
    w.append(g1, g2, g3, g4, msg, rst); marcar(); return w;
  }
  aplicarCfg();

  /* ---------- registro de accesos (y estado de bienvenida de cada usuario) ---------- */
  const KS = 'p21.sesiones', KUS = 'p21.usuarios', TOPE_SES = 300;
  const idSesion = () => 'S-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const fh = iso => new Date(iso).toLocaleString('es-MX');
  function registrarAcceso(nombre, conClave) {
    const us = alm.get(KUS, {}), k = nombre.toLowerCase(), ahora = new Date().toISOString();
    const u = us[k] || { nombre, accesos: 0, primero: ahora }, primera = !u.bv;     // «bv»: ya se le mostró la bienvenida
    u.accesos++; u.ultimo = ahora; u.bv = true; us[k] = u; alm.set(KUS, us);        // se marca como vista al mostrarla (una sola vez por usuario)
    const id = idSesion(), l = alm.get(KS, []); l.push({ id, u: nombre, c: conClave ? 'Con clave' : 'Sin clave', f: ahora });
    if (l.length > TOPE_SES) l.splice(0, l.length - TOPE_SES); alm.set(KS, l);
    return { id, primera };
  }
  function renderAccesos() {
    const us = alm.get(KUS, {}), ses = alm.get(KS, []), lista = Object.values(us);
    const total = lista.reduce((t, u) => t + u.accesos, 0), mios = S.usuario && us[S.usuario.toLowerCase()] ? us[S.usuario.toLowerCase()].accesos : 0;
    const c = $('acc-cards'); c.replaceChildren();
    [['Accesos registrados (todas las sesiones)', P.fmt(total)], ['Usuarios distintos', P.fmt(lista.length)],
     ['Accesos de ' + (S.usuario || 'este usuario'), P.fmt(mios)], ['Sesión actual', S.sesion || '—']].forEach(([t, v]) => {
      const d = el('div', 'info'), i = el('div'); i.append(el('span', null, t), el('b', null, v)); d.appendChild(i); c.appendChild(d);
    });
    P.tabla($('t-sesiones'), ['#', 'ID de sesión', 'Usuario (nombre declarado)', 'Tipo de ingreso', 'Fecha y hora de acceso', 'Estado'],
      ses.slice().reverse().map((x, i) => [ses.length - i, x.id, x.u, x.c, fh(x.f), x.id === S.sesion ? 'Sesión actual' : '']));
    P.tabla($('t-usuarios'), ['Usuario', 'Accesos', 'Primer acceso', 'Último acceso'],
      lista.sort((a, b) => b.accesos - a.accesos || a.nombre.localeCompare(b.nombre)).map(u => [u.nombre, P.fmt(u.accesos), fh(u.primero), fh(u.ultimo)]));
  }

  /* ---------- navegación, usuario y diálogos ---------- */
  const sucias = new Set();   // vistas con tablas pendientes de dibujar (solo se dibuja la vista visible)
  function pintarTablas(v) { if (v === 'carga') tablasCarga(); else if (v === 'orden') tablasOrden(); }
  function pedir(v) { const s = $('v-' + v); if (s && !s.hidden) pintarTablas(v); else sucias.add(v); }
  function sinVista(primera) {   // ningún apartado seleccionado: no se impone una sección predeterminada
    $('landing').hidden = false; $('bienvenida').hidden = !primera; $('activo').hidden = true;   // pantalla de inicio (foto; texto solo en el primer ingreso)
    document.querySelectorAll('.vista').forEach(s => { s.hidden = true; });
    document.querySelectorAll('.nav-b').forEach(b => b.setAttribute('aria-current', 'false'));
  }
  function mostrar(v) {
    $('landing').hidden = true; $('activo').hidden = false;   // al elegir cualquier apartado, la pantalla de inicio (y la bienvenida) dejan de mostrarse
    document.querySelectorAll('.vista').forEach(s => { s.hidden = s.id !== 'v-' + v; });
    document.querySelectorAll('.nav-b').forEach(b => b.setAttribute('aria-current', b.dataset.vista === v ? 'page' : 'false'));
    if (sucias.delete(v)) pintarTablas(v);
    $('contenido').scrollTop = 0; window.scrollTo(0, 0);
  }
  document.querySelectorAll('.nav-b').forEach(b => b.addEventListener('click', () => mostrar(b.dataset.vista)));

  // Usuarios invitados: usuario1, usuario2, … (contador guardado en el navegador; se omiten nombres ya registrados)
  function siguienteInvitado() {
    const us = alm.get(KUS, {}); let n = alm.get('p21.invitados', 0), nombre;
    do { n++; nombre = 'usuario' + n; } while (us[nombre.toLowerCase()]);
    alm.set('p21.invitados', n); return nombre;
  }
  function marcarCampos(faltan) {
    ['in-nombre', 'in-clave'].forEach(i => { const f = $(i), mal = faltan.includes(i); f.setAttribute('aria-invalid', String(mal)); f.closest('.campo-ico').classList.toggle('invalido', mal); });
  }
  ['in-nombre', 'in-clave'].forEach(i => $(i).addEventListener('input', () => marcarCampos([])));
  function entrar(conClave) {
    let n;
    if (conClave) {     // «Ingresar»: el nombre de usuario y la clave son obligatorios
      n = $('in-nombre').value.trim(); const clave = $('in-clave').value.trim();
      const faltan = [!n && 'in-nombre', !clave && 'in-clave'].filter(Boolean); marcarCampos(faltan);
      if (faltan.length) {
        P.msg('msg-login', faltan.length === 2 ? 'Para ingresar escribe tu nombre de usuario y tu clave.' : (faltan[0] === 'in-nombre' ? 'Escribe tu nombre de usuario.' : 'Escribe tu clave.'), 'err');
        $(faltan[0]).focus(); return;
      }
    } else { n = siguienteInvitado(); marcarCampos([]); }   // «Ingresar sin clave»: usuario invitado numerado
    S.usuario = n; S.conClave = conClave; $('in-clave').value = ''; P.msg('msg-login', '');
    const acc = registrarAcceso(n, conClave); S.sesion = acc.id;      // un solo registro por ingreso
    $('login').hidden = true; $('app').hidden = false; $('nombre-usuario').textContent = n;
    sinVista(acc.primera); renderTodo();                               // sin redirigir a «Introducción»; bienvenida solo en el primer ingreso de ese usuario
  }
  $('form-login').addEventListener('submit', e => { e.preventDefault(); entrar(true); });
  $('btn-sin-clave').addEventListener('click', () => entrar(false));
  $('btn-salir').addEventListener('click', () => {
    S.usuario = null; S.sesion = null; S.activo = null; S.slots = { original: null, ampliado: null }; S.conClave = false; S.metodoVacio = false; marcarCampos([]);
    $('menu-usuario').hidden = true; $('btn-usuario').setAttribute('aria-expanded', 'false'); $('landing').hidden = true;
    $('app').hidden = true; $('login').hidden = false; $('in-nombre').value = ''; $('in-nombre').focus(); renderTodo();
  });
  $('btn-usuario').addEventListener('click', e => {
    e.stopPropagation(); const m = $('menu-usuario'); m.hidden = !m.hidden; $('btn-usuario').setAttribute('aria-expanded', String(!m.hidden));
  });
  document.addEventListener('click', () => { $('menu-usuario').hidden = true; $('btn-usuario').setAttribute('aria-expanded', 'false'); });
  const DLG = {
    perfil: () => ['Perfil', [`Usuario: ${S.usuario} (nombre declarado, sin autenticación)`, `Sesión: ${S.sesion}`,
      S.conClave ? 'Ingreso con clave (el prototipo no la guarda).' : 'Ingreso sin clave.',
      A() ? `Conjunto activo: ${CONJ[S.activo].etiqueta} (${A().nombre}).` : 'Aún no hay un conjunto de datos activo.']],
    config: () => ['Configuración', []],
    ayuda: () => ['Ayuda', ['1. En «Carga de Datos» selecciona el CSV de 15,000 registros, el de 30,000 o ambos con un solo botón.',
      '2. En «Ordenación» pulsa «Ejecutar ordenación»: se elige al azar el campo clave y un algoritmo compatible.',
      '3. En «Búsqueda» pulsa «Ejecutar búsqueda», elige el campo y el valor, y pulsa «Buscar».',
      '4. Revisa «Reportes» y «Método Alfa». Al cambiar de conjunto, todo se muestra solo con sus propios datos.']]
  };
  document.querySelectorAll('[data-dlg]').forEach(b => b.addEventListener('click', () => {
    const [t, ls] = DLG[b.dataset.dlg](), c = $('dlg-c'); $('dlg-t').textContent = t; c.replaceChildren(...ls.map(x => el('p', null, x)));
    if (b.dataset.dlg === 'config') c.appendChild(dlgConfig());
    $('dlg').showModal();
  }));
  $('dlg-x').addEventListener('click', () => $('dlg').close());

  /* ---------- cantidad de registros a visualizar ---------- */
  const CTLS = [];
  const ALGOS_LISTA = ['Radix Sort', 'Counting Sort', 'Quick Sort', 'Merge Sort', 'Heap Sort', 'Bucket Sort'];
  // El algoritmo que realmente se ejecutó (r.alg, el mismo que usa P.ordenar) queda en verde; los demás permanecen en blanco.
  function marcarAlgoritmo(alg) {
    document.querySelectorAll('#lista-algos li').forEach(li => {
      const on = li.dataset.alg === alg; li.classList.toggle('ejecutado', on);
      if (on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });
  }
  function validarN(raw) {
    const t = String(raw).trim();
    if (!t) return { msg: 'Escribe una cantidad.' };
    if (!/^\d+$/.test(t)) return { msg: 'Solo se permiten números enteros positivos (sin decimales, signos ni letras).' };
    const n = Number(t);
    if (n < 1) return { msg: 'La cantidad mínima es 1.' };
    if (n > LIM) return { msg: `El máximo estable es ${P.fmt(LIM)} registros por tabla.` };
    return { n };
  }
  function setN(v) { S.n = v; sincCtl(); pedir('carga'); pedir('orden'); }
  function montarCtlN(div, k) {
    const sel = el('select', 'sel-n'), inp = el('input', 'in-n'), err = el('p', 'err-n'), btn = el('button', 'btn sec chico', 'Mostrar');
    sel.id = 'sel-n' + k; inp.id = 'in-n' + k; err.id = 'err-n' + k; err.setAttribute('role', 'alert');
    PRESETS.forEach(v => sel.appendChild(new Option(v === LIM ? `${P.fmt(v)} (límite máximo estable)` : P.fmt(v), v)));
    const per = new Option('Personalizado', 'x'); per.hidden = true; sel.appendChild(per);
    Object.assign(inp, { type: 'number', min: 1, max: LIM, step: 1, placeholder: `1 – ${P.fmt(LIM)}` }); inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('aria-describedby', err.id);
    btn.type = 'button';
    const l1 = el('label', null, 'Registros a visualizar:'), l2 = el('label', null, 'o escribe una cantidad:'); l1.htmlFor = sel.id; l2.htmlFor = inp.id;
    sel.addEventListener('change', () => { if (sel.value !== 'x') setN(Number(sel.value)); });
    const aplicar = () => { const r = validarN(inp.value); err.textContent = r.msg || ''; inp.setAttribute('aria-invalid', r.msg ? 'true' : 'false'); if (!r.msg) setN(r.n); };
    btn.addEventListener('click', aplicar); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); aplicar(); } });
    div.append(l1, sel, l2, inp, btn, err, el('p', 'nota', `Límite máximo estable: ${P.fmt(LIM)} registros por tabla; con más filas la página se vuelve lenta. Si el conjunto tiene menos registros, se muestran todos.`));
    if (div.hasAttribute('data-algos')) {   // lista de algoritmos a la derecha del selector de cantidad (solo en Ordenación)
      const ul = el('ul', 'lista-algos'); ul.id = 'lista-algos'; ul.setAttribute('aria-label', 'Algoritmos de ordenamiento');
      ALGOS_LISTA.forEach(a => { const li = el('li', null, a); li.dataset.alg = a; ul.appendChild(li); });
      div.classList.add('con-algos'); div.insertBefore(ul, err);      // en la misma línea que los controles (antes del aviso y la nota)
    }
    CTLS.push({ sel, inp, err, per });
  }
  function sincCtl() {
    CTLS.forEach(c => {
      const pre = PRESETS.includes(S.n); c.per.hidden = pre; c.per.textContent = `Personalizado (${P.fmt(S.n)})`;
      c.sel.value = pre ? String(S.n) : 'x'; c.inp.value = pre ? '' : S.n; c.err.textContent = ''; c.inp.setAttribute('aria-invalid', 'false');
    });
  }
  document.querySelectorAll('[data-ctl]').forEach((d, k) => montarCtlN(d, k));

  /* ---------- carga de archivos (un solo botón para ambos conjuntos) ---------- */
  async function procesarArchivo(f, cargadosAhora) {
    const rechazo = t => ({ ok: false, texto: `✖ «${f.name}»: rechazado, no se procesó. ${t}` });
    if (!/\.csv$/i.test(f.name)) return rechazo('El archivo debe tener extensión .csv.');
    const t0 = performance.now(), r = P.cargarCSV(await f.text());
    if (!r.registros) return rechazo(`${P.fmt(r.total)} error(es). Primeros ${r.errores.length}:\n   ` + r.errores.join('\n   '));
    const n = r.registros.length, id = Object.keys(CONJ).find(k => CONJ[k].esperados === n);
    if (!id) return rechazo(`Tiene ${P.fmt(n)} registros; debe tener exactamente ${P.fmt(CONJ.original.esperados)} (CSV original) o ${P.fmt(CONJ.ampliado.esperados)} (CSV ampliado).`);
    const ms = performance.now() - t0, reemplazo = S.slots[id] ? ' Reemplazó al archivo anterior de este conjunto.' : '';
    S.slots[id] = { id, nombre: f.name, tam: f.size, registros: r.registros, ms, orden: null, campo: null, ultima: null, res: null, resTxt: '', orig: null, proceso: null,
      metodo: null, infoMetodo: null, bloqBin: false, campoBusq: null, valorTxt: '', busq: null, vals: {}, hist: P.nuevoHistorial() };
    cargadosAhora.push(id);
    return { ok: true, id, texto: `✔ «${f.name}» → ${CONJ[id].etiqueta}: ${P.fmt(n)} registros, 10 columnas validadas en ${ms.toFixed(1)} ms.${reemplazo}` };
  }
  $('csv-archivos').addEventListener('change', async ev => {
    const files = [...ev.target.files]; ev.target.value = ''; if (!files.length) return;
    P.msg('estado-carga', `Leyendo ${files.length} archivo(s)…`); await new Promise(r => setTimeout(r, 0));
    const lineas = [], ahora = []; let mal = 0;
    for (const f of files) { const r = await procesarArchivo(f, ahora); lineas.push(r.texto); if (!r.ok) mal++; }
    if (ahora.length) {
      S.activo = ahora.includes('original') ? 'original' : ahora[0];                 // con dos archivos se activa el original
      lineas.push(`Conjunto activo: ${CONJ[S.activo].etiqueta}. Los datos están disponibles para ejecutar los algoritmos; los archivos del equipo no se modificaron.` +
        (ahora.length > 1 ? ' Cambia de conjunto con «Usar este conjunto».' : ''));
    }
    P.msg('estado-carga', lineas.join('\n'), ahora.length && !mal ? 'ok' : (ahora.length ? '' : 'err'));
    renderTodo();
  });

  /* ---------- ordenación ---------- */
  function registrarEj(s, tipo, e) {
    P.registrar(s.hist, tipo, e);   // historial local (sesión + conjunto)
    P.guardarBench(tipo, { u: S.usuario, s: S.sesion, c: s.id, t: e.total, campo: e.campo, m: tipo === 'orden' ? e.algoritmo : e.metodo, ns: e.ns, cmp: e.cmp, x: tipo === 'orden' ? e.mov : e.hallados, f: e.f });
  }
  $('btn-orden').addEventListener('click', () => {
    const s = A(); if (!s) return;
    const por = {}; Object.keys(P.CLAVES).forEach(c => por[c] = P.candidatos(c, s.registros));
    const total = Object.keys(por).reduce((t, c) => t + por[c].length, 0), ult = total > 1 ? s.ultima : null;
    const libres = c => por[c].filter(a => !(ult && ult.campo === c && ult.algoritmo === a));
    const campos = Object.keys(por).filter(c => libres(c).length);       // 1.º campo clave, 2.º algoritmo compatible
    const campo = campos[rnd(campos.length)], lista = libres(campo), alg = lista[rnd(lista.length)];
    const r = P.ordenar(alg, s.registros, campo);                        // trabaja sobre una copia; s.registros no se toca
    const k = P.CLAVES[campo].clave, n = s.registros.length;
    s.orden = r.orden; s.campo = campo; s.ultima = { campo, algoritmo: alg }; s.res = { alg, campo, clave: k, ns: r.ns, cmp: r.cmp, mov: r.mov };
    s.resTxt = `Se ordenaron ${P.fmt(s.orden.length)} registros por el campo ${campo} (clave ${k}) usando el método ${alg} en ${P.fmt(r.ns)} nanosegundos. Comparaciones: ${P.fmt(r.cmp)}. Intercambios/Movimientos: ${P.fmt(r.mov)}`;
    s.orig = { campo, ordenado: P.estaOrdenado(s.registros, campo), muestra: s.registros.slice(0, 10).map(x => x[campo]) };
    s.proceso = { n, ok: s.orden.length === n && P.estaOrdenado(s.orden, campo), campo, min: s.orden[0][campo], max: s.orden[n - 1][campo], cmpReg: r.cmp / n, movReg: r.mov / n };
    s.metodo = null; s.infoMetodo = null; s.busq = null; s.bloqBin = false; s.valorTxt = '';    // la búsqueda previa ya no corresponde al nuevo orden
    registrarEj(s, 'orden', { clave: k, campo, algoritmo: alg, ns: r.ns, cmp: r.cmp, mov: r.mov, total: n });
    sumarAlfa(alg);
    renderOrden(true); renderBusq(); renderReportes(); renderAlfa();
  });

  /* ---------- búsqueda ---------- */
  const base = s => s.orden || s.registros;   // arreglo sobre el que se busca: el ordenado si ya se ordenó; si no, el CSV en su orden de carga
  const tituloCoincidencias = s => { $('tit-hallados').textContent = s && !s.orden ? 'Coincidencias (registros del CSV en el orden de carga)' : 'Coincidencias (registros del arreglo ordenado)'; };
  function valoresCampo(s, campo) {   // valores distintos del campo y cuántos registros tiene cada uno (a partir del arreglo ordenado)
    if (s.vals[campo]) return s.vals[campo];
    const m = new Map(); for (const r of base(s)) m.set(r[campo], (m.get(r[campo]) || 0) + 1);
    return (s.vals[campo] = [...m].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'es')));
  }
  function pintarOpciones() {
    const s = A(), box = $('opciones-busq');
    if (!s || s.metodo !== 'Búsqueda Lineal') { box.hidden = true; return; }   // la búsqueda binaria no usa este panel
    box.hidden = false; const campo = $('campo-busq').value, lista = $('opc-lista'); lista.replaceChildren();
    if (!TEXTO.includes(campo)) {
      $('opc-titulo').textContent = `Campo «${campo}»: ${P.tipoDato(campo)}`;
      $('opc-nota').textContent = 'Este campo tiene demasiados valores distintos para listarlos: escribe el valor exacto (puedes copiarlo de las tablas de registros).'; return;
    }
    const vals = valoresCampo(s, campo), txt = $('valor-busq').value.trim().toLowerCase(); let coin = 0;
    $('opc-titulo').textContent = `Valores disponibles en «${campo}» (${P.fmt(vals.length)})`;
    vals.slice(0, 300).forEach(([v, n]) => {
      const b = el('button', 'opc'), t = String(v).toLowerCase(); b.type = 'button'; b.dataset.valor = v; b.setAttribute('role', 'listitem');
      b.append(document.createTextNode(v), el('small', null, `(${P.fmt(n)})`));
      if (txt && t.includes(txt)) { b.classList.add('coincide'); coin++; } else if (txt) b.classList.add('apagado');
      if (t === txt) b.classList.add('sel'); lista.appendChild(b);
    });
    $('opc-nota').textContent = txt ? `${coin} de ${vals.length} valores coinciden con lo escrito; todas las opciones siguen disponibles. Haz clic en una para usarla.`
      : 'Haz clic en un valor para usarlo en «Valor a buscar» o escríbelo. Entre paréntesis, cuántos registros lo tienen.';
  }
  $('opc-lista').addEventListener('click', e => {
    const b = e.target.closest('.opc'), s = A(); if (!b || !s) return;
    $('valor-busq').value = b.dataset.valor; s.valorTxt = b.dataset.valor; pintarOpciones(); $('btn-buscar').focus();
  });
  $('valor-busq').addEventListener('input', () => { const s = A(); if (s) s.valorTxt = $('valor-busq').value; pintarOpciones(); });
  $('valor-busq').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-buscar').click(); });
  $('campo-busq').addEventListener('change', e => {    // cambiar de campo después de buscar: se limpia el valor y se actualizan las opciones
    const s = A(); if (!s) return; s.campoBusq = e.target.value; s.valorTxt = ''; $('valor-busq').value = ''; pintarOpciones();
  });
  $('btn-metodo').addEventListener('click', () => {
    const s = A();
    if (!s) { S.metodoVacio = true; renderBusq(); return; }          // sin CSV: se indica la búsqueda lineal y se pide cargar datos
    const ordenado = !!s.orden;
    s.metodo = ordenado ? ['Búsqueda Lineal', 'Búsqueda Binaria'][rnd(2)] : 'Búsqueda Lineal';   // la binaria nunca sale si el CSV no está ordenado
    s.busq = null; s.valorTxt = '';
    if (s.metodo === 'Búsqueda Binaria') {
      s.campoBusq = s.campo; s.bloqBin = !P.estaOrdenado(s.orden, s.campo);
      s.infoMetodo = s.bloqBin ? ['La estructura no está ordenada por el campo requerido: no se ejecutará la búsqueda binaria.', 'err']
        : [`Método seleccionado: ${s.metodo}. Solo puede buscar por el campo con el que se ordenaron los datos (${s.campo}, ya verificado como ordenado) y necesita que el arreglo siga ordenado. Escribe el valor exacto a buscar.`, 'ok'];
    } else {
      s.bloqBin = false; s.campoBusq = s.campoBusq || P.CAMPOS[0].n;
      s.infoMetodo = [`Método seleccionado: ${s.metodo}. Elige cualquiera de los 10 campos.` + (ordenado ? '' : ' El CSV aún no está ordenado: se recorre en el orden de carga y la búsqueda binaria no estará disponible hasta ordenarlo.'), 'ok'];
    }
    renderBusq();
  });
  $('btn-buscar').addEventListener('click', () => {
    const s = A(); if (!s || !s.metodo) return;
    const arr = base(s), campo = $('campo-busq').value, bin = s.metodo === 'Búsqueda Binaria', txt = $('valor-busq').value; s.valorTxt = txt;
    if (bin && (campo !== s.campo || !P.estaOrdenado(arr, campo))) return P.msg('res-busq', 'Búsqueda binaria bloqueada: los datos no están ordenados por ese campo.', 'err');
    const v = P.parseValor(campo, txt);
    if (v === null) return P.msg('res-busq', 'Escribe un valor válido (en campos numéricos, solo dígitos y punto decimal).', 'err');
    const r = (bin ? P.buscarBinaria : P.buscarLineal)(arr, campo, v);       // sobre el arreglo ordenado; si aún no se ordenó, sobre el CSV cargado (solo lineal)
    s.busq = { campo, metodo: s.metodo, txt, r, total: arr.length, arr };
    registrarEj(s, 'busq', { campo, metodo: s.metodo, valor: txt.trim(), ns: r.ns, cmp: r.cmp, hallados: r.pos.length, total: arr.length });
    pintarBusq(s, true); renderReportes();
  });
  function pintarProgBusq(pct, txt, animar) {
    const b = $('bus-prog'), anima = animar && !calma(); b.style.transition = anima ? '' : 'none'; b.style.width = anima ? '0' : pct + '%';
    $('bus-txt').textContent = anima ? 'Buscando…' : txt;
    if (anima) { requestAnimationFrame(() => requestAnimationFrame(() => { b.style.width = pct + '%'; })); setTimeout(() => { $('bus-txt').textContent = txt; }, 1150); }
  }
  function pintarBusq(s, animar) {
    const b = s && s.busq;
    if (!b) {
      tituloCoincidencias(s); P.msg('res-busq', ''); $('r-estado').textContent = 'Resultado'; $('r-estado').className = ''; $('r-detalle').textContent = 'Aún no hay una búsqueda.';
      $('pills').replaceChildren(); pintarProgBusq(0, 'En espera', false);
      ['bb-tiempo', 'bb-cmp', 'bb-hall'].forEach(i => { $(i).textContent = '—'; }); $('t-hallados').replaceChildren(); return;
    }
    const { r, campo, metodo, arr } = b, n = arr.length, pos = r.pos, hay = pos.length > 0; tituloCoincidencias(s);
    let txtMsg = `Se realizó la búsqueda en ${P.fmt(n)} registros por el campo ${campo} usando el método ${metodo} en ${P.fmt(r.ns)} nanosegundos. Comparaciones: ${P.fmt(r.cmp)}. Coincidencias: ${P.fmt(pos.length)}`;
    if (!hay && TEXTO.includes(campo) && b.txt.trim()) {   // ayuda: valores disponibles que contienen lo escrito
      const t = b.txt.trim().toLowerCase(), sim = valoresCampo(s, campo).map(x => x[0]).filter(v => String(v).toLowerCase().includes(t)).slice(0, 5);
      txtMsg += sim.length ? `\nNo hay ese valor exacto. Valores disponibles que contienen lo escrito: ${sim.join(', ')}.` : '\nEse valor no existe en el campo; revisa las opciones disponibles.';
    }
    P.msg('res-busq', txtMsg, hay ? 'ok' : '');
    $('r-estado').textContent = hay ? 'Registro encontrado' : 'Registro no encontrado'; $('r-estado').className = hay ? 'est-ok' : 'est-bad';
    const d = $('r-detalle'); d.replaceChildren();
    if (hay) {
      const reg = arr[pos[0]], p0 = el('div'); p0.append(el('b', null, 'Posición (fila): '), document.createTextNode(`${P.fmt(pos[0] + 1)} de ${P.fmt(n)}`)); d.appendChild(p0);
      [campo, ...['id_contenedor_teu', 'puerto_operacion', 'linea_naviera'].filter(c => c !== campo)].forEach((k, i) => {
        const p = el('div'); p.append(el('b', null, k + (i === 0 ? ' (campo buscado): ' : ': ')), el('span', i === 0 ? 'campo-b' : null, String(reg[k]))); d.appendChild(p);
      });
      if (pos.length > 1) d.appendChild(el('div', 'nota', `Se muestra la primera de ${P.fmt(pos.length)} coincidencias.`));
    } else d.textContent = `No hay registros con ese valor en «${campo}».`;
    const pl = $('pills'); pl.replaceChildren();
    if (hay) for (let j = Math.max(0, pos[0] - 5); j <= Math.min(n - 1, pos[0] + 5); j++) {
      const p = el('span', 'pill' + (j === pos[0] ? ' hit' : ''), String(arr[j][campo])); p.title = `Fila ${j + 1}: ${arr[j][campo]}`; pl.appendChild(p);
    }
    pintarProgBusq(100, hay ? 'Búsqueda completada' : 'Búsqueda completada: sin coincidencias', animar);
    $('bb-tiempo').textContent = tNs(r.ns); $('bb-cmp').textContent = P.fmt(r.cmp); $('bb-hall').textContent = P.fmt(pos.length);
    // La tabla se arma SOLO con registros del arreglo en que se buscó (el ordenado, o el CSV cargado si aún no se ordenó), con las posiciones devueltas por la búsqueda (máx. 100).
    const hallados = pos.slice(0, 100).map(i => [i, arr[i]]);
    P.tabla($('t-hallados'), ['Fila', ...P.CAMPOS.map(c => c.n)], hallados.map(([i, reg]) => [i + 1, ...P.CAMPOS.map(c => reg[c.n])]));
    P.resaltarCol($('t-hallados'), 1 + P.CAMPOS.findIndex(c => c.n === campo));    // resalta la columna del campo buscado
  }

  /* ---------- benchmarks (mismo formato en Ordenación, Búsqueda y Reportes) ---------- */
  const TB = {
    orden: { nombre: 'ordenamiento', hist: 'Exportar historial de ordenamiento', col: ['Campo clave', 'Tipo de dato', 'Método de ordenamiento', 'Ejecuciones', 'Tiempo prom. (ns)', 'Comparaciones prom.', 'Movimientos prom.'] },
    busq: { nombre: 'búsqueda', hist: 'Exportar historial de búsqueda', col: ['Campo buscado', 'Tipo de dato', 'Método de búsqueda', 'Ejecuciones', 'Tiempo prom. (ns)', 'Comparaciones prom.', 'Coincidencias prom.'] }
  };
  const localDe = (s, tipo) => !s ? [] : s.hist[tipo].map(e => ({ c: s.id, campo: e.campo, m: tipo === 'orden' ? e.algoritmo : e.metodo, ns: e.ns, cmp: e.cmp, x: tipo === 'orden' ? e.mov : e.hallados }));
  // Filas de la tabla y datos de la gráfica a partir de un resumen (con o sin columna «Conjunto»)
  function tablaBench(tipo, res, conConjunto) {
    const col = conConjunto ? ['Conjunto', ...TB[tipo].col] : TB[tipo].col;
    const filas = res.map(a => { const f = [a.campo, P.tipoDato(a.campo), a.m, P.fmt(a.n), P.fmt(a.ns), fProm(a.cmp), fProm(a.x)]; return conConjunto ? [CONJ[a.c].etiqueta, ...f] : f; });
    const items = res.map(a => ({ k: `${conConjunto ? CONJ[a.c].etiqueta + ' · ' : ''}${a.campo} — ${a.m}`, v: a.ns, t: tNs(a.ns) }));
    return { col, filas, items };
  }
  function bloqueBench(clase, rotulo, titulo, nota, tipo, res) {
    const b = el('section', 'bloque ' + clase), h = el('h3'); h.append(el('span', 'badge ' + clase, rotulo), document.createTextNode(titulo)); b.append(h, el('p', 'nota', nota));
    if (!res.length) { b.appendChild(el('p', 'nota', 'Sin ejecuciones todavía.')); return b; }
    const t = tablaBench(tipo, res, clase === 'general'), tb = el('div', 'scroll'), g = el('div', 'grafica');
    P.tabla(tb, t.col, t.filas); barrasSimples(g, t.items, clase === 'local' ? 'loc' : 'gen');
    b.append(tb, el('h4', 'mini-t', 'Comparación gráfica por campo y método (tiempo promedio)'), g); return b;
  }
  function pintarBench(cont, tipo) {
    const s = A(), T = TB[tipo], loc = localDe(s, tipo), gen = P.leerBench(tipo); cont.replaceChildren();
    const ac = el('div', 'acciones-bench'), b1 = el('button', 'btn sec', T.hist), b2 = el('button', 'btn', 'Exportar benchmark (TXT)');
    b1.dataset.exp = 'hist-' + tipo; b2.dataset.exp = 'txt-' + tipo; b1.disabled = !loc.length; b2.disabled = !loc.length && !gen.length; ac.append(b1, b2);
    const ses = new Set(gen.map(e => e.s)).size, usu = new Set(gen.map(e => e.u)).size;
    cont.append(ac,
      bloqueBench('local', 'LOCAL', ` Benchmark local de ${T.nombre} · sesión de ${S.usuario || '—'}${s ? ' · ' + CONJ[s.id].etiqueta : ''}`,
        'Solo las ejecuciones de esta sesión sobre el conjunto activo.', tipo, P.resumenBench(loc)),
      bloqueBench('general', 'GENERAL', ` Benchmark general de ${T.nombre} · todas las sesiones y usuarios de este navegador`,
        `${P.fmt(gen.length)} ejecuciones · ${P.fmt(ses)} sesiones · ${P.fmt(usu)} usuarios. Incluye ambos conjuntos (cada fila indica el suyo) y se conserva entre sesiones.`, tipo, P.resumenBench(gen)));
  }
  function exportarTxt(tipo) {
    const s = A(), T = TB[tipo], loc = localDe(s, tipo), gen = P.leerBench(tipo), rl = P.resumenBench(loc), rg = P.resumenBench(gen);
    const detalle = !s ? [] : tipo === 'orden' ? s.hist.orden.map(e => [e.n, e.clave, e.campo, e.algoritmo, e.ns, e.cmp, e.mov]) : s.hist.busq.map(e => [e.n, e.campo, e.metodo, e.valor, e.ns, e.cmp, e.hallados]);
    const txt = P.benchTxt({
      titulo: T.nombre, usuario: S.usuario, sesion: S.sesion, conjunto: s ? `${CONJ[s.id].etiqueta} · ${s.nombre} · ${P.fmt(s.registros.length)} registros` : 'ninguno',
      cabLocal: tablaBench(tipo, rl, false).col, cabGeneral: tablaBench(tipo, rg, true).col,
      resLocal: tablaBench(tipo, rl, false).filas, resGeneral: tablaBench(tipo, rg, true).filas,
      cabDetalle: tipo === 'orden' ? ['#', 'Clave', 'Campo', 'Algoritmo', 'Tiempo (ns)', 'Comparaciones', 'Movimientos'] : ['#', 'Campo', 'Método', 'Valor buscado', 'Tiempo (ns)', 'Comparaciones', 'Coincidencias'],
      detalleLocal: detalle, nGeneral: gen.length, sesionesGeneral: new Set(gen.map(e => e.s)).size, usuariosGeneral: new Set(gen.map(e => e.u)).size,
      nota: 'Los tiempos son mediciones reales (performance.now) de las ejecuciones hechas en este navegador; no hay datos simulados. El nivel general solo acumula lo registrado en este navegador.'
    });
    P.descargarTxt(`benchmark_${T.nombre.replace('ú', 'u')}_${s ? s.id : 'sin-conjunto'}.txt`, txt);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-exp]'); if (!b || b.disabled) return;
    const [k, t] = b.dataset.exp.split('-'), s = A();
    if (k === 'txt') return exportarTxt(t);
    if (s) (t === 'orden' ? P.exportarOrden : P.exportarBusq)(s.hist, s.id);
  });
  function barrasSimples(cont, items, cls) {
    cont.replaceChildren(); if (!items.length) { cont.appendChild(el('p', 'nota', 'Sin datos para graficar todavía.')); return; }
    const mx = Math.max(...items.map(i => i.v)) || 1;
    items.forEach(x => {
      const f = el('div', 'fila'), w = el('div', 'barra'), b = el('i'); b.className = x.alfa ? 'alfa' : (cls || '');
      f.title = x.k; w.appendChild(b); f.append(el('span', null, x.k), w, el('span', null, x.t)); cont.appendChild(f);
      setTimeout(() => { b.style.width = (x.v / mx * 100) + '%'; }, 40);
    });
  }

  /* ---------- reportes ---------- */
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('.rep').forEach(r => { r.hidden = r.id !== 'rep-' + t.dataset.rep; });
  }));
  function renderReportes() {
    const s = A(), H = s ? s.hist : P.nuevoHistorial();
    pintarBench($('bench-rep-orden'), 'orden'); pintarBench($('bench-rep-busq'), 'busq');
    P.tabla($('t-hist'), ['Ejec.', 'Clave', 'Campo', 'Algoritmo', 'Tiempo (ns)', 'Comparaciones', 'Mov./Intercambios'],
      H.orden.map(e => [e.n, e.clave, e.campo, e.algoritmo, P.fmt(e.ns), P.fmt(e.cmp), P.fmt(e.mov)]));
    $('nota-hist-orden').textContent = H.orden.length ? '' : (s ? 'Aún no hay ordenamientos de este conjunto en esta sesión.' : 'Carga un conjunto de datos para empezar.');
    P.tabla($('t-busq'), ['Ejec.', 'Campo', 'Método', 'Valor', 'Tiempo (ns)', 'Comparaciones', 'Coincidencias'],
      H.busq.map(e => [e.n, e.campo, e.metodo, e.valor, P.fmt(e.ns), P.fmt(e.cmp), P.fmt(e.hallados)]));
    $('nota-hist-busq').textContent = H.busq.length ? '' : (s ? 'Aún no hay búsquedas de este conjunto en esta sesión.' : 'Carga un conjunto de datos para empezar.');
    // Análisis comparativo (referencia de formato): promedios por campo clave y algoritmo del conjunto activo en esta sesión
    const t = tablaBench('orden', P.resumenBench(localDe(s, 'orden')), false);
    P.tabla($('t-comp'), t.col, t.filas);
    $('nota-comp').textContent = t.filas.length ? 'Cada fila promedia todas las ejecuciones de ese campo y método en el conjunto activo.' : 'Ejecuta ordenamientos para ver el análisis comparativo.';
    barrasSimples($('g-comp'), t.items, 'loc');
  }

  /* ---------- método Alfa ---------- */
  const KG = 'p21.alfa.general', KU = n => 'p21.alfa.usuario.' + n;
  function sumarAlfa(alg) {
    [KG, KU(S.usuario)].forEach(k => { const t = alm.get(k, {}); t[S.activo] = t[S.activo] || {}; t[S.activo][alg] = (t[S.activo][alg] || 0) + 1; alm.set(k, t); });
  }
  const conteos = amb => { if (!S.activo) return {}; const t = alm.get(amb === 'g' ? KG : KU(S.usuario), {}); return t[S.activo] || {}; };
  $('btn-reset-alfa').addEventListener('click', () => {
    if (!S.activo) return; const t = alm.get(KU(S.usuario), {}); delete t[S.activo]; alm.set(KU(S.usuario), t); renderAlfa();
  });
  function renderAlfa() {
    const s = A(), cu = conteos('u'), cg = conteos('g'), au = P.alfaDe(cu), ag = P.alfaDe(cg);
    const nom = a => a ? a.nombres.join(' y ') : (s ? 'Sin ejecuciones' : '—');
    $('alfa-u').textContent = nom(au); $('alfa-g').textContent = nom(ag); $('btn-reset-alfa').disabled = !s;
    $('alfa-ambito').textContent = s ? `Conjunto: ${CONJ[S.activo].etiqueta}. El Alfa General acumula las ejecuciones de todos los usuarios de este navegador para este conjunto; reiniciar el Alfa del Usuario no lo modifica.` : 'Carga un conjunto de datos para ver el Método Alfa.';
    const graf = (id, c, a) => barrasSimples($(id), P.usoAlgoritmos(c).map(([alg, u, p]) => {
      const es = !!a && a.nombres.includes(alg); return { k: es ? alg + ' ★ ALFA' : alg, v: p, t: `${P.fmt(u)} (${p.toFixed(1)} %)`, alfa: es };
    }));
    if (s) { graf('g-alfa-u', cu, au); graf('g-alfa-g', cg, ag); } else { $('g-alfa-u').replaceChildren(); $('g-alfa-g').replaceChildren(); }
    const pt = (c, a) => a ? `${(a.n / P.usoAlgoritmos(c).reduce((t, x) => t + x[1], 0) * 100).toFixed(1)} % (${P.fmt(a.n)} uso${a.n === 1 ? '' : 's'})` : '—';
    if (s) P.tabla($('t-alfa'), ['Ámbito', 'Algoritmo Alfa', 'Puntaje (% de uso)', 'Estado de control'],
      [['Usuario registrado', nom(au), pt(cu, au), 'Reiniciable de forma independiente'], ['General (acumulado global)', nom(ag), pt(cg, ag), 'Protegido (sin afectación por reinicio)']]);
    else $('t-alfa').replaceChildren();
    renderAccesos();
  }

  /* ---------- pintado de vistas ---------- */
  function renderCarga() {
    const s = A();
    $('k-archivo').textContent = s ? s.nombre : '—'; $('k-tam').textContent = s ? `${CONJ[s.id].etiqueta} · ${P.fmt(Math.round(s.tam / 1024))} KB` : 'Sin datos';
    $('k-reg').textContent = s ? P.fmt(s.registros.length) : '0'; $('k-estado').textContent = s ? 'Cargado en RAM' : 'Sin datos';
    $('k-listo').textContent = s ? 'Datos disponibles para ejecutar los algoritmos.' : 'Selecciona un CSV para empezar.';
    pedir('carga');
  }
  function tablasCarga() {
    const s = A(); if (!s) { $('t-primeros').replaceChildren(); $('t-ultimos').replaceChildren(); return; }
    const R = s.registros, ini = Math.max(0, R.length - S.n);
    P.tablaRegistros($('t-primeros'), R.slice(0, S.n), 1); P.tablaRegistros($('t-ultimos'), R.slice(ini), ini + 1);   // orden de carga
  }
  function tablasOrden() {
    const s = A(), o = s && s.orden;
    if (!o) { $('t-ordenados').replaceChildren(); $('t-ultimos-ordenados').replaceChildren(); return; }
    const ini = Math.max(0, o.length - S.n);
    P.tablaRegistros($('t-ordenados'), o.slice(0, S.n), 1);                    // primeros registros del arreglo ordenado
    P.tablaRegistros($('t-ultimos-ordenados'), o.slice(ini), ini + 1);         // últimos registros del arreglo ordenado
  }
  // Proceso de ordenamiento: animación de carga ilustrativa (duración fija); lo medido de verdad está en el resultado y en Reportes.
  let animT = [];
  function pintarProceso(s, animar) {
    animT.forEach(clearTimeout); animT = [];
    const p = s && s.proceso, bar = $('viz-prog'), txt = $('viz-txt'), ver = $('p-ver'), pasos = [...document.querySelectorAll('#pasos li')];
    const marcar = (i, fin) => pasos.forEach((li, k) => { li.className = fin || k < i ? 'hecho' : (k === i ? 'act' : ''); });
    const fin = () => {
      bar.classList.remove('corre'); bar.style.width = '100%'; txt.textContent = 'Ordenamiento completado'; marcar(3, true);
      ver.className = 'verif' + (p.ok ? '' : ' mal'); ver.textContent = p.ok ? `✔ Orden verificado: ascendente por ${p.campo}` : '✖ El orden no pudo verificarse';
    };
    if (!p) { bar.classList.remove('corre'); bar.style.width = '0'; txt.textContent = 'En espera'; marcar(-1); ver.textContent = ''; return; }
    if (!animar || calma()) { bar.style.transition = 'none'; fin(); return; }
    bar.style.transition = 'width 1.5s linear'; bar.style.width = '0'; bar.classList.add('corre'); ver.textContent = '';
    txt.textContent = `Preparando ${P.fmt(p.n)} registros…`; marcar(0);
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '100%'; }));
    animT.push(setTimeout(() => { marcar(1); txt.textContent = `Ordenando ${P.fmt(p.n)} registros…`; }, 400),
      setTimeout(() => { marcar(2); txt.textContent = 'Verificando el orden…'; }, 1000), setTimeout(fin, 1500));
  }
  function renderOrden(animar) {
    const s = A(), r = s && s.res, p = s && s.proceso;
    $('btn-orden').disabled = !s;
    if (!s) P.msg('res-orden', 'Primero carga un CSV en «Carga de Datos».');
    else if (!r) P.msg('res-orden', `Datos de ${CONJ[s.id].etiqueta} listos (${P.fmt(s.registros.length)} registros). Ejecuta la ordenación.`);
    else P.msg('res-orden', s.resTxt, 'ok');
    $('k-metodo').textContent = r ? r.alg : '—'; marcarAlgoritmo(r ? r.alg : null); $('k-campo').textContent = 'Campo clave: ' + (r ? `${r.campo} (clave ${r.clave})` : '—');
    $('b-tiempo').textContent = r ? tNs(r.ns) : '—'; $('b-cmp').textContent = r ? P.fmt(r.cmp) : '—'; $('b-mov').textContent = r ? P.fmt(r.mov) : '—';
    const eo = $('k-estado-orig'), o = s && s.orig;
    eo.textContent = o ? 'Datos originales: ' + (o.ordenado ? 'YA ORDENADOS' : 'NO ORDENADOS') : 'Datos originales: —'; eo.className = o && o.ordenado ? 'est-ok' : 'est-bad';
    $('k-muestra').replaceChildren(...(o ? o.muestra.map(v => el('span', null, String(v))) : []));
    // «Última ejecución» (ahora en Reportes): si el algoritmo no compara claves, el cero es el valor real y se explica
    $('nota-cmp').textContent = r && r.cmp === 0 ? `Comparaciones: 0 es el valor real. ${r.alg} no compara claves entre sí: ordena contando o distribuyendo valores, por eso no realiza comparaciones.` : '';
    pintarProceso(s, animar);
    pedir('orden');
  }
  function renderBusq() {
    const s = A();
    $('btn-metodo').disabled = false;                                   // el botón siempre está habilitado
    $('k-metodo-busq').textContent = s ? (s.metodo || '—') : (S.metodoVacio ? 'Búsqueda Lineal' : '—');
    if (!s) P.msg('info-metodo', S.metodoVacio ? 'Método seleccionado: Búsqueda Lineal. Aún no hay datos: carga un CSV en «Carga de Datos» para poder buscar.' : 'Pulsa «Ejecutar búsqueda». Para buscar, primero carga un CSV en «Carga de Datos».');
    else if (!s.metodo) P.msg('info-metodo', 'Pulsa «Ejecutar búsqueda» para elegir el método de búsqueda.' + (s.orden ? '' : ' Mientras el CSV no esté ordenado, solo se usa la búsqueda lineal.'));
    else P.msg('info-metodo', ...s.infoMetodo);
    const f = $('form-busq'); f.hidden = !(s && s.metodo);
    if (!f.hidden) {
      const sel = $('campo-busq'), bin = s.metodo === 'Búsqueda Binaria';
      sel.replaceChildren(...P.CAMPOS.map(c => new Option(c.n, c.n)));
      sel.value = bin ? s.campo : (s.campoBusq || P.CAMPOS[0].n); sel.disabled = bin; sel.classList.add('resaltado'); $('btn-buscar').disabled = s.bloqBin;
      $('valor-busq').value = s.valorTxt || '';
    }
    pintarOpciones(); pintarBusq(s, false);
  }
  function renderChip() {
    const s = A(), c = $('activo'); c.className = 'activo' + (s ? ' on' : ''); c.replaceChildren();
    if (!s) { c.textContent = 'Sin conjunto activo: selecciona un CSV en «Carga de Datos».'; return; }
    const b = el('b', null, CONJ[s.id].etiqueta); c.append(document.createTextNode('Conjunto activo: '), b, document.createTextNode(` · ${s.nombre} · ${P.fmt(s.registros.length)} registros · datos disponibles para los algoritmos`));
  }
  function renderTodo() { sincCtl(); renderChip(); renderCarga(); renderOrden(); renderBusq(); renderReportes(); renderAlfa(); }

  renderTodo();
})(window.P21);
