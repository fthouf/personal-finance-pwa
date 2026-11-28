"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CalendarClock,
  LayoutDashboard,
  LogIn,
  LogOut,
  PieChart,
  Plus,
  RotateCcw,
  Settings,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { formatIDR } from "@/lib/format";
import { QuickAddDrawer } from "./quick-add-drawer";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/", label: "Overview", mobileLabel: "Home", icon: LayoutDashboard },
  {
    href: "/transactions",
    label: "Ledger",
    mobileLabel: "Ledger",
    icon: ArrowLeftRight,
  },
  {
    href: "/obligations",
    label: "Installments & Loans",
    mobileLabel: "Obligations",
    icon: CalendarClock,
  },
  {
    href: "/wealth",
    label: "Savings & Wealth",
    mobileLabel: "Wealth",
    icon: PieChart,
  },
  {
    href: "/settings",
    label: "Settings",
    mobileLabel: "Settings",
    icon: Settings,
  },
];

function BrandMark({ light = true }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width="26"
        height="26"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="12"
          fill={light ? "#1A4338" : "#102B24"}
        />
        <path
          d="M20 18V46M20 32L36 18M27 26L44 46"
          stroke="#F4F5F0"
          strokeWidth="5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle cx="44" cy="21" r="4" fill="#D9A441" />
      </svg>
      <div className="leading-none">
        <span
          className={`text-[15px] font-semibold tracking-[-0.02em] ${
            light ? "text-[var(--rail-ink)]" : "text-[var(--ink)]"
          }`}
        >
          Kasa
        </span>
        <span
          className={`block text-[11px] mt-0.5 ${
            light ? "text-[var(--rail-muted)]" : "text-[var(--ink-muted)]"
          }`}
        >
          Personal Treasury
        </span>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();
  const {
    metrics,
    setQuickAddOpen,
    setEditingTransaction,
    resetDemoData,
    toasts,
  } = useFinance();

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    }
  };

  // Standalone Auth view (no shell rail)
  if (pathname === "/login") {
    return (
      <>
        {children}
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const openQuickAdd = () => {
    setEditingTransaction(null);
    setQuickAddOpen(true);
  };

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] md:flex">
      {/* Desktop Left Navigation Rail — Committed Deep Botanical Pine */}
      <aside className="hidden md:flex md:w-[248px] md:shrink-0 md:flex-col md:fixed md:inset-y-0 md:left-0 bg-[var(--rail-bg)] text-[var(--rail-ink)] border-r border-[var(--rail-border)] z-30">
        <div className="px-5 pt-6 pb-5 flex items-center justify-between">
          <Link href="/" className="focus-visible:outline-white rounded-[4px]">
            <BrandMark light />
          </Link>
        </div>

        {/* 15-Second Quick Entry CTA */}
        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={openQuickAdd}
            className="w-full flex items-center justify-between rounded-[6px] bg-[#1D6B51] hover:bg-[#227D5F] active:bg-[#175842] text-[#F5F7F5] px-3.5 py-2.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer border border-white/10"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Quick Entry
            </span>
            <kbd className="rounded-[3px] bg-black/25 px-1.5 py-0.5 font-mono text-[11px] text-[#C6DCD3]">
              N
            </kbd>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 space-y-0.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-150 ${
                  active
                    ? "bg-white/[0.11] text-[#FFFFFF]"
                    : "text-[var(--rail-muted)] hover:bg-white/[0.05] hover:text-[#E5EEEA]"
                }`}
              >
                {active && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--bullion)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? "text-[#F4F5F0]"
                      : "text-[#7FA095] group-hover:text-[#C5D8D1]"
                  }`}
                  strokeWidth={1.8}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Live True Available Cash Rail Readout + Local Sandbox Footer */}
        <div className="p-4 border-t border-[var(--rail-border)] space-y-3">
          <div className="rounded-[6px] bg-white/[0.05] px-3.5 py-3 border border-white/[0.06]">
            <div className="text-[11px] text-[var(--rail-muted)]">
              True Available Cash
            </div>
            <div className="mt-1 text-[15px] font-semibold text-[#F4F5F0] num">
              {formatIDR(metrics.trueAvailableCash)}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#8FA89E]">
              <span>CC Due</span>
              <span className="num text-[#E4B76A]">
                {formatIDR(metrics.unpaidCcBillDueNow)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-[11.5px] text-[var(--rail-muted)]">
            {!supabaseReady ? (
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                title="Restore initial demo dataset"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset demo
              </button>
            ) : (
              <span className="text-[11px] text-[#7D9B90]">Synced to cloud</span>
            )}
            {supabaseReady ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 hover:text-white transition-colors"
                title="Preview login screen"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login view
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Sticky Top Utility Bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-[var(--rail-bg)] px-4 h-14 text-[var(--rail-ink)] border-b border-[var(--rail-border)]">
        <Link href="/">
          <BrandMark light />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/settings"
            aria-label="Settings"
            className={`flex h-10 w-10 items-center justify-center rounded-[6px] transition-colors ${
              pathname.startsWith("/settings")
                ? "bg-white/15 text-white"
                : "text-[var(--rail-muted)] hover:text-white"
            }`}
          >
            <Settings className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-[248px] pb-24 md:pb-12 min-w-0">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Sticky Bottom Navigation Bar with Centered + FAB */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] px-2 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 h-12 rounded-[6px] ${
                  active ? "text-[var(--emerald)] font-semibold" : "text-[var(--ink-muted)]"
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.1 : 1.75} />
                <span className="text-[10.5px] leading-none">{item.mobileLabel}</span>
              </Link>
            );
          })}

          {/* Centered + Quick-Add FAB */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openQuickAdd}
              aria-label="Add transaction"
              className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-[var(--rail-bg)] text-[#F4F5F0] shadow-[0_6px_16px_-4px_rgba(16,43,36,0.4)] active:scale-95 transition-transform cursor-pointer border border-white/10"
            >
              <Plus className="h-5 w-5" strokeWidth={2.4} />
            </button>
          </div>

          {NAV_ITEMS.slice(2, 4).map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 h-12 rounded-[6px] ${
                  active ? "text-[var(--emerald)] font-semibold" : "text-[var(--ink-muted)]"
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.1 : 1.75} />
                <span className="text-[10.5px] leading-none">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global 15-Second Quick-Add / Edit Drawer */}
      <QuickAddDrawer />

      {/* Toast Feedback */}
      <ToastStack toasts={toasts} />
    </div>
  );
}

function ToastStack({
  toasts,
}: {
  toasts: { id: string; message: string; tone: string }[];
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2.5 rounded-[6px] bg-[var(--rail-bg)] text-[#F4F5F0] px-4 py-2.5 text-[13px] font-medium shadow-[0_10px_28px_-6px_rgba(16,43,36,0.35)] border border-white/10"
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              t.tone === "success"
                ? "bg-[#3BC48E]"
                : t.tone === "warning"
                ? "bg-[var(--bullion)]"
                : "bg-[#9EB5AC]"
            }`}
          />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
