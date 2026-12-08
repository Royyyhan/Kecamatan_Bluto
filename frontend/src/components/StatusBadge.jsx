import { getStatusBadgeClass } from '../utils/formatters';

export default function StatusBadge({ status, label }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${getStatusBadgeClass(status)}`}
    >
      {label || status}
    </span>
  );
}

