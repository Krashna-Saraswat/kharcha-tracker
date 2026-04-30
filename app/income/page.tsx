"use client";

import { useEffect, useState } from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import dayjs, { Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { INCOME_CATEGORIES, SETTLEMENT_SOURCES } from "@/constants/incomeCategories";
import type { Income } from "@/types/income";
import type { Settlement } from "@/types/settlement";
import type { Expense } from "@/types/expense";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

dayjs.extend(customParseFormat);

export default function IncomePage() {
  // ── form state ────────────────────────────────────────────────────────────
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState<Dayjs | null>(dayjs());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // ── list state ────────────────────────────────────────────────────────────
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  // ── pagination ────────────────────────────────────────────────────────────
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  // ── month filter ──────────────────────────────────────────────────────────
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));

  const monthOptions = [0, 1, 2].map((offset) => {
    const m = dayjs().subtract(offset, "month");
    return { value: m.format("YYYY-MM"), label: m.format("MMM YYYY") };
  });

  const selectedMonthStart = dayjs(selectedMonth + "-01").startOf("month");
  const selectedMonthEnd   = dayjs(selectedMonth + "-01").endOf("month");
  const isCurrentMonth     = selectedMonth === dayjs().format("YYYY-MM");
  const pickerMaxDate      = isCurrentMonth ? dayjs() : selectedMonthEnd;

  function switchMonth(ym: string) {
    setSelectedMonth(ym);
    const isNow = ym === dayjs().format("YYYY-MM");
    setDate(isNow ? dayjs() : dayjs(ym + "-01").startOf("month"));
    setEditingId(null);
    setError("");
    setCurrentPage(1);
  }

  // ── expenses state ────────────────────────────────────────────────────────
  const [expenses, setExpenses] = useState<Expense[]>([]);

  // ── settlement state ──────────────────────────────────────────────────────
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [sSource, setSSource] = useState("");
  const [sFromDate, setSFromDate] = useState<Dayjs | null>(null);
  const [sToDate, setSToDate] = useState<Dayjs | null>(null);
  const [sAmount, setSAmount] = useState("");
  const [sError, setSError] = useState("");
  const [sSubmitting, setSSubmitting] = useState(false);

  // ── load on mount ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/income")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setIncomes(data);
        else setFetchError("Failed to load income records.");
      })
      .catch(() => setFetchError("Failed to load income records."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/settlements")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setSettlements(data);
      })
      .catch(() => {/* non-critical, silent fail */});
  }, []);

  useEffect(() => {
    fetch("/api/expenses")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setExpenses(data);
      })
      .catch(() => {/* non-critical, silent fail */});
  }, []);

  // ── helpers ───────────────────────────────────────────────────────────────
  function resetForm(resetDate = false) {
    setCategoryId("");
    setAmount("");
    if (resetDate) {
      const isNow = selectedMonth === dayjs().format("YYYY-MM");
      setDate(isNow ? dayjs() : dayjs(selectedMonth + "-01").startOf("month"));
    }
    setEditingId(null);
    setError("");
  }

  function startEdit(income: Income) {
    setEditingId(income.id);
    setCategoryId(income.categoryId);
    setAmount(String(income.amount));
    setDate(dayjs(income.date, "DD MMM YYYY"));
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ── submit ────────────────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) { setError("Please select a category."); return; }
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      setError("Please enter a valid amount.");
      return;
    }
    if (!date || !date.isValid()) { setError("Please select a valid date."); return; }

    const payload = { categoryId, amount: Number(amount), date: date.format("DD MMM YYYY") };

    setSubmitting(true);
    setError("");

    try {
      if (editingId) {
        const res = await fetch(`/api/income/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const updated: Income = await res.json();
        setIncomes((prev) => prev.map((i) => (i.id === editingId ? updated : i)));
      } else {
        const res = await fetch("/api/income", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const created: Income = await res.json();
        setIncomes((prev) => [created, ...prev]);
      }
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  // ── delete ────────────────────────────────────────────────────────────────
  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/income/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete income record.");
      setIncomes((prev) => prev.filter((i) => i.id !== id));
      if (editingId === id) resetForm();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  const isEditing = editingId !== null;

  // ── filtered data ─────────────────────────────────────────────────────────
  const filteredIncomes = incomes.filter(
    (i) => dayjs(i.date, "DD MMM YYYY").format("YYYY-MM") === selectedMonth
  );

  const totalPages = Math.max(1, Math.ceil(filteredIncomes.length / PAGE_SIZE));
  const pagedIncomes = filteredIncomes.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const filteredSettlements = settlements.filter((s) => {
    const from = dayjs(s.fromDate, "DD MMM YYYY");
    const to   = dayjs(s.toDate,   "DD MMM YYYY");
    return from.isBefore(selectedMonthEnd.add(1, "day")) && to.isAfter(selectedMonthStart.subtract(1, "day"));
  });

  // ── settlement helpers ────────────────────────────────────────────────────
  async function handleSettlementSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sSource) { setSError("Please select a source."); return; }
    if (!sFromDate || !sFromDate.isValid()) { setSError("Please select a From Date."); return; }
    if (!sToDate || !sToDate.isValid()) { setSError("Please select a To Date."); return; }
    if (sToDate.isBefore(sFromDate, "day")) { setSError("To Date must be on or after From Date."); return; }
    if (!sAmount || isNaN(Number(sAmount)) || Number(sAmount) < 0) {
      setSError("Please enter a valid received amount.");
      return;
    }

    setSSubmitting(true);
    setSError("");

    try {
      const res = await fetch("/api/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: sSource,
          fromDate: sFromDate.format("DD MMM YYYY"),
          toDate: sToDate.format("DD MMM YYYY"),
          receivedAmount: Number(sAmount),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const created: Settlement = await res.json();
      setSettlements((prev) => [created, ...prev]);
      setSSource("");
      setSFromDate(null);
      setSToDate(null);
      setSAmount("");
    } catch (err: unknown) {
      setSError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSSubmitting(false);
    }
  }

  async function handleSettlementDelete(id: string) {
    try {
      const res = await fetch(`/api/settlements/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete settlement.");
      setSettlements((prev) => prev.filter((s) => s.id !== id));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  // ── totals & chart ────────────────────────────────────────────────────────
  // dailyTotal  = Cash + UPI + Zomato + Swiggy
  const dailyTotal = filteredIncomes
    .filter((i) => ["cash", "upi", "zomato", "swiggy"].includes(i.categoryId))
    .reduce((sum, i) => sum + i.amount, 0);

  // actualTotal = Cash + UPI + settlement receivedAmounts (Zomato & Swiggy settlements only)
  const directIncome = filteredIncomes
    .filter((i) => ["cash", "upi"].includes(i.categoryId))
    .reduce((sum, i) => sum + i.amount, 0);
  const settlementReceived = filteredSettlements.reduce((sum, s) => sum + s.receivedAmount, 0);
  const actualTotal = directIncome + settlementReceived;

  // extraTotal  = Extra Cash + Extra UPI
  const extraTotal = filteredIncomes
    .filter((i) => ["extraCash", "extraUPI"].includes(i.categoryId))
    .reduce((sum, i) => sum + i.amount, 0);

  // cash breakdown
  const cashEntries = filteredIncomes.filter((i) => i.categoryId === "cash");
  const cashTotal = cashEntries.reduce((sum, i) => sum + i.amount, 0);
  const extraCashEntries = filteredIncomes.filter((i) => i.categoryId === "extraCash");
  const extraCashTotal = extraCashEntries.reduce((sum, i) => sum + i.amount, 0);

  // savings = actual income - total expenses for the month
  const monthlyExpenses = expenses.filter(
    (e) => dayjs(e.date, ["DD MMMM YYYY", "DD MMM YYYY"]).format("YYYY-MM") === selectedMonth
  );
  const monthlyExpenseTotal = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
  const monthlyExpenseCount = monthlyExpenses.length;
  const savings = actualTotal - monthlyExpenseTotal;
  const totalSavings = actualTotal + extraTotal - monthlyExpenseTotal;

  const chartData = INCOME_CATEGORIES
    .map((cat) => ({
      label: cat.label,
      amount: filteredIncomes
        .filter((i) => i.categoryId === cat.id)
        .reduce((sum, i) => sum + i.amount, 0),
    }))
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const BAR_COLORS = [
    "#166534", "#15803d", "#16a34a", "#22c55e",
    "#4ade80", "#86efac", "#bbf7d0", "#dcfce7",
  ];

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-8 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Income Tracker
          </h1>

          {/* ── Form ──────────────────────────────────────────────────────── */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h2 className="mb-5 text-base font-medium text-zinc-700 dark:text-zinc-300">
              {isEditing ? "Edit Income" : "Add Income"}
            </h2>

            <div className="flex flex-col gap-4 sm:flex-row">
              {/* Category */}
              <div className="flex-1">
                <label
                  htmlFor="category"
                  className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Source
                </label>
                <Autocomplete
                  id="category"
                  options={INCOME_CATEGORIES}
                  getOptionLabel={(opt) => opt.label}
                  value={INCOME_CATEGORIES.find((c) => c.id === categoryId) ?? null}
                  onChange={(_, val) => setCategoryId(val?.id ?? "")}
                  size="small"
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Search source…"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "0.5rem",
                          fontSize: "0.875rem",
                          backgroundColor: "rgb(250 250 250)",
                          "& fieldset": { borderColor: "rgb(212 212 216)" },
                          "&:hover fieldset": { borderColor: "rgb(113 113 122)" },
                          "&.Mui-focused fieldset": {
                            borderColor: "rgb(113 113 122)",
                            borderWidth: "1px",
                          },
                        },
                      }}
                    />
                  )}
                />
              </div>

              {/* Amount */}
              <div className="flex-1">
                <label
                  htmlFor="amount"
                  className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Amount (₹)
                </label>
                <input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
                />
              </div>

              {/* Date */}
              <div className="flex-1">
                <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Date
                </label>
                <DatePicker
                  value={date}
                  onChange={(val) => setDate(val)}
                  format="DD/MM/YYYY"
                  minDate={selectedMonthStart}
                  maxDate={pickerMaxDate}
                  slotProps={{
                    textField: {
                      size: "small",
                      sx: {
                        width: "100%",
                        "& .MuiOutlinedInput-root": {
                          borderRadius: "0.5rem",
                          fontSize: "0.875rem",
                          backgroundColor: "rgb(250 250 250)",
                          "& fieldset": { borderColor: "rgb(212 212 216)" },
                          "&:hover fieldset": { borderColor: "rgb(113 113 122)" },
                          "&.Mui-focused fieldset": {
                            borderColor: "rgb(113 113 122)",
                            borderWidth: "1px",
                          },
                        },
                      },
                    },
                  }}
                />
              </div>
            </div>

            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800 disabled:opacity-50"
              >
                {submitting
                  ? isEditing ? "Saving…" : "Adding…"
                  : isEditing ? "Update Income" : "Add Income"}
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={() => resetForm(true)}
                  className="rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* ── Month filter ──────────────────────────────────────────────── */}
          <div className="mt-6 flex items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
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
                  name="income-month-filter"
                  value={opt.value}
                  checked={selectedMonth === opt.value}
                  onChange={() => switchMonth(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>

          {/* ── Savings Card ──────────────────────────────────────────────── */}
          {!loading && (
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                Monthly Savings
              </p>
              <p className={[
                "text-3xl font-semibold",
                savings >= 0 ? "text-green-700 dark:text-green-400" : "text-red-500 dark:text-red-400",
              ].join(" ")}>
                {savings < 0 ? "-" : ""}₹{Math.abs(savings).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </p>
              <div className="mt-3 flex gap-4 text-xs text-zinc-400 dark:text-zinc-500">
                <span>
                  Actual Income:{" "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">
                    ₹{actualTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </span>
                <span>
                  Total Expenses:{" "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">
                    ₹{monthlyExpenseTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                  <span className="ml-1 text-zinc-400 dark:text-zinc-500">
                    ({monthlyExpenseCount} {monthlyExpenseCount === 1 ? "entry" : "entries"})
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* ── Total Savings Card ────────────────────────────────────────── */}
          {!loading && (
            <div className="mt-4 rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                Total Savings
              </p>
              <p className={[
                "text-3xl font-semibold",
                totalSavings >= 0 ? "text-green-700 dark:text-green-400" : "text-red-500 dark:text-red-400",
              ].join(" ")}>
                {totalSavings < 0 ? "-" : ""}₹{Math.abs(totalSavings).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400 dark:text-zinc-500">
                <span>
                  Actual:{" "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">
                    ₹{actualTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </span>
                <span>
                  Extra:{" "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">
                    ₹{extraTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </span>
                <span>
                  Expenses:{" "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">
                    ₹{monthlyExpenseTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* ── Cash Breakdown ───────────────────────────────────────────── */}
          {!loading && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Cash
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{cashTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                  {cashEntries.length} {cashEntries.length === 1 ? "entry" : "entries"}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Extra Cash
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{extraCashTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                  {extraCashEntries.length} {extraCashEntries.length === 1 ? "entry" : "entries"}
                </p>
              </div>
            </div>
          )}

          {/* ── Table ─────────────────────────────────────────────────────── */}
          <div className="mt-6">
            {loading && (
              <p className="text-center text-sm text-zinc-400">Loading…</p>
            )}
            {fetchError && (
              <p className="text-center text-sm text-red-500">{fetchError}</p>
            )}
            {!loading && !fetchError && filteredIncomes.length === 0 && (
              <p className="text-center text-sm text-zinc-400 dark:text-zinc-600">
                No income records for {monthOptions.find((o) => o.value === selectedMonth)?.label}.
              </p>
            )}

            {!loading && filteredIncomes.length > 0 && (
              <>
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-base font-medium text-zinc-700 dark:text-zinc-300">
                    Income ({filteredIncomes.length})
                  </h2>
                  <div className="flex flex-wrap gap-x-5 gap-y-1">
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      Daily Sale:{" "}
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        ₹{dailyTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    </span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      Actual:{" "}
                      <span className="font-semibold text-green-700 dark:text-green-400">
                        ₹{actualTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    </span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      Extra:{" "}
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        ₹{extraTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60">
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Source
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Date
                        </th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {pagedIncomes.map((income, i) => (
                        <tr
                          key={income.id}
                          className={[
                            i !== pagedIncomes.length - 1 ? "border-b border-zinc-100 dark:border-zinc-800" : "",
                            editingId === income.id ? "bg-zinc-50 dark:bg-zinc-800/40" : "",
                          ].filter(Boolean).join(" ")}
                        >
                          <td className="px-4 py-3">
                            <span className="inline-block rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-400">
                              {income.categoryLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-green-700 dark:text-green-400">
                            ₹{income.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                            {income.date}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => startEdit(income)}
                                className="rounded px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(income.id)}
                                className="rounded px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">
                      Page {currentPage} of {totalPages}
                    </span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── Chart ─────────────────────────────────────────────────────── */}
          {!loading && chartData.length > 0 && (
            <div className="mt-8 rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-6 text-base font-medium text-zinc-700 dark:text-zinc-300">
                Income by Source
              </h2>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={chartData}
                  margin={{ top: 4, right: 8, left: 8, bottom: 60 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#71717a" }}
                    angle={-35}
                    textAnchor="end"
                    interval={0}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `₹${v.toLocaleString("en-IN")}`}
                    tick={{ fontSize: 11, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                    width={72}
                  />
                  <Tooltip
                    cursor={{ fill: "#f0fdf4" }}
                    formatter={(value) => [
                      `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                      "Amount",
                    ]}
                    contentStyle={{
                      borderRadius: "0.5rem",
                      border: "1px solid #e4e4e7",
                      fontSize: "0.8rem",
                    }}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {/* ── Settlement Card ───────────────────────────────────────────── */}
          <div className="mt-10">
            <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Settlement / Actual Income
            </h2>

            {/* Settlement form */}
            <form
              onSubmit={handleSettlementSubmit}
              className="rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h3 className="mb-5 text-base font-medium text-zinc-700 dark:text-zinc-300">
                Add Settlement
              </h3>

              <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
                {/* Source */}
                <div className="flex-1 min-w-[140px]">
                  <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    Platform
                  </label>
                  <select
                    value={sSource}
                    onChange={(e) => setSSource(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  >
                    <option value="">Select platform</option>
                    {SETTLEMENT_SOURCES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>

                {/* From Date */}
                <div className="flex-1 min-w-[140px]">
                  <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    From Date
                  </label>
                  <DatePicker
                    value={sFromDate}
                    onChange={(val) => setSFromDate(val)}
                    maxDate={dayjs()}
                    slotProps={{
                      textField: {
                        size: "small",
                        sx: {
                          width: "100%",
                          "& .MuiOutlinedInput-root": {
                            borderRadius: "0.5rem",
                            fontSize: "0.875rem",
                            backgroundColor: "rgb(250 250 250)",
                            "& fieldset": { borderColor: "rgb(212 212 216)" },
                            "&:hover fieldset": { borderColor: "rgb(113 113 122)" },
                            "&.Mui-focused fieldset": { borderColor: "rgb(113 113 122)", borderWidth: "1px" },
                          },
                        },
                      },
                    }}
                  />
                </div>

                {/* To Date */}
                <div className="flex-1 min-w-[140px]">
                  <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    To Date
                  </label>
                  <DatePicker
                    value={sToDate}
                    onChange={(val) => setSToDate(val)}
                    minDate={sFromDate ?? undefined}
                    maxDate={dayjs()}
                    slotProps={{
                      textField: {
                        size: "small",
                        sx: {
                          width: "100%",
                          "& .MuiOutlinedInput-root": {
                            borderRadius: "0.5rem",
                            fontSize: "0.875rem",
                            backgroundColor: "rgb(250 250 250)",
                            "& fieldset": { borderColor: "rgb(212 212 216)" },
                            "&:hover fieldset": { borderColor: "rgb(113 113 122)" },
                            "&.Mui-focused fieldset": { borderColor: "rgb(113 113 122)", borderWidth: "1px" },
                          },
                        },
                      },
                    }}
                  />
                </div>

                {/* Received Amount */}
                <div className="flex-1 min-w-[140px]">
                  <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    Received (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={sAmount}
                    onChange={(e) => setSAmount(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder-zinc-500"
                  />
                </div>
              </div>

              {sError && <p className="mt-3 text-sm text-red-500">{sError}</p>}

              <div className="mt-5">
                <button
                  type="submit"
                  disabled={sSubmitting}
                  className="rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800 disabled:opacity-50"
                >
                  {sSubmitting ? "Saving…" : "Add Settlement"}
                </button>
              </div>
            </form>

            {/* Settlement table */}
            {filteredSettlements.length > 0 && (
              <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60">
                      <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Platform</th>
                      <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Date Range</th>
                      <th className="px-4 py-3 text-right font-medium text-zinc-500 dark:text-zinc-400">Total Sales</th>
                      <th className="px-4 py-3 text-right font-medium text-zinc-500 dark:text-zinc-400">Received</th>
                      <th className="px-4 py-3 text-right font-medium text-zinc-500 dark:text-zinc-400">Cut</th>
                      <th className="px-4 py-3 text-right font-medium text-zinc-500 dark:text-zinc-400">Cut %</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSettlements.map((s, i) => {
                      const { totalSales, cut } = s;
                      const cutPct = totalSales > 0 ? (cut / totalSales) * 100 : 0;
                      return (
                        <tr
                          key={s.id}
                          className={i !== filteredSettlements.length - 1 ? "border-b border-zinc-100 dark:border-zinc-800" : ""}
                        >
                          <td className="px-4 py-3">
                            <span className="inline-block rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-400">
                              {s.sourceLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400 text-xs">
                            {s.fromDate} – {s.toDate}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-zinc-700 dark:text-zinc-300">
                            ₹{totalSales.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-green-700 dark:text-green-400">
                            ₹{s.receivedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            <span className={cut > 0 ? "text-red-500 dark:text-red-400" : "text-zinc-500 dark:text-zinc-400"}>
                              ₹{cut.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            <span className={cutPct > 0 ? "text-red-500 dark:text-red-400" : "text-zinc-500 dark:text-zinc-400"}>
                              {cutPct.toFixed(2)}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleSettlementDelete(s.id)}
                              className="rounded px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/60">
                      <td colSpan={2} className="px-4 py-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                        Totals
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                        ₹{filteredSettlements
                          .reduce((sum, s) => sum + s.totalSales, 0)
                          .toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-green-700 dark:text-green-400">
                        ₹{settlementReceived.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-red-500 dark:text-red-400">
                        ₹{filteredSettlements
                          .reduce((sum, s) => sum + s.cut, 0)
                          .toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td />
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {filteredSettlements.length === 0 && (
              <p className="mt-4 text-center text-sm text-zinc-400 dark:text-zinc-600">
                No settlements for {monthOptions.find((o) => o.value === selectedMonth)?.label}.
              </p>
            )}
          </div>
        </div>
      </div>
    </LocalizationProvider>
  );
}
