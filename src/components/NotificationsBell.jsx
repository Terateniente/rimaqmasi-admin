import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Check, ChevronRight, MessageSquarePlus, UserPlus, X } from 'lucide-react';
import { getContribuciones } from '../services/diccionarioService';
import { getUsuarios } from '../services/userService';
import { useAuth } from '../hooks/useAuth';
import { isSuperAdmin } from '../utils/roles';
import {
  buildAdminNotifications,
  filterAdminNotifications,
  groupByDay,
  relativeTime,
} from '../utils/adminNotifications';
import './NotificationsBell.css';

const READ_KEY = 'rq_admin_notificaciones_leidas';
const REFRESH_MS = 60_000;
const MAX_STORED = 400;

const KIND_VISUAL = {
  aporte: { Icon: MessageSquarePlus, tone: 'info', action: 'Revisar aporte' },
  usuario: { Icon: UserPlus, tone: 'success', action: 'Ver usuarios' },
};

const toList = (res) => (Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []);

const loadReadIds = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
  } catch {
    return new Set();
  }
};

const saveReadIds = (set) => {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...set].slice(-MAX_STORED)));
  } catch {
    /* almacenamiento no disponible */
  }
};

export const NotificationsBell = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isSuper = isSuperAdmin(user);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('todas');
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(loadReadIds);
  const [status, setStatus] = useState('loading');
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  const refresh = useCallback(async () => {
    const [contrib, users] = await Promise.allSettled([
      getContribuciones({ estado: 'pendiente' }),
      isSuper ? getUsuarios() : Promise.resolve([]),
    ]);
    if (contrib.status === 'rejected' && users.status === 'rejected') {
      setStatus((s) => (s === 'ready' ? s : 'error'));
      return;
    }
    setItems(buildAdminNotifications({
      contributions: contrib.status === 'fulfilled' ? toList(contrib.value) : [],
      users: users.status === 'fulfilled' ? toList(users.value) : [],
    }));
    setStatus('ready');
  }, [isSuper]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return undefined;
    refresh();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open, refresh]);

  const markRead = (ids) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      saveReadIds(next);
      return next;
    });
  };

  const unread = useMemo(() => items.filter((n) => !readIds.has(n.id)).length, [items, readIds]);
  const visible = filterAdminNotifications(items, readIds, filter);
  const pendingCount = items.filter((n) => n.kind === 'aporte').length;

  const select = (n) => {
    markRead([n.id]);
    setOpen(false);
    navigate(n.to);
  };

  const chips = [
    { key: 'todas', label: 'Todas', count: items.length },
    { key: 'no-leidas', label: 'No leídas', count: unread },
    { key: 'aportes', label: 'Aportes', count: pendingCount },
    ...(isSuper ? [{ key: 'usuarios', label: 'Estudiantes' }] : []),
  ];

  return (
    <div className="rq-notif" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`rq-notif__bell${open ? ' is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={20} />
        {unread > 0 && <span className="rq-notif__badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="rq-notif__panel" role="dialog" aria-label="Notificaciones">
          <div className="rq-notif__head">
            <div>
              <h2>Notificaciones</h2>
              <p>{unread > 0 ? `${unread} sin leer` : 'Todo al día'}</p>
            </div>
            <div className="rq-notif__head-actions">
              {unread > 0 && (
                <button type="button" className="rq-notif__mark" onClick={() => markRead(items.map((n) => n.id))}>
                  <Check size={15} /> Marcar todo como leído
                </button>
              )}
              <button type="button" className="rq-notif__close" onClick={() => setOpen(false)} aria-label="Cerrar notificaciones">
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="rq-notif__chips" role="radiogroup" aria-label="Filtrar notificaciones">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={filter === c.key}
                className={`rq-notif__chip${filter === c.key ? ' is-active' : ''}`}
                onClick={() => setFilter(c.key)}
              >
                {c.label}
                {c.count !== undefined && <span>{c.count}</span>}
              </button>
            ))}
          </div>

          <div className="rq-notif__list">
            {status === 'loading' && items.length === 0 ? (
              <div className="rq-notif__empty"><p>Cargando notificaciones…</p></div>
            ) : status === 'error' ? (
              <div className="rq-notif__empty">
                <BellOff size={24} />
                <strong>No se pudieron cargar</strong>
                <p>Revisa tu conexión e inténtalo de nuevo.</p>
                <button type="button" className="rq-notif__mark" onClick={refresh}>Reintentar</button>
              </div>
            ) : visible.length === 0 ? (
              <div className="rq-notif__empty">
                <BellOff size={24} />
                <strong>{filter === 'no-leidas' ? 'Estás al día' : 'Sin notificaciones'}</strong>
                <p>
                  {filter === 'no-leidas'
                    ? 'Ya revisaste todos los avisos.'
                    : 'Aquí verás los aportes de estudiantes por revisar' + (isSuper ? ' y los nuevos registros.' : '.')}
                </p>
              </div>
            ) : (
              groupByDay(visible).map((section) => (
                <section key={section.key}>
                  <h3 className="rq-notif__section">{section.label}</h3>
                  {section.items.map((n) => {
                    const { Icon, tone, action } = KIND_VISUAL[n.kind];
                    const isUnread = !readIds.has(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        className={`rq-notif__item${isUnread ? ' is-unread' : ''}`}
                        onClick={() => select(n)}
                      >
                        <span className={`rq-notif__icon rq-notif__icon--${tone}`} aria-hidden="true"><Icon size={18} /></span>
                        <span className="rq-notif__body">
                          <span className="rq-notif__row">
                            <strong>{n.title}</strong>
                            <time dateTime={n.date}>{relativeTime(n.date)}</time>
                            {isUnread && <span className="rq-notif__dot" aria-label="No leída" />}
                          </span>
                          <span className="rq-notif__msg">{n.message}</span>
                          <span className={`rq-notif__action rq-notif__action--${tone}`}>
                            {action} <ChevronRight size={14} aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </section>
              ))
            )}
          </div>

          {pendingCount > 0 && (
            <button type="button" className="rq-notif__footer" onClick={() => { setOpen(false); navigate('/diccionario/aportes'); }}>
              Ver los {pendingCount} aportes pendientes
            </button>
          )}
        </div>
      )}
    </div>
  );
};
