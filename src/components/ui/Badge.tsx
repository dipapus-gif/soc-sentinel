import { severityStyles, statusStyles } from "@/lib/format";
import clsx from "clsx";

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide",
        severityStyles[severity] ?? severityStyles.info
      )}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize tracking-wide",
        statusStyles[status] ?? statusStyles.disconnected
      )}
    >
      {status}
    </span>
  );
}
