"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Lock, ShieldCheck } from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const { pushToast } = useFinance();
  const supabaseReady = isSupabaseConfigured();

  const [email, setEmail] = useState(supabaseReady ? "" : "owner@kasa.local");
  const [password, setPassword] = useState(supabaseReady ? "" : "••••••••••••");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabaseReady) {
      pushToast("Entered local frontend workspace", "success");
      router.push("/");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    pushToast("Signed in to Kasa", "success");
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--canvas)]">
      {/* Left Brand Column — Deep Botanical Pine */}
      <div className="lg:col-span-5 bg-[var(--rail-bg)] text-[var(--rail-ink)] p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <svg
            width="30"
            height="30"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="12" fill="#1A4338" />
            <path
              d="M20 18V46M20 32L36 18M27 26L44 46"
              stroke="#F4F5F0"
              strokeWidth="5"
              strokeLinecap="square"
            />
            <circle cx="44" cy="21" r="4" fill="#D9A441" />
          </svg>
          <div>
            <span className="text-[16px] font-semibold tracking-[-0.02em]">
              Kasa
            </span>
            <span className="block text-[11.5px] text-[var(--rail-muted)]">
              Personal Treasury Ledger
            </span>
          </div>
        </div>

        <div className="my-12 lg:my-0 max-w-sm space-y-5">
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-[1.15] text-[#F5F6F2]">
            Know your true available cash in under 15 seconds.
          </h1>
          <p className="text-[14px] leading-relaxed text-[var(--rail-muted)]">
            Separate immediate liquid outflows from accrued credit card bills,
            manage multi-month installments and fixed external loans, and sync
            investment market values once a month.
          </p>

          <div className="pt-4 border-t border-white/10 space-y-2.5 text-[12.5px] text-[#C5D8D1]">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--bullion)]" />
              Calendar-month accrual independent of card cut-off dates
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--bullion)]" />
              Zero double-counting on internal transfers & investments
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--bullion)]" />
              Single-owner private vault with Row Level Security
            </div>
          </div>
        </div>

        <div className="text-[12px] text-[#7D9B90]">
          {supabaseReady
            ? "Connected to Supabase Auth"
            : "Local frontend preview · Add .env.local for Supabase Auth"}
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[400px] rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-7 sm:p-8">
          <div className="flex items-center gap-2 text-[var(--emerald)] mb-2">
            <Lock className="h-4 w-4" />
            <span className="text-[12.5px] font-semibold">
              Single-Owner Access
            </span>
          </div>

          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
            Sign in to Kasa
          </h2>
          <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
            Public sign-ups are disabled. Use your private owner credentials.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[12.5px] font-medium text-[var(--ink-secondary)] mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)]"
              />
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-[6px] border border-[var(--crimson)]/30 bg-[var(--crimson-tint)] px-3 py-2 text-[12.5px] text-[var(--crimson)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] disabled:opacity-60 text-white text-[13.5px] font-medium transition-colors cursor-pointer mt-2"
            >
              {loading
                ? "Signing in..."
                : supabaseReady
                ? "Sign In"
                : "Sign In to Local Workspace"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {!supabaseReady && (
            <div className="mt-5 flex items-start gap-2 rounded-[6px] bg-[var(--canvas)] border border-[var(--border)] p-3 text-[12px] text-[var(--ink-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--emerald)] shrink-0 mt-0.5" />
              <span>
                Running in localhost preview mode. Once you add{" "}
                <code className="font-mono text-[11px]">.env.local</code> with
                your Supabase keys, this screen authenticates with Supabase Auth.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
