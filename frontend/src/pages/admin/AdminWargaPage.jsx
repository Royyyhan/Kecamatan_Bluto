import { useEffect, useState } from 'react';
import { Search, ShieldCheck, UserCheck, UserX, Edit3 } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminWargaPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({ nama: '', no_hp: '', alamat: '', status: 'active' });
  const [saving, setSaving] = useState(false);

  const loadUsers = (p = page, q = search, st = statusFilter) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10', role: 'user' });
    if (q.trim()) params.set('search', q.trim());
    if (st) params.set('status', st);

    api
      .get(`/admin/users?${params.toString()}`)
      .then((res) => {
        setUsers(res.data?.data || []);
        setMeta(res.data?.meta || { page: 1, totalPages: 1, total: 0 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers(page, search, statusFilter);
  }, [page, statusFilter]);

  const handleToggleStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/users/${u.id}/status`, { status: nextStatus });
      showToast(`Akun ${u.nama} diubah menjadi ${nextStatus}.`);
      loadUsers(page, search, statusFilter);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal mengubah status akun.', 'error');
    }
  };

  const openEdit = (u) => {
    setEditUser(u);
    setEditForm({ nama: u.nama, no_hp: u.no_hp, alamat: u.alamat, status: u.status });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/admin/users/${editUser.id}`, editForm);
      showToast('Data warga berhasil diperbarui.');
      setEditUser(null);
      loadUsers(page, search, statusFilter);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui data warga.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Warga</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola akun warga desa terdaftar, verifikasi data kontak, dan status aktivasi akun.
        </p>
      </div>

      {/* Filter & Pencarian */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadUsers(1, search, statusFilter);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIK, atau no. HP..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <select
          aria-label="Filter status akun"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium"
        >
          <option value="">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel daftar warga" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">NIK</th>
                    <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                    <th className="px-4 py-3 font-semibold">No. HP / WA</th>
                    <th className="px-4 py-3 font-semibold">Alamat</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Terdaftar</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Belum ada data warga yang cocok.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">{u.nik}</td>
                        <th className="px-4 py-3 font-semibold text-slate-900">{u.nama}</th>
                        <td className="px-4 py-3 text-slate-600">{u.no_hp}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{u.alamat}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.status} label={u.status === 'active' ? 'Aktif' : 'Nonaktif'} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.dibuat_pada)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              u.status === 'active'
                                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {u.status === 'active' ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                            {u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal isOpen={Boolean(editUser)} onClose={() => setEditUser(null)} title={`Edit Data Warga: ${editUser?.nama || ''}`}>
        {editUser && (
          <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs">
              <span>NIK: <strong className="font-mono">{editUser.nik}</strong></span>
              <span className="inline-flex items-center gap-1 font-semibold text-desa-700">
                <ShieldCheck className="w-4 h-4" /> Role: {editUser.role} (terkunci)
              </span>
            </div>
            <div>
              <label htmlFor="adm-w-nama" className="block font-semibold text-slate-800 mb-1">Nama Lengkap</label>
              <input
                id="adm-w-nama"
                type="text"
                required
                value={editForm.nama}
                onChange={(e) => setEditForm((p) => ({ ...p, nama: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
              />
            </div>
            <div>
              <label htmlFor="adm-w-hp" className="block font-semibold text-slate-800 mb-1">Nomor HP / WA</label>
              <input
                id="adm-w-hp"
                type="tel"
                required
                value={editForm.no_hp}
                onChange={(e) => setEditForm((p) => ({ ...p, no_hp: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
              />
            </div>
            <div>
              <label htmlFor="adm-w-alamat" className="block font-semibold text-slate-800 mb-1">Alamat</label>
              <textarea
                id="adm-w-alamat"
                rows={3}
                required
                value={editForm.alamat}
                onChange={(e) => setEditForm((p) => ({ ...p, alamat: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
              />
            </div>
            <div>
              <label htmlFor="adm-w-status" className="block font-semibold text-slate-800 mb-1">Status Akun</label>
              <select
                id="adm-w-status"
                value={editForm.status}
                onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 bg-white"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}

