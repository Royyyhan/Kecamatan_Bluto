export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(val) {
  const num = Number(val || 0);
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateStr, withTime = false) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return String(dateStr);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export function getStatusBadgeClass(status) {
  const map = {
    Diajukan: 'bg-blue-50 text-blue-700 ring-blue-200',
    'Sedang Ditinjau': 'bg-amber-50 text-amber-700 ring-amber-200',
    'Perlu Perbaikan': 'bg-orange-50 text-orange-700 ring-orange-200',
    Disetujui: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    Selesai: 'bg-desa-100 text-desa-800 ring-desa-300',
    Ditolak: 'bg-rose-50 text-rose-700 ring-rose-200',
    Baru: 'bg-rose-50 text-rose-700 ring-rose-200',
    Diproses: 'bg-amber-50 text-amber-700 ring-amber-200',
    'Sedang Diproses': 'bg-amber-50 text-amber-700 ring-amber-200',
    pending: 'bg-amber-50 text-amber-700 ring-amber-200',
    published: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    draft: 'bg-slate-100 text-slate-700 ring-slate-200',
    rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
    archived: 'bg-slate-100 text-slate-600 ring-slate-200',
    active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    inactive: 'bg-rose-50 text-rose-700 ring-rose-200',
  };
  return map[status] || 'bg-slate-100 text-slate-700 ring-slate-200';
}

export function getWhatsAppLink(phone, text = '') {
  if (!phone) return '#';
  let clean = String(phone).replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = `62${clean.slice(1)}`;
  const encoded = encodeURIComponent(text);
  return `https://wa.me/${clean}${text ? `?text=${encoded}` : ''}`;
}

