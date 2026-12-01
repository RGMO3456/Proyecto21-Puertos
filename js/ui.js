/* Utilidades de interfaz (todo el texto se inserta con textContent). */
(function (P) {
  P.$ = id => document.getElementById(id);
  P.fmt = n => Number(n).toLocaleString('es-MX');
  P.msg = (id, t, cls) => { const e = P.$(id); e.textContent = t; e.className = 'msg ' + (cls || ''); };
  P.el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = v => String(v).replace(/[&<>"']/g, c => ESC[c]);
  // Construye la tabla como texto escapado (más rápido que crear celda por celda).
  P.tabla = function (cont, cab, filas) {
    if (!filas.length) { cont.replaceChildren(); return; }
    const h = '<thead><tr>' + cab.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr></thead>';
    const b = '<tbody>' + filas.map(f => '<tr>' + f.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody>';
    cont.innerHTML = '<table>' + h + b + '</table>';
  };
  // Resalta una columna (índice base 0) de la tabla contenida en cont.
  P.resaltarCol = (cont, i) => cont.querySelectorAll('tr').forEach(tr => { const c = tr.children[i]; if (c) c.classList.add('col-resaltada'); });
  P.tablaRegistros = (cont, regs, desde) =>
    P.tabla(cont, ['Reg#', ...P.CAMPOS.map(c => c.n)], regs.map((r, i) => [desde + i, ...P.CAMPOS.map(c => r[c.n])]));
})(window.P21);

