"use client";

import { useEffect, useState } from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import type { Income } from "@/types/income";
import type { Expense } from "@/types/expense";

dayjs.extend(customParseFormat);

export default function UpiSavingPage() {
  // ── month filter ──────────────────────────────────────────────────────────
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));

  const monthOptions = [0, 1, 2].map((offset) => {
    const m = dayjs().subtract(offset, "month");
    return { value: m.format("YYYY-MM"), label: m.format("MMM YYYY") };
  });

  function switchMonth(ym: string) {
    setSelectedMonth(ym);
    setBreakdownOpen(false);
  }

  // ── UPI start amount (per month, localStorage) ────────────────────────────
  const [upiStartInput, setUpiStartInput] = useState("");
  const [upiStartSaved, setUpiStartSaved] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(`upi-start-${selectedMonth}`);
    setUpiStartInput(stored ?? "");
    setUpiStartSaved(!!stored);
  }, [selectedMonth]);

  function saveUpiStart() {
    if (upiStartInput === "") {
      localStorage.removeItem(`upi-start-${selectedMonth}`);
    } else {
      localStorage.setItem(`upi-start-${selectedMonth}`, upiStartInput);
    }
    setUpiStartSaved(true);
  }

  // ── Weekly income (per week per month, localStorage) ──────────────────────
  const WEEKS = ["W1", "W2", "W3", "W4"] as const;
  type WeekKey = typeof WEEKS[number];

  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<WeekKey>("W1");
  const [weeklyInput, setWeeklyInput] = useState("");
  const [weeklyAmounts, setWeeklyAmounts] = useState<Record<WeekKey, number>>({ W1: 0, W2: 0, W3: 0, W4: 0 });

  useEffect(() => {
    const loaded = WEEKS.reduce((acc, w) => {
      acc[w] = Number(localStorage.getItem(`weekly-income-${selectedMonth}-${w}`)) || 0;
      return acc;
    }, {} as Record<WeekKey, number>);
    setWeeklyAmounts(loaded);
    setWeeklyInput("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  function saveWeeklyIncome() {
    const val = Number(weeklyInput) || 0;
    if (weeklyInput === "") {
      localStorage.removeItem(`weekly-income-${selectedMonth}-${selectedWeek}`);
    } else {
      localStorage.setItem(`weekly-income-${selectedMonth}-${selectedWeek}`, String(val));
    }
    setWeeklyAmounts((prev) => ({ ...prev, [selectedWeek]: val }));
    setWeeklyInput("");
  }

  const totalWeeklyIncome = WEEKS.reduce((sum, w) => sum + weeklyAmounts[w], 0);

  // ── data fetching ─────────────────────────────────────────────────────────
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/income").then((r) => r.json()),
      fetch("/api/expenses").then((r) => r.json()),
    ])
      .then(([incomeData, expenseData]) => {
        if (Array.isArray(incomeData)) setIncomes(incomeData);
        else setFetchError("Failed to load income records.");
        if (Array.isArray(expenseData)) setExpenses(expenseData);
        else setFetchError("Failed to load expense records.");
      })
      .catch(() => setFetchError("Failed to load data."))
      .finally(() => setLoading(false));
  }, []);

  // ── filtered & computed ───────────────────────────────────────────────────
  const filteredIncomes = incomes.filter(
    (i) => dayjs(i.date, "DD MMM YYYY").format("YYYY-MM") === selectedMonth
  );

  const filteredExpenses = expenses.filter(
    (e) => dayjs(e.date, ["DD MMMM YYYY", "DD MMM YYYY"]).format("YYYY-MM") === selectedMonth
  );

  // income: UPI + Extra UPI
  const upiIncome = filteredIncomes
    .filter((i) => i.categoryId === "upi")
    .reduce((sum, i) => sum + i.amount, 0);

  const extraUpiIncome = filteredIncomes
    .filter((i) => i.categoryId === "extraUPI")
    .reduce((sum, i) => sum + i.amount, 0);

  const totalUpiIncome = upiIncome + extraUpiIncome;

  // expenses: non-cash (isCash === false) = UPI transactions
  const upiExpenses = filteredExpenses.filter((e) => !e.isCash);
  const upiExpenseTotal = upiExpenses.reduce((sum, e) => sum + e.amount, 0);

  const upiStart = Number(upiStartInput) || 0;
  const upiBalance = upiStart + totalUpiIncome + totalWeeklyIncome - upiExpenseTotal;

  // date-wise income breakdown (UPI + Extra UPI grouped by date, sorted desc)
  const upiByDate = filteredIncomes
    .filter((i) => ["upi", "extraUPI"].includes(i.categoryId))
    .reduce<Record<string, Income[]>>((acc, i) => {
      acc[i.date] = acc[i.date] ?? [];
      acc[i.date].push(i);
      return acc;
    }, {});

  const upiDateKeys = Object.keys(upiByDate).sort(
    (a, b) => dayjs(b, "DD MMM YYYY").valueOf() - dayjs(a, "DD MMM YYYY").valueOf()
  );

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-8 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          UPI Saving
        </h1>

        {/* ── Month filter ──────────────────────────────────────────────── */}
        <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
          {monthOptions.map((opt) => (
            <label
              key={opt.value}
              className={[
                "flex flex-1 cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition-colors select-none",
                selectedMonth === opt.value
                  ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800",
              ].join(" ")}
            >
              <input
                type="radio"
                name="upi-month-filter"
                value={opt.value}
                checked={selectedMonth === opt.value}
                onChange={() => switchMonth(opt.value)}
                className="sr-only"
              />
              {opt.label}
            </label>
          ))}
        </div>

        {/* ── UPI Start input ───────────────────────────────────────────── */}
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="mb-4 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
            UPI at Month Start
          </p>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Opening UPI Balance (₹) — {monthOptions.find((o) => o.value === selectedMonth)?.label}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={upiStartInput}
                onChange={(e) => {
                  setUpiStartInput(e.target.value);
                  setUpiStartSaved(false);
                }}
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
              />
            </div>
            <button
              onClick={saveUpiStart}
              className="rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800"
            >
              {upiStartSaved ? "Saved ✓" : "Save"}
            </button>
          </div>
        </div>

        {/* ── Weekly Income ─────────────────────────────────────────────── */}
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <button
            onClick={() => setWeeklyOpen((o) => !o)}
            className="flex w-full items-center justify-between text-left"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                Weekly Income
              </p>
              <p className="mt-0.5 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                Total: ₹{totalWeeklyIncome.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <span className="text-xs text-zinc-400">{weeklyOpen ? "▲" : "▼"}</span>
          </button>

          {weeklyOpen && (
            <div className="mt-4 space-y-4">
              {/* Per-week amounts display */}
              <div className="grid grid-cols-4 gap-2">
                {WEEKS.map((w) => (
                  <div
                    key={w}
                    className={[
                      "rounded-lg border px-3 py-2 text-center cursor-pointer transition-colors",
                      selectedWeek === w
                        ? "border-green-600 bg-green-50 dark:border-green-500 dark:bg-green-900/20"
                        : "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/40",
                    ].join(" ")}
                    onClick={() => { setSelectedWeek(w); setWeeklyInput(weeklyAmounts[w] ? String(weeklyAmounts[w]) : ""); }}
                  >
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{w}</p>
                    <p className="mt-0.5 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                      ₹{weeklyAmounts[w].toLocaleString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>

              {/* Input for selected week */}
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Amount for {selectedWeek} (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={weeklyInput}
                    onChange={(e) => setWeeklyInput(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
                  />
                </div>
                <button
                  onClick={saveWeeklyIncome}
                  className="rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── Summary cards ─────────────────────────────────────────────── */}
        {!loading && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Opening Balance
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{upiStart.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  UPI Income
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{upiIncome.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Extra UPI
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{extraUpiIncome.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 shadow-sm dark:border-red-900/40 dark:bg-red-900/10">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-red-500 dark:text-red-400">
                  UPI Expenses
                </p>
                <p className="text-lg font-semibold text-red-600 dark:text-red-400">
                  ₹{upiExpenseTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
                <p className="mt-0.5 text-xs text-red-400 dark:text-red-500">
                  {upiExpenses.length} {upiExpenses.length === 1 ? "entry" : "entries"}
                </p>
              </div>
              <div className={[
                "rounded-xl border px-5 py-4 shadow-sm",
                upiBalance >= 0
                  ? "border-green-200 bg-green-50 dark:border-green-900/40 dark:bg-green-900/10"
                  : "border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-900/10",
              ].join(" ")}>
                <p className={[
                  "mb-1 text-xs font-medium uppercase tracking-wide",
                  upiBalance >= 0 ? "text-green-600 dark:text-green-500" : "text-red-500 dark:text-red-400",
                ].join(" ")}>
                  UPI Balance
                </p>
                <p className={[
                  "text-lg font-semibold",
                  upiBalance >= 0 ? "text-green-700 dark:text-green-400" : "text-red-600 dark:text-red-400",
                ].join(" ")}>
                  {upiBalance < 0 ? "-" : ""}₹{Math.abs(upiBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                  Start + UPI + Extra UPI + Weekly − Expenses
                </p>
              </div>
            </div>
          </>
        )}

        {/* ── Income date-wise breakdown ────────────────────────────────── */}
        {!loading && !fetchError && (
          <div className="mt-4">
            {upiDateKeys.length === 0 ? (
              <p className="text-center text-sm text-zinc-400 dark:text-zinc-600">
                No UPI income entries for {monthOptions.find((o) => o.value === selectedMonth)?.label}.
              </p>
            ) : (
              <>
                <button
                  onClick={() => setBreakdownOpen((o) => !o)}
                  className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  <span>
                    Income Breakdown — {upiDateKeys.length}{" "}
                    {upiDateKeys.length === 1 ? "day" : "days"}
                  </span>
                  <span className="text-xs">{breakdownOpen ? "▲" : "▼"}</span>
                </button>

                {breakdownOpen && (
                  <div className="mt-2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60">
                          <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Date</th>
                          <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Source</th>
                          <th className="px-4 py-3 text-right font-medium text-zinc-500 dark:text-zinc-400">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {upiDateKeys.map((date) =>
                          upiByDate[date].map((entry, j) => {
                            const isLastInGroup = j === upiByDate[date].length - 1;
                            const isLastDate = date === upiDateKeys[upiDateKeys.length - 1];
                            return (
                              <tr
                                key={entry.id}
                                className={
                                  !isLastInGroup || !isLastDate
                                    ? "border-b border-zinc-100 dark:border-zinc-800"
                                    : ""
                                }
                              >
                                <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                                  {j === 0 ? date : ""}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-400">
                                    {entry.categoryLabel}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right font-medium text-zinc-700 dark:text-zinc-300">
                                  ₹{entry.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/60">
                          <td colSpan={2} className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                            Total
                          </td>
                          <td className="px-4 py-3 text-right text-sm font-semibold text-green-700 dark:text-green-400">
                            ₹{totalUpiIncome.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {loading && <p className="mt-8 text-center text-sm text-zinc-400">Loading…</p>}
        {fetchError && <p className="mt-8 text-center text-sm text-red-500">{fetchError}</p>}
      </div>
    </div>
  );
}
