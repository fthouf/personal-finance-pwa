"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowRight, CreditCard, X } from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { AccountComputedBalance } from "@/lib/finance-engine";
import { formatIDR } from "@/lib/format";

interface PayCreditCardModalProps {
  target: AccountComputedBalance | null;
  onClose: () => void;
}

export function PayCreditCardModal({
  target,
  onClose,
}: PayCreditCardModalProps) {
  const { state, todayISO, accountBalances, addTransaction, pushToast } =
    useFinance();

  const liquidAccounts = useMemo(
    () =>
      state.accounts.filter(
        (a) => a.is_active && a.account_type === "liquid"
      ),
    [state.accounts]
  );

  const [fromAccountId, setFromAccountId] = useState("");
  const [alreadyPaidNoDeduct, setAlreadyPaidNoDeduct] = useState(false);
  const [amountDisplay, setAmountDisplay] = useState("");
  const [amountNumeric, setAmountNumeric] = useState(0);
  const [payDate, setPayDate] = useState(todayISO);
  const [adminFee, setAdminFee] = useState("0");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    const due = Math.max(0, Math.round(target.unpaidBillDueNow));
    setFromAccountId(liquidAccounts[0]?.id || "");
    setAlreadyPaidNoDeduct(false);
    setAmountNumeric(due);
    setAmountDisplay(due > 0 ? new Intl.NumberFormat("id-ID").format(due) : "");
    setPayDate(todayISO);
    setAdminFee("0");
    setErrorMsg(null);
  }, [target, liquidAccounts, todayISO]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);

  if (!target) return null;

  const selectedLiquidId = liquidAccounts.some((a) => a.id === fromAccountId)
    ? fromAccountId
    : liquidAccounts[0]?.id || "";
  const selectedLiquidBalance = selectedLiquidId
    ? accountBalances[selectedLiquidId]?.balance ?? 0
    : 0;
  const selectedLiquidName =
    liquidAccounts.find((a) => a.id === selectedLiquidId)?.name ||
    "Bank Account";

  const feeNumeric = parseInt(adminFee.replace(/[^\d]/g, ""), 10) || 0;
  const dueNow = Math.max(0, Math.round(target.unpaidBillDueNow));
  const afterBankBalance = selectedLiquidBalance - amountNumeric - feeNumeric;
  const afterCardBill = Math.max(0, dueNow - amountNumeric);

  const handleAmountChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, "");
    const num = digits ? parseInt(digits, 10) : 0;
    setAmountNumeric(num);
    setAmountDisplay(
      digits ? new Intl.NumberFormat("id-ID").format(num) : ""
    );
  };

  const setPresetAmount = (val: number) => {
    const rounded = Math.max(0, Math.round(val));
    setAmountNumeric(rounded);
    setAmountDisplay(
      rounded > 0 ? new Intl.NumberFormat("id-ID").format(rounded) : ""
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!alreadyPaidNoDeduct && !selectedLiquidId) {
      setErrorMsg("Add a liquid bank account first in Settings.");
      return;
    }
    if (!amountNumeric || amountNumeric <= 0) {
      setErrorMsg("Enter a payment amount greater than 0.");
      return;
    }

    // 1. Log internal transfer from debit/liquid account -> credit card (or NULL if already paid previously)
    addTransaction({
      tx_date: payDate || todayISO,
      amount: amountNumeric,
      tx_type: "transfer",
      from_account_id: alreadyPaidNoDeduct ? null : selectedLiquidId,
      to_account_id: target.account.id,
      category_id: null,
      external_loan_id: null,
      tenure_months: 1,
      upfront_fee: 0,
      monthly_fee: 0,
      first_billing_month: null,
      installment_status: "completed",
      is_reimbursable: false,
      note: alreadyPaidNoDeduct
        ? `${target.account.name} Bill (Already Paid — No Bank Deduction)`
        : `Credit Card Bill Payment — ${target.account.name}`,
    });

    // 2. Optional admin/transfer fee logged separately under Admin & Bank Fees
    if (!alreadyPaidNoDeduct && feeNumeric > 0 && selectedLiquidId) {
      const feeCategory =
        state.categories.find(
          (c) =>
            c.name.toLowerCase().includes("fee") ||
            c.name.toLowerCase().includes("admin")
        ) || state.categories.find((c) => c.category_group === "want");

      addTransaction({
        tx_date: payDate || todayISO,
        amount: feeNumeric,
        tx_type: "expense",
        from_account_id: selectedLiquidId,
        to_account_id: null,
        category_id: feeCategory?.id || null,
        external_loan_id: null,
        tenure_months: 1,
        upfront_fee: 0,
        monthly_fee: 0,
        first_billing_month: null,
        installment_status: "completed",
        is_reimbursable: false,
        note: `CC Payment Admin Fee — ${target.account.name}`,
      });
    }

    pushToast(
      `Paid ${formatIDR(amountNumeric)} to ${target.account.name}`,
      "success"
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-cc-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_18px_48px_-12px_rgba(16,43,36,0.28)]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber)]/25">
              <CreditCard className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="pay-cc-title"
                className="text-[15.5px] font-semibold text-[var(--ink)]"
              >
                Pay Credit Card Bill
              </h2>
              <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">
                {target.account.name}
                {target.account.statement_day
                  ? ` · Due day ${target.account.statement_day}`
                  : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="flex h-8 w-8 items-center justify-center rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Option: Mark as Already Paid without deducting a bank account */}
          <label className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={alreadyPaidNoDeduct}
              onChange={(e) => setAlreadyPaidNoDeduct(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--emerald)] cursor-pointer"
            />
            <div className="text-[12.5px]">
              <span className="font-medium text-[var(--ink)]">
                Already paid previously (do not deduct bank balance)
              </span>
              <span className="block text-[11.5px] text-[var(--ink-muted)]">
                Clears this CC bill without reducing any liquid account.
              </span>
            </div>
          </label>

          {/* Debit / Liquid Account Picker */}
          {!alreadyPaidNoDeduct && (
          <div>
            <span className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1.5">
              Pay From (Debit / Liquid Account)
            </span>
            {liquidAccounts.length === 0 ? (
              <div className="rounded-[6px] border border-[var(--crimson)]/30 bg-[var(--crimson-tint)] px-3 py-2.5 text-[12.5px] text-[var(--crimson)]">
                No liquid bank accounts found. Add one in Settings first.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {liquidAccounts.map((acc) => {
                  const selected = selectedLiquidId === acc.id;
                  const bal = accountBalances[acc.id]?.balance ?? 0;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setFromAccountId(acc.id)}
                      className={`flex items-center justify-between rounded-[6px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-[var(--emerald)] bg-[var(--emerald-tint)]/70 text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold truncate">
                          {acc.name}
                        </div>
                        <div className="text-[11.5px] text-[var(--ink-muted)]">
                          {acc.institution || "Liquid account"}
                        </div>
                      </div>
                      <div className="text-[13px] font-semibold num text-[var(--ink)] shrink-0">
                        {formatIDR(bal)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Payment Amount */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="cc-pay-amount"
                className="text-[12px] font-medium text-[var(--ink-secondary)]"
              >
                Payment Amount (IDR)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPresetAmount(dueNow)}
                  className="rounded-[4px] border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Full Bill
                </button>
                {dueNow > 0 && (
                  <button
                    type="button"
                    onClick={() => setPresetAmount(dueNow / 2)}
                    className="rounded-[4px] border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    50%
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] focus-within:border-[var(--emerald)] focus-within:ring-2 focus-within:ring-[var(--emerald)]/15">
              <span className="pl-3 pr-1 text-[14px] font-mono text-[var(--ink-muted)]">
                Rp
              </span>
              <input
                id="cc-pay-amount"
                type="text"
                inputMode="numeric"
                value={amountDisplay}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="w-full bg-transparent py-2.5 pr-3 text-[20px] font-semibold num text-[var(--ink)] focus:outline-none"
              />
            </div>
          </div>

          {/* Payment Date & Optional Admin Fee */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cc-pay-date"
                className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1"
              >
                Payment Date
              </label>
              <input
                id="cc-pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] num"
              />
            </div>
            <div>
              <label
                htmlFor="cc-admin-fee"
                className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1"
              >
                Admin Fee (Optional)
              </label>
              <input
                id="cc-admin-fee"
                type="number"
                min={0}
                step={500}
                value={adminFee}
                onChange={(e) => setAdminFee(e.target.value)}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] num"
              />
            </div>
          </div>

          {/* Live Reconciliation Preview */}
          <div className="rounded-[6px] border border-[var(--border)] bg-[#FAF9F5] p-3.5 space-y-1.5 text-[12.5px]">
            {!alreadyPaidNoDeduct && (
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)] truncate pr-2">
                  {selectedLiquidName} after payment
                </span>
                <span className="font-semibold num text-[var(--ink)] shrink-0">
                  {formatIDR(afterBankBalance)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[var(--ink-secondary)]">
                Remaining unpaid CC bill
              </span>
              <span
                className={`font-semibold num ${
                  afterCardBill === 0
                    ? "text-[var(--emerald)]"
                    : "text-[var(--amber)]"
                }`}
              >
                {formatIDR(afterCardBill)}
              </span>
            </div>
            <div className="pt-1.5 mt-1 border-t border-[var(--border)] text-[11.5px] text-[var(--ink-muted)]">
              {alreadyPaidNoDeduct
                ? "Clears the unpaid CC bill without reducing any liquid bank account."
                : "Logged as an internal transfer—zero double-counting in monthly expenses."}
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-[6px] border border-[var(--crimson)]/30 bg-[var(--crimson-tint)] px-3 py-2 text-[12.5px] text-[var(--crimson)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-[6px] border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                (!alreadyPaidNoDeduct && liquidAccounts.length === 0) ||
                amountNumeric <= 0
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] disabled:opacity-50 px-4 text-[13px] font-medium text-white transition-colors cursor-pointer"
            >
              Confirm Payment
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
