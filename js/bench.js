/* Benchmarks: almacenamiento persistente de ejecuciones (nivel general), resumen por campo y método,
   y exportación a TXT. Cada ejecución guardada es una medición real; nada se simula. */
(function (P) {
  const K = { orden: 'p21.bench.orden', busq: 'p21.bench.busq' }, TOPE = 3000;   // se conservan las últimas 3,000 por tipo

  // Ejecución persistida: { u: usuario, s: sesión, c: conjunto, t: registros, campo, m: método, ns, cmp, x: movimientos | coincidencias, f: fecha ISO }
  P.guardarBench = (tipo, e) => {
    const l = P.alm.get(K[tipo], []); l.push(e); if (l.length > TOPE) l.splice(0, l.length - TOPE); P.alm.set(K[tipo], l);
  };
  P.leerBench = tipo => P.alm.get(K[tipo], []);

  P.tipoDato = campo => {
    const c = P.CAMPOS.find(x => x.n === campo);
    return { int: 'Numérico (entero)', fecha: 'Fecha (AAAAMMDD)', float: 'Decimal', str: 'Texto' }[c.t] || c.t;
  };

  // Promedios por (conjunto, campo, método). Devuelve filas ordenadas por conjunto, campo y método.
  P.resumenBench = entradas => {
    const g = new Map(), orden = P.CAMPOS.map(c => c.n);
    for (const e of entradas) {
      const k = e.c + '|' + e.campo + '|' + e.m;
      const a = g.get(k) || { c: e.c, campo: e.campo, m: e.m, n: 0, ns: 0, cmp: 0, x: 0 };
      a.n++; a.ns += e.ns; a.cmp += e.cmp; a.x += e.x; g.set(k, a);
    }
    return [...g.values()].map(a => ({ c: a.c, campo: a.campo, m: a.m, n: a.n, ns: Math.round(a.ns / a.n), cmp: a.cmp / a.n, x: a.x / a.n }))
      .sort((a, b) => a.c.localeCompare(b.c) || orden.indexOf(a.campo) - orden.indexOf(b.campo) || a.m.localeCompare(b.m));
  };

  const tablaTxt = (cab, filas) => {
    const w = cab.map((c, i) => Math.max(c.length, ...filas.map(f => String(f[i]).length)));
    const fila = f => f.map((v, i) => String(v).padEnd(w[i])).join(' | ');
    return [fila(cab), w.map(n => '-'.repeat(n)).join('-+-'), ...filas.map(fila)].join('\n');
  };
  P.tablaTxt = tablaTxt;

  // ctx: { titulo, usuario, sesion, conjunto, cabLocal, cabGeneral, resLocal, resGeneral, cabDetalle, detalleLocal, nGeneral, sesionesGeneral, usuariosGeneral, nota }
  P.benchTxt = ctx => {
    const L = [];
    L.push(`PROYECTO 21 · BENCHMARK DE ${ctx.titulo.toUpperCase()}`);
    L.push(`Generado: ${new Date().toLocaleString('es-MX')}`);
    L.push(`Usuario (nombre declarado, sin autenticación): ${ctx.usuario} · Sesión: ${ctx.sesion}`);
    L.push(`Conjunto activo: ${ctx.conjunto}`);
    L.push('', `=== BENCHMARK LOCAL · esta sesión, conjunto activo (${ctx.detalleLocal.length} ejecuciones) ===`);
    L.push(ctx.resLocal.length ? tablaTxt(ctx.cabLocal, ctx.resLocal) : 'Sin ejecuciones en esta sesión para el conjunto activo.');
    if (ctx.detalleLocal.length) L.push('', 'Detalle de las ejecuciones locales:', tablaTxt(ctx.cabDetalle, ctx.detalleLocal));
    L.push('', `=== BENCHMARK GENERAL · todas las sesiones y usuarios registrados en este navegador (${ctx.nGeneral} ejecuciones, ${ctx.sesionesGeneral} sesiones, ${ctx.usuariosGeneral} usuarios) ===`);
    L.push(ctx.resGeneral.length ? tablaTxt(ctx.cabGeneral, ctx.resGeneral) : 'Aún no hay ejecuciones registradas.');
    L.push('', ctx.nota);
    return '\uFEFF' + L.join('\n') + '\n';
  };
  P.descargarTxt = (nombre, texto) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    a.download = nombre; a.click(); URL.revokeObjectURL(a.href);
  };
})(window.P21);

