/* Historial por conjunto de datos, conteo de uso (método Alfa) y exportación a CSV.
   Cada conjunto (original / ampliado) tiene su propio historial: nada se comparte entre ellos. */
(function (P) {
  // Almacenamiento local del navegador (si no está disponible, se usa memoria durante la sesión).
  const mem = {};
  P.alm = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return k in mem ? mem[k] : d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  };
  P.nuevoHistorial = () => ({ orden: [], busq: [] });
  P.registrar = (H, tipo, e) => { e.n = H[tipo].length + 1; e.f = new Date().toISOString(); H[tipo].push(e); };
  // [algoritmo, veces usado, % de uso] a partir de un objeto de conteos {algoritmo: n}
  P.usoAlgoritmos = conteos => {
    const tot = P.ALGOS.reduce((s, a) => s + (conteos[a] || 0), 0);
    return P.ALGOS.map(a => { const u = conteos[a] || 0; return [a, u, tot ? u / tot * 100 : 0]; });
  };
  // Método Alfa: algoritmo(s) más usado(s). Mide frecuencia de uso, no velocidad.
  P.alfaDe = conteos => {
    const e = P.usoAlgoritmos(conteos), mx = Math.max(...e.map(x => x[1]));
    return mx ? { n: mx, nombres: e.filter(x => x[1] === mx).map(x => x[0]) } : null;
  };
  const esc = v => '"' + String(v).replace(/"/g, '""') + '"';
  function descargar(nombre, cab, filas) {
    const csv = '\uFEFF' + [cab, ...filas].map(f => f.map(esc).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nombre; a.click(); URL.revokeObjectURL(a.href);
  }
  P.exportarOrden = (H, conj) => descargar(`historial_ordenamiento_${conj}.csv`,
    ['ejecucion', 'conjunto', 'registros', 'clave', 'campo', 'algoritmo', 'tiempo_ns', 'comparaciones', 'movimientos'],
    H.orden.map(e => [e.n, conj, e.total, e.clave, e.campo, e.algoritmo, e.ns, e.cmp, e.mov]));
  P.exportarBusq = (H, conj) => descargar(`historial_busqueda_${conj}.csv`,
    ['ejecucion', 'conjunto', 'registros', 'campo', 'metodo', 'valor', 'tiempo_ns', 'comparaciones', 'coincidencias'],
    H.busq.map(e => [e.n, conj, e.total, e.campo, e.metodo, e.valor, e.ns, e.cmp, e.hallados]));
})(window.P21);

