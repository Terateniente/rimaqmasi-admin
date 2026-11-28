import { useEffect } from 'react';

/**
 * Copia el texto de cada <th> al atributo data-label de sus <td>.
 * En móvil el CSS apila las filas de .rq-table como tarjetas y usa
 * data-label como etiqueta de cada dato (ver components.css).
 */
const labelTable = (table) => {
  const headers = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  if (!headers.length) return;
  table.querySelectorAll('tbody tr').forEach((row) => {
    let col = 0;
    const narrow = [];
    [...row.children].forEach((cell) => {
      const label = headers[col] ?? '';
      if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
      // Celdas con texto largo o contenido rico ocupan toda la fila de la tarjeta
      const isWide = cell.textContent.trim().length > 18
        || Boolean(cell.querySelector('img, .word-translation, .rq-progress'));
      const isSpecial = !label || cell.hasAttribute('colspan') || cell.classList.contains('rq-col-actions')
        || Boolean(cell.querySelector('.rq-icon-btn'));
      if (!isWide && !isSpecial) narrow.push(cell);
      cell.dataset.wide = isWide ? '1' : '0';
      col += Number(cell.getAttribute('colspan')) || 1;
    });
    // Los datos cortos van de a dos; si sobra uno, ocupa toda la fila
    if (narrow.length % 2 === 1) narrow[narrow.length - 1].dataset.wide = '1';
  });
};

export const useStackedTableLabels = (rootRef) => {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let frame = 0;
    const run = () => {
      frame = 0;
      root.querySelectorAll('table.rq-table').forEach(labelTable);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(run); };
    run();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [rootRef]);
};
