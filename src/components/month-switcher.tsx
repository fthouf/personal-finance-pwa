"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { addMonths, formatMonthLabel } from "@/lib/format";

export function MonthSwitcher() {
  const { activeMonth, setActiveMonth } = useFinance();

  return (
    <div
      className="inline-flex items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)]"
      role="group"
      aria-label="Select billing month"
    >
      <button
        type="button"
        onClick={() => setActiveMonth(addMonths(activeMonth, -1))}
        className="flex h-9 w-9 items-center justify-center text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] rounded-l-[5px]"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
      </button>
      <span className="min-w-[132px] px-3 text-center text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink)] num-sans select-none">
        {formatMonthLabel(activeMonth)}
      </span>
      <button
        type="button"
        onClick={() => setActiveMonth(addMonths(activeMonth, 1))}
        className="flex h-9 w-9 items-center justify-center text-[var(--ink-secondary)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] rounded-r-[5px]"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
      </button>
    </div>
  );
}
