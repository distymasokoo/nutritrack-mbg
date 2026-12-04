import { useFetch } from '../../lib/useFetch';
import { ErrorBox, Spinner, StatusBadge } from '../../components/ui';
import { fmtDateTime } from '../../lib/format';
import type { HistoryItem } from '../../lib/types';

/** Timeline status pengiriman dari tr_delivery_status_history. */
export function DeliveryTimeline({ deliveryId, refreshKey = 0 }: { deliveryId: string; refreshKey?: number }) {
  const { data, error, loading } = useFetch<HistoryItem[]>(`/deliveries/${deliveryId}/history`, { r: refreshKey });
  if (loading && !data) return <Spinner label="Memuat riwayat…" />;
  if (error) return <ErrorBox message={error} />;
  if (!data?.length) return <p className="text-sm text-slate-500">Belum ada riwayat status.</p>;
  return (
    <ol className="relative ml-2 border-l-2 border-sky">
      {data.map((h, i) => (
        <li key={h.history_id} className="mb-5 ml-5 last:mb-0">
          <span
            className={`absolute -left-[9px] mt-1 h-4 w-4 rounded-full border-2 border-white ${
              i === data.length - 1 ? (h.status === 'Cancelled' ? 'bg-alert' : 'bg-royal') : 'bg-card'
            }`}
            aria-hidden
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={h.status} />
            <span className="text-xs text-slate-500">{fmtDateTime(h.changed_at)}</span>
          </div>
          <div className="mt-1 text-sm">
            oleh <span className="font-semibold text-navy">{h.changed_by_name}</span> <span className="text-slate-400">({h.user_role})</span>
          </div>
          {h.note && <div className="mt-0.5 text-sm text-slate-600">“{h.note}”</div>}
        </li>
      ))}
    </ol>
  );
}
