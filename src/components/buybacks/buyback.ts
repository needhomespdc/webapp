import type { BuybackDetail } from '@/api/buybacks.api';

export type StatusKey = 'pending' | 'approved' | 'rejected' | 'cancelled';

const ALIASES: Record<string, StatusKey> = {
  pending: 'pending',
  under_review: 'pending',
  in_review: 'pending',
  approved: 'approved',
  accepted: 'approved',
  completed: 'approved',
  paid: 'approved',
  rejected: 'rejected',
  declined: 'rejected',
  cancelled: 'cancelled',
  canceled: 'cancelled',
};

export function buybackStatusKey(raw: string | undefined): StatusKey | undefined {
  return ALIASES[(raw ?? '').toLowerCase().replace(/[\s-]+/g, '_')];
}

/**
 * Fee and payout from the API's figures only. The admin sets the fee (PM, Dec 2026, replacing the old 1.5%),
 * so until the API sends it, fee and feeRate stay undefined and net is the price
 */
export function buybackAmounts(b: BuybackDetail) {
  const price = b.buybackAmount ?? b.proposedPrice ?? 0;
  const feeRate = b.processingFeeRate ?? undefined;
  const fee = b.processingFee ?? (feeRate != null ? price * feeRate : undefined);
  return { price, fee, feeRate, net: b.netPayout ?? Math.max(0, price - (fee ?? 0)) };
}

/** "Processing fee (2.0%)" when the rate is known, else just "Processing fee" */
export const buybackFeeLabel = (feeRate?: number) =>
  feeRate != null ? `Processing fee (${(feeRate * 100).toFixed(1)}%)` : 'Processing fee';
