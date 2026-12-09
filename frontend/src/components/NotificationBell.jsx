import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../services/api';
import { formatDate } from '../utils/formatters';

function getNotificationTarget(item) {
  let target = typeof item.tautan === 'string' && item.tautan.startsWith('/') && !item.tautan.startsWith('//')
    ? item.tautan
    : '/';
  const entityId = Number(item.id_entitas);
  if (item.tipe === 'surat_revision' && entityId > 0) {
    target = `/user/e-surat?applicationId=${encodeURIComponent(entityId)}&action=edit`;
  } else if (item.tipe === 'surat_completed' && entityId > 0) {
    target = `/user/e-surat?applicationId=${encodeURIComponent(entityId)}`;
  } else if (item.tipe === 'emergency_completed' && entityId > 0) {
    target = `/user/emergency?reportId=${encodeURIComponent(entityId)}`;
  } else if (item.tipe === 'complaint_completed' && entityId > 0) {
    target = `/user/e-complain?complaintId=${encodeURIComponent(entityId)}`;
  } else if (item.tipe === 'new_surat' || item.tipe === 'updated_surat') {
    if (entityId > 0) target = `/admin/surat?applicationId=${encodeURIComponent(entityId)}`;
  } else if (item.tipe === 'new_emergency') {
    if (entityId > 0) target = `/admin/emergency?reportId=${encodeURIComponent(entityId)}`;
  } else if (item.tipe === 'new_complaint') {
    if (entityId > 0) target = `/admin/pengaduan?complaintId=${encodeURIComponent(entityId)}`;
  }
  return target;
}

function getNotificationTitle(item) {
  if (item.tipe === 'new_emergency' && !item.judul?.toUpperCase().startsWith('DARURAT')) {
    return `DARURAT: ${item.judul || 'Laporan Emergensi baru'}`;
  }
  return item.judul;
}

export default function NotificationBell({ variant = 'dark' }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [browserPermission, setBrowserPermission] = useState(
    () => ('Notification' in window ? window.Notification.permission : 'unsupported')
  );
  const [browserPermissionError, setBrowserPermissionError] = useState('');
  const knownIdsRef = useRef(null);

  const showBrowserNotification = useCallback((item) => {
    if (!('Notification' in window) || window.Notification.permission !== 'granted') return;
    try {
      const notice = new window.Notification(getNotificationTitle(item), {
        body: item.pesan || 'Ada pembaruan layanan. Buka DesaDigital untuk melihat detail.',
        tag: `desadigital-${item.id}`,
        requireInteraction: item.tipe === 'new_emergency',
      });
      notice.onclick = () => {
        window.focus();
        if (!item.dibaca_pada) {
          api.patch(`/notifications/${item.id}/read`).then(() => {
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, dibaca_pada: new Date().toISOString() } : entry));
            setUnreadCount((count) => Math.max(0, count - 1));
          }).catch(() => {});
        }
        navigate(getNotificationTarget(item));
        notice.close();
      };
    } catch {
      // Browser may block native notifications in an insecure or restricted context.
    }
  }, [navigate]);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/notifications?limit=12');
      const nextItems = res.data?.data || [];
      if (knownIdsRef.current === null) {
        knownIdsRef.current = new Set(nextItems.map((item) => String(item.id)));
      } else {
        const knownIds = knownIdsRef.current;
        nextItems
          .filter((item) => !item.dibaca_pada && !knownIds.has(String(item.id)))
          .forEach(showBrowserNotification);
        nextItems.forEach((item) => knownIds.add(String(item.id)));
      }
      setItems(nextItems);
      setUnreadCount(res.data?.meta?.unread_count || 0);
    } catch {
      // Notifikasi akan dimuat ulang pada interval berikutnya.
    }
  }, [showBrowserNotification]);

  useEffect(() => {
    refresh();
    const intervalId = window.setInterval(refresh, 5000);
    return () => window.clearInterval(intervalId);
  }, [refresh]);

  const openNotification = async (item) => {
    if (!item.dibaca_pada) {
      try {
        await api.patch(`/notifications/${item.id}/read`);
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, dibaca_pada: new Date().toISOString() } : entry));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Navigasi tetap dibuka; status baca akan disinkronkan saat refresh.
      }
    }
    setOpen(false);
    navigate(getNotificationTarget(item));
  };

  const enableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      setBrowserPermission('unsupported');
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      setBrowserPermission(permission);
      setBrowserPermissionError('');
      if (permission === 'granted') {
        new window.Notification('Notifikasi DesaDigital aktif', {
          body: 'Tes berhasil. Notifikasi baru akan muncul di Chrome saat situs terbuka.',
        });
      }
      await refresh();
    } catch {
      setBrowserPermissionError('Chrome tidak dapat menampilkan notifikasi. Pastikan situs dibuka melalui localhost atau HTTPS.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, dibaca_pada: item.dibaca_pada || readAt })));
      setUnreadCount(0);
    } catch {
      refresh();
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifikasi${unreadCount ? `, ${unreadCount} belum dibaca` : ''}`}
        aria-expanded={open}
        className={`relative inline-flex items-center justify-center w-10 h-10 rounded-xl text-current ${variant === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-white/10 hover:bg-white/20'}`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <section className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-xl overflow-hidden" aria-label="Daftar notifikasi">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-sm">Notifikasi</h2>
              <p className="text-xs text-slate-500">{unreadCount} belum dibaca</p>
            </div>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-semibold text-desa-700 hover:underline">
                <CheckCheck className="w-4 h-4" /> Tandai dibaca
              </button>
            )}
          </div>
          {browserPermission !== 'granted' && <div className="px-4 py-3 border-b border-slate-100">
            {browserPermission === 'denied' ? (
              <p className="text-xs text-amber-700">Izin diblokir. Di Chrome, buka ikon pengaturan di kiri alamat situs → Setelan situs → Notifikasi → Izinkan, lalu muat ulang halaman.</p>
            ) : browserPermission === 'unsupported' ? (
              <p className="text-xs text-slate-500">Browser ini tidak mendukung notifikasi sistem.</p>
            ) : (
              <button type="button" onClick={enableBrowserNotifications} className="text-xs font-semibold text-desa-700 hover:underline">
                Aktifkan notifikasi Chrome
              </button>
            )}
            {browserPermissionError && <p role="alert" className="text-xs text-rose-700 mt-2">{browserPermissionError}</p>}
          </div>}
          <div className="max-h-[70vh] overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-sm text-center text-slate-500">Belum ada notifikasi.</p>
            ) : items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openNotification(item)}
                className={`w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50 ${item.tipe === 'new_emergency' && !item.dibaca_pada ? 'bg-rose-50' : item.dibaca_pada ? 'bg-white' : 'bg-desa-50/70'}`}
              >
                <span className="flex items-start gap-2">
                  {!item.dibaca_pada && <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${item.tipe === 'new_emergency' ? 'bg-rose-600' : 'bg-desa-600'}`} />}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{getNotificationTitle(item)}</span>
                    <span className="block text-xs text-slate-600 mt-0.5 break-words">{item.pesan}</span>
                    <time className="block text-[11px] text-slate-400 mt-1">{formatDate(item.dibuat_pada, true)}</time>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
