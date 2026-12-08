export default function LoadingState({ message = 'Memuat data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-500">
      <div className="w-8 h-8 rounded-full border-3 border-desa-200 border-t-desa-700 animate-spin" style={{ borderWidth: '3px' }} />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

