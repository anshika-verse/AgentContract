import type { ReactNode } from "react";

type BadgeVariant = "neutral" | "ok" | "warn" | "err" | "info";

interface StatusBadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
}

export function StatusBadge({
  variant = "neutral",
  icon,
  children,
}: StatusBadgeProps) {
  const cls =
    variant === "neutral" ? "badge" : `badge badge-${variant}`;
  return (
    <span className={cls}>
      {icon}
      <span>{children}</span>
    </span>
  );
}
