import { useState } from 'react';
import DemografiPublicPage from '../public/DemografiPublicPage';
import KeuanganPublicPage from '../public/KeuanganPublicPage';

export default function UserStatistikPage() {
  const [tab, setTab] = useState('demografi');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Demografi &amp; Keuangan Desa</h1>
          <p className="text-sm text-slate-600 mt-1">
            Data agregat kependudukan dan transparansi APBDesa untuk warga DesaDigital.
          </p>
        </div>

        <div className="flex rounded-xl bg-white p-1 border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => setTab('demografi')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              tab === 'demografi' ? 'bg-desa-700 text-white' : 'text-slate-600'
            }`}
          >
            Statistik Demografi
          </button>
          <button
            type="button"
            onClick={() => setTab('keuangan')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              tab === 'keuangan' ? 'bg-desa-700 text-white' : 'text-slate-600'
            }`}
          >
            Transparansi APBDes
          </button>
        </div>
      </div>

      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6">
        {tab === 'demografi' ? <DemografiPublicPage /> : <KeuanganPublicPage />}
      </div>
    </div>
  );
}

