/**
 * Notificaciones del panel admin construidas con datos reales de la API (puro, sin React):
 * aportes de estudiantes pendientes de revisión y, para super admin, estudiantes nuevos.
 */

const NEW_USER_DAYS = 7;
const DAY_MS = 86400000;

const validDate = (value) => (value && !Number.isNaN(new Date(value).getTime()) ? value : null);
const fullName = (u) => `${u?.nombres || ''} ${u?.apellidos || ''}`.trim();

export function buildAdminNotifications({ contributions = [], users = [], now = new Date() } = {}) {
  const list = [];

  for (const c of contributions) {
    if (c.estado !== 'pendiente') continue;
    const date = validDate(c.creado_en);
    if (!date) continue;
    const word = c.termino || c.palabra?.termino || 'una palabra';
    const who = fullName(c.usuario) || 'Un estudiante';
    list.push({
      id: `aporte-${c.contribucion_id}`,
      kind: 'aporte',
      title: 'Aporte por revisar',
      message: c.tipo === 'definicion'
        ? `${who} propuso un significado para «${word}».`
        : `${who} envió la palabra «${word}».`,
      date,
      to: '/diccionario/aportes',
    });
  }

  for (const u of users) {
    const rol = String(u.rol || '').toLowerCase();
    if (rol && rol !== 'estudiante') continue;
    const date = validDate(u.creado_en);
    if (!date || now.getTime() - new Date(date).getTime() > NEW_USER_DAYS * DAY_MS) continue;
    list.push({
      id: `usuario-${u.usuario_id ?? u.id}`,
      kind: 'usuario',
      title: 'Nuevo estudiante',
      message: `${fullName(u) || u.correo || 'Un estudiante'} se registró en la app.`,
      date,
      to: '/usuarios',
    });
  }

  return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function filterAdminNotifications(items, readIds, filter) {
  if (filter === 'no-leidas') return items.filter((n) => !readIds.has(n.id));
  if (filter === 'aportes') return items.filter((n) => n.kind === 'aporte');
  if (filter === 'usuarios') return items.filter((n) => n.kind === 'usuario');
  return items;
}

/** Agrupa por día (Hoy, Ayer, Anteriores) manteniendo el orden recibido. */
export function groupByDay(items, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sections = [
    { key: 'hoy', label: 'Hoy', items: [] },
    { key: 'ayer', label: 'Ayer', items: [] },
    { key: 'antes', label: 'Anteriores', items: [] },
  ];
  for (const n of items) {
    const t = new Date(n.date).getTime();
    sections[t >= today ? 0 : t >= today - DAY_MS ? 1 : 2].items.push(n);
  }
  return sections.filter((s) => s.items.length > 0);
}

/** Fecha relativa corta en español ("hace 5 min", "ayer", "12 nov"). */
export function relativeTime(iso, now = new Date()) {
  const d = new Date(iso);
  const min = Math.floor(Math.max(0, now.getTime() - d.getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= startToday) return `hace ${Math.floor(min / 60)} h`;
  if (d.getTime() >= startToday - DAY_MS) return 'ayer';
  return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(d);
}
