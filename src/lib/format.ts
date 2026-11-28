export function formatIDR(amount: number, compact = false): string {
  const isNeg = amount < 0;
  const abs = Math.abs(amount);

  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${isNeg ? "−" : ""}Rp ${(abs / 1_000_000_000).toFixed(2).replace(/\.00$/, "")}M`;
    }
    if (abs >= 1_000_000) {
      return `${isNeg ? "−" : ""}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
    }
    if (abs >= 1_000) {
      return `${isNeg ? "−" : ""}Rp ${Math.round(abs / 1_000)}rb`;
    }
  }

  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(Math.round(abs));

  return `${isNeg ? "−" : ""}Rp ${formatted}`;
}

export function formatSignedIDR(amount: number): string {
  if (amount === 0) return "Rp 0";
  const prefix = amount > 0 ? "+" : "−";
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(Math.round(Math.abs(amount)));
  return `${prefix}Rp ${formatted}`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function addMonths(yearMonth: string, offset: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const date = new Date(y, m - 1 + offset, 1);
  const nextY = date.getFullYear();
  const nextM = String(date.getMonth() + 1).padStart(2, "0");
  return `${nextY}-${nextM}`;
}

export function formatMonthLabel(yearMonth: string, short = false): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString("en-US", {
    month: short ? "short" : "long",
    year: short ? "2-digit" : "numeric",
  });
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatDateGroupHeader(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getMonthFromDate(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function compareMonths(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function monthsBetween(startDateIso: string, endDateIso: string): number {
  const [sy, sm] = startDateIso.split("-").map(Number);
  const [ey, em] = endDateIso.split("-").map(Number);
  return Math.max(1, (ey - sy) * 12 + (em - sm));
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getLastDayOfMonth(yearMonth: string): number {
  const [y, m] = yearMonth.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function getScheduledDateForMonth(
  yearMonth: string,
  dayOfMonth: number,
  useLastDay: boolean
): string {
  const lastDay = getLastDayOfMonth(yearMonth);
  const day = useLastDay ? lastDay : Math.min(Math.max(1, dayOfMonth), lastDay);
  return `${yearMonth}-${String(day).padStart(2, "0")}`;
}
