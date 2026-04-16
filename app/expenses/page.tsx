"use client";

import { useEffect, useState } from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import dayjs, { Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { EXPENSE_CATEGORIES } from "@/constants/categories";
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
  PieChart,
  Pie,
  Legend,
} from "recharts";
import * as XLSX from "xlsx";

dayjs.extend(customParseFormat);

export default function ExpensesPage() {
  // ── form state ────────────────────────────────────────────────────────────
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState<Dayjs | null>(dayjs());
  const [isCash, setIsCash] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // ── list state ────────────────────────────────────────────────────────────
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  // ── month filter ──────────────────────────────────────────────────────────
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));

  const monthOptions = [0, 1, 2].map((offset) => {
    const m = dayjs().subtract(offset, "month");
    return { value: m.format("YYYY-MM"), label: m.format("MMM YYYY") };
  });

  // Derived min/max dates for the DatePicker based on selected month
  const selectedMonthStart = dayjs(selectedMonth + "-01").startOf("month");
  const selectedMonthEnd   = dayjs(selectedMonth + "-01").endOf("month");
  // Don't allow future dates — cap at today if selected month is current month
  const isCurrentMonth = selectedMonth === dayjs().format("YYYY-MM");
  const pickerMaxDate  = isCurrentMonth ? dayjs() : selectedMonthEnd;

  function switchMonth(ym: string) {
    setSelectedMonth(ym);
    // Snap the form date to a sensible default for the new month
    const isNow = ym === dayjs().format("YYYY-MM");
    setDate(isNow ? dayjs() : dayjs(ym + "-01").startOf("month"));
    setEditingId(null);
    setError("");
  }

  // ── load on mount ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/expenses")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setExpenses(data);
        else setFetchError("Failed to load expenses.");
      })
      .catch(() => setFetchError("Failed to load expenses."))
      .finally(() => setLoading(false));
  }, []);

  // ── helpers ───────────────────────────────────────────────────────────────
  function resetForm(resetDate = false) {
    setCategoryId("");
    setAmount("");
    setIsCash(false);
    if (resetDate) {
      const isNow = selectedMonth === dayjs().format("YYYY-MM");
      setDate(isNow ? dayjs() : dayjs(selectedMonth + "-01").startOf("month"));
    }
    setEditingId(null);
    setError("");
  }

  function startEdit(expense: Expense) {
    setEditingId(expense.id);
    setCategoryId(expense.categoryId);
    setAmount(String(expense.amount));
    setDate(dayjs(expense.date, ["DD MMMM YYYY", "DD MMM YYYY"]));
    setIsCash(expense.isCash ?? false);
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

    const payload = { categoryId, amount: Number(amount), date: date.format("DD MMMM YYYY"), isCash };

    setSubmitting(true);
    setError("");

    try {
      if (editingId) {
        const res = await fetch(`/api/expenses/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const updated: Expense = await res.json();
        setExpenses((prev) => prev.map((e) => (e.id === editingId ? updated : e)));
      } else {
        const res = await fetch("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const created: Expense = await res.json();
        setExpenses((prev) => [created, ...prev]);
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
      const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete expense.");
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      if (editingId === id) resetForm();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  // ── toggle cash ───────────────────────────────────────────────────────────
  async function toggleCash(expense: Expense) {
    const next = !expense.isCash;
    // Optimistic update
    setExpenses((prev) => prev.map((e) => e.id === expense.id ? { ...e, isCash: next } : e));
    try {
      const res = await fetch(`/api/expenses/${expense.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCash: next }),
      });
      if (!res.ok) throw new Error();
      const updated: Expense = await res.json();
      setExpenses((prev) => prev.map((e) => e.id === expense.id ? updated : e));
    } catch {
      // Revert on failure
      setExpenses((prev) => prev.map((e) => e.id === expense.id ? { ...e, isCash: expense.isCash } : e));
    }
  }

  const isEditing = editingId !== null;

  // ── filtered by selected month ────────────────────────────────────────────
  const filteredExpenses = expenses.filter(
    (e) => dayjs(e.date, ["DD MMMM YYYY", "DD MMM YYYY"]).format("YYYY-MM") === selectedMonth
  );

  // ── export to excel ───────────────────────────────────────────────────────
  function handleExport() {
    // Export the currently selected month
    const referenceDate = dayjs(selectedMonth + "-01");

    const firstDay = referenceDate.startOf("month");
    const lastDay  = referenceDate.endOf("month");
    const daysInMonth = lastDay.date();

    // Every date from 1st to last day of the month
    const allDates: string[] = Array.from({ length: daysInMonth }, (_, i) =>
      firstDay.add(i, "day").format("DD MMMM YYYY")
    );

    // All categories (all columns, not just ones with data)
    const allCategories = EXPENSE_CATEGORIES;

    // Build one row per date (use filteredExpenses = selected month only)
    const rows = allDates.map((date) => {
      const row: Record<string, string | number> = { Date: date };
      for (const cat of allCategories) {
        const match = filteredExpenses.find(
          (e) => e.date === date && e.categoryId === cat.id
        );
        row[cat.label] = match ? match.amount : "";
      }
      return row;
    });

    // Totals row at the bottom
    const totalsRow: Record<string, string | number> = { Date: "Total" };
    for (const cat of allCategories) {
      const sum = filteredExpenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((s, e) => s + e.amount, 0);
      totalsRow[cat.label] = sum > 0 ? sum : "";
    }
    rows.push(totalsRow);

    const worksheet = XLSX.utils.json_to_sheet(rows);

    // Column widths
    const colWidth = 14;
    worksheet["!cols"] = [
      { wch: 14 }, // Date column
      ...allCategories.map(() => ({ wch: colWidth })),
    ];

    const workbook = XLSX.utils.book_new();
    const sheetName = referenceDate.format("MMM YYYY");
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `expenses-${referenceDate.format("MM-YYYY")}.xlsx`);
  }

  // ── date sort ─────────────────────────────────────────────────────────────
  const [dateSort, setDateSort] = useState<"asc" | "desc">("desc");

  const sortedExpenses = [...filteredExpenses].sort((a, b) => {
    const da = dayjs(a.date, ["DD MMMM YYYY", "DD MMM YYYY"]).valueOf();
    const db = dayjs(b.date, ["DD MMMM YYYY", "DD MMM YYYY"]).valueOf();
    return dateSort === "asc" ? da - db : db - da;
  });

  // ── pagination ────────────────────────────────────────────────────────────
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  // Reset to page 1 whenever the month filter changes
  useEffect(() => { setPage(1); }, [selectedMonth]);

  const totalPages = Math.ceil(sortedExpenses.length / PAGE_SIZE);
  const pagedExpenses = sortedExpenses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── total (filtered month) ────────────────────────────────────────────────
  const total = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const cashTotal = filteredExpenses.filter((e) => e.isCash).reduce((sum, e) => sum + e.amount, 0);
  const upiTotal = filteredExpenses.filter((e) => !e.isCash).reduce((sum, e) => sum + e.amount, 0);

  // ── chart data (filtered month) ───────────────────────────────────────────
  const chartData = EXPENSE_CATEGORIES
    .map((cat) => ({
      label: cat.label,
      amount: filteredExpenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((sum, e) => sum + e.amount, 0),
    }))
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const BAR_COLORS = [
    "#18181b", "#3f3f46", "#52525b", "#71717a",
    "#a1a1aa", "#d4d4d8", "#e4e4e7", "#f4f4f5",
  ];

  const PIE_COLORS = [
    "#6366f1", "#f59e0b", "#10b981", "#ef4444", "#3b82f6",
    "#8b5cf6", "#f97316", "#14b8a6", "#ec4899", "#84cc16",
    "#06b6d4", "#f43f5e", "#a855f7", "#eab308", "#22c55e",
    "#64748b", "#0ea5e9", "#d946ef", "#fb923c", "#4ade80",
  ];

  const pieData = chartData.map((d) => ({
    ...d,
    percentage: total > 0 ? ((d.amount / total) * 100).toFixed(1) : "0",
  }));

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-8 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Kharcha Tracker
          </h1>

          {/* ── Form ──────────────────────────────────────────────────────── */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h2 className="mb-5 text-base font-medium text-zinc-700 dark:text-zinc-300">
              {isEditing ? "Edit Expense" : "Add Expense"}
            </h2>

            <div className="flex flex-col gap-4 sm:flex-row">
              {/* Category */}
              <div className="flex-1">
                <label
                  htmlFor="category"
                  className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Category
                </label>
                <Autocomplete
                  id="category"
                  options={EXPENSE_CATEGORIES}
                  getOptionLabel={(opt) => opt.label}
                  value={EXPENSE_CATEGORIES.find((c) => c.id === categoryId) ?? null}
                  onChange={(_, val) => setCategoryId(val?.id ?? "")}
                  size="small"
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Search category…"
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
                  format="DD MMMM YYYY"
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

            {/* Cash checkbox */}
            <div className="mt-4">
              <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
                <input
                  type="checkbox"
                  checked={isCash}
                  onChange={(e) => setIsCash(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-50"
                />
                <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Cash payment
                </span>
              </label>
            </div>

            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {submitting
                  ? isEditing ? "Saving…" : "Adding…"
                  : isEditing ? "Update Expense" : "Add Expense"}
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
                  name="month-filter"
                  value={opt.value}
                  checked={selectedMonth === opt.value}
                  onChange={() => switchMonth(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>

          {/* ── Cash / UPI summary cards ──────────────────────────────────── */}
          {!loading && filteredExpenses.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Cash
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{cashTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  UPI
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  ₹{upiTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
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
            {!loading && !fetchError && filteredExpenses.length === 0 && (
              <p className="text-center text-sm text-zinc-400 dark:text-zinc-600">
                No expenses for {monthOptions.find((o) => o.value === selectedMonth)?.label}.
              </p>
            )}

            {!loading && filteredExpenses.length > 0 && (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-medium text-zinc-700 dark:text-zinc-300">
                    Expenses ({filteredExpenses.length})
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Total: ₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </span>
                    <button
                      onClick={handleExport}
                      className="flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                      </svg>
                      Export
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60">
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Category
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          <button
                            onClick={() => setDateSort((s) => s === "asc" ? "desc" : "asc")}
                            className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                          >
                            Date
                            <span className="text-xs">
                              {dateSort === "asc" ? "↑" : "↓"}
                            </span>
                          </button>
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          Cash
                        </th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {pagedExpenses.map((expense, i) => (
                        <tr
                          key={expense.id}
                          className={[
                            i !== pagedExpenses.length - 1 ? "border-b border-zinc-100 dark:border-zinc-800" : "",
                            editingId === expense.id ? "bg-zinc-50 dark:bg-zinc-800/40" : "",
                          ].filter(Boolean).join(" ")}
                        >
                          <td className="px-4 py-3">
                            <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              {expense.categoryLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                            ₹{expense.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                            {expense.date}
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={expense.isCash ?? false}
                              onChange={() => toggleCash(expense)}
                              className="h-4 w-4 cursor-pointer rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-50"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => startEdit(expense)}
                                className="rounded px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(expense.id)}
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

                {/* ── Pagination ───────────────────────────────────────── */}
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, sortedExpenses.length)} of {sortedExpenses.length}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPage(1)}
                        disabled={page === 1}
                        className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        «
                      </button>
                      <button
                        onClick={() => setPage((p) => p - 1)}
                        disabled={page === 1}
                        className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        ‹
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                        .reduce<(number | "…")[]>((acc, p, idx, arr) => {
                          if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("…");
                          acc.push(p);
                          return acc;
                        }, [])
                        .map((p, i) =>
                          p === "…" ? (
                            <span key={`ellipsis-${i}`} className="px-1 text-xs text-zinc-400">…</span>
                          ) : (
                            <button
                              key={p}
                              onClick={() => setPage(p as number)}
                              className={[
                                "min-w-[28px] rounded px-2 py-1 text-xs font-medium transition-colors",
                                page === p
                                  ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800",
                              ].join(" ")}
                            >
                              {p}
                            </button>
                          )
                        )}

                      <button
                        onClick={() => setPage((p) => p + 1)}
                        disabled={page === totalPages}
                        className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        ›
                      </button>
                      <button
                        onClick={() => setPage(totalPages)}
                        disabled={page === totalPages}
                        className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        »
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          {/* ── Bar Chart ────────────────────────────────────────────────── */}
          {!loading && chartData.length > 0 && (
            <div className="mt-8 rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-6 text-base font-medium text-zinc-700 dark:text-zinc-300">
                Spending by Category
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
                    cursor={{ fill: "#f4f4f5" }}
                    formatter={(value) => [
                      `₹${Number(value ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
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
                      <Cell
                        key={i}
                        fill={BAR_COLORS[i % BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Pie Chart (Category Share %) ─────────────────────────────── */}
          {!loading && pieData.length > 0 && (
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-1 text-base font-medium text-zinc-700 dark:text-zinc-300">
                Category Share
              </h2>
              <p className="mb-6 text-xs text-zinc-400 dark:text-zinc-500">
                Percentage of total spend per category
              </p>
              <ResponsiveContainer width="100%" height={340}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="45%"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={2}
                    label={({ percent }) =>
                      (percent ?? 0) >= 0.05 ? `${((percent ?? 0) * 100).toFixed(1)}%` : ""
                    }
                    labelLine={false}
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, _name, props) => [
                      `₹${Number(value ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} · ${props.payload.percentage}%`,
                      props.payload.label,
                    ]}
                    contentStyle={{
                      borderRadius: "0.5rem",
                      border: "1px solid #e4e4e7",
                      fontSize: "0.8rem",
                    }}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(value) => (
                      <span style={{ fontSize: "0.75rem", color: "#71717a" }}>
                        {value}
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </LocalizationProvider>
  );
}
