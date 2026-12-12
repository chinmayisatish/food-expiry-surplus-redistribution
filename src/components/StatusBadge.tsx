import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Truck,
  XCircle,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = (status || '').toUpperCase();

  if (
    ['SAFE', 'AVAILABLE', 'APPROVED', 'ACCEPTED', 'COMPLETED', 'DELIVERED', 'ACTIVE'].includes(
      normalized
    )
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#168653] bg-[#DDF3E5]/70 px-2 py-0.5 rounded whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{normalized.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (
    ['EXPIRING_SOON', 'PENDING', 'PARTIALLY_ALLOCATED', 'CRITICAL_24H'].includes(normalized)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{normalized.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (['SCHEDULED', 'COLLECTED', 'IN_TRANSIT', 'ALLOCATED'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800 bg-sky-100/80 px-2 py-0.5 rounded whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" />
        <span>{normalized.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (['EXPIRED', 'REJECTED', 'CANCELLED', 'INACTIVE'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-800 bg-red-100/80 px-2 py-0.5 rounded whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{normalized.replace(/_/g, ' ')}</span>
      </span>
    );
  }

  if (normalized === 'EXPIRY_ALERT') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 bg-amber-100 px-2 py-0.5 rounded whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>EXPIRY ALERT</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#25352D] bg-neutral-100 px-2 py-0.5 rounded whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{normalized.replace(/_/g, ' ')}</span>
    </span>
  );
}
