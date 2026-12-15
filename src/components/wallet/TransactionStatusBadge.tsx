import { cn } from '@/lib/utils';

// Transaction status pill, matching the mobile app. Shows the API's statusLabel as-is;
// only the colour comes from the status (green success, red failed, amber pending).
function statusClass(status: string) {
  const s = (status ?? '').toLowerCase();
  if (s === 'successful' || s === 'success' || s === 'completed') return 'bg-green-600/15 text-green-400';
  if (s === 'failed') return 'bg-red-600/15 text-red-400';
  if (s === 'pending' || s === 'processing') return 'bg-amber-500/15 text-amber-400';
  return 'bg-foreground/10 text-foreground/60';
}

export function TransactionStatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn('shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full', statusClass(status), className)}>
      {label || status}
    </span>
  );
}
