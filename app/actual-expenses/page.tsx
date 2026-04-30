"use client";

import { useEffect, useRef, useState } from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import dayjs, { Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { ActualExpenses } from "@/constants/categories";
import type { ActualExpense } from "@/types/actualExpense";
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

export default function ActualExpensesPage() {
  // ── form state ────────────────────────────────────────────────────────────
  const [categoryId, setCategoryId] = useState("");
  const [amount,     setAmount]     = useState("");
  const [date,       setDate]       = useState<Dayjs | null>(dayjs());
  const [editingId,  setEditingId]  = useState<string | null>(null);
  const [error,      setError]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [importing,     setImporting]     = useState(false);
  const [importError,   setImportError]   = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [clearConfirm,  setClearConfirm]  = useState(false);
  const [clearing,      setClearing]      = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // ── list state ────────────────────────────────────────────────────────────
  const [expenses,   setExpenses]   = useState<ActualExpense[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [fetchError, setFetchError] = useState("");

  // ── month filter ──────────────────────────────────────────────────────────
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));

  const monthOptions = [0, 1, 2].map((offset) => {
    const m = dayjs().subtract(offset, "month");
    return { value: m.format("YYYY-MM"), label: m.format("MMM YYYY") };
  });

  function switchMonth(ym: string) {
    setSelectedMonth(ym);
    setEditingId(null);
    setError("");
  }

  // ── load on mount ─────────────────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/actual-expenses")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setExpenses(data);
        else setFetchError("Failed to load actual expenses.");
      })
      .catch(() => setFetchError("Failed to load actual expenses."))
      .finally(() => setLoading(false));
  }, []);

  // ── helpers ───────────────────────────────────────────────────────────────
  function resetForm() {
    setCategoryId("");
    setAmount("");
    setEditingId(null);
    setError("");
  }

  function startEdit(expense: ActualExpense) {
    setEditingId(expense.id);
    setCategoryId(expense.categoryId);
    setAmount(String(expense.amount));
    setDate(dayjs(expense.date, ["DD MMMM YYYY", "DD MMM YYYY"]));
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

    const payload = {
      categoryId,
      amount: Number(amount),
      date: date.format("DD MMMM YYYY"),
    };

    setSubmitting(true);
    setError("");

    try {
      if (editingId) {
        const res = await fetch(`/api/actual-expenses/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const updated: ActualExpense = await res.json();
        setExpenses((prev) => prev.map((e) => (e.id === editingId ? updated : e)));
      } else {
        const res = await fetch("/api/actual-expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error((await res.json()).error);
        const created: ActualExpense = await res.json();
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
      const res = await fetch(`/api/actual-expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete actual expense.");
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      if (editingId === id) resetForm();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  // ── clear month ───────────────────────────────────────────────────────────
  async function handleClearMonth() {
    setClearing(true);
    try {
      const res = await fetch(`/api/actual-expenses?month=${selectedMonth}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error);
      setExpenses((prev) =>
        prev.filter(
          (e) => dayjs(e.date, ["DD MMMM YYYY", "DD MMM YYYY"]).format("YYYY-MM") !== selectedMonth
        )
      );
      resetForm();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to clear expenses.");
    } finally {
      setClearing(false);
      setClearConfirm(false);
    }
  }

  // ── import from excel ─────────────────────────────────────────────────────
  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportError("");
    setImportSuccess("");

    try {
      const buffer = await file.arrayBuffer();
      // raw:true keeps numbers as numbers and avoids locale-dependent date conversion
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { raw: true });

      const entries: { categoryId: string; amount: number; date: string }[] = [];

      const DATE_FORMATS = ["DD MMMM YYYY", "DD-MM-YYYY", "D-M-YYYY", "MM-DD-YYYY", "YYYY-MM-DD"];

      for (const row of rows) {
        const dateEntry = Object.entries(row).find(([k]) => k.trim().toLowerCase() === "date");
        if (!dateEntry) continue;

        const dateRaw = dateEntry[1];
        let parsedDate: dayjs.Dayjs | null = null;

        if (typeof dateRaw === "number") {
          // Excel date serial → convert via UTC to avoid timezone day-shift
          const ms = (dateRaw - 25569) * 86400 * 1000;
          const d = new Date(ms);
          const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
          parsedDate = dayjs(iso);
        } else {
          const dateStr = String(dateRaw).trim();
          if (!dateStr || dateStr.toLowerCase() === "total") continue;
          // Try each format strictly so "01-03-2026" only matches DD-MM-YYYY, not a wrong format
          for (const fmt of DATE_FORMATS) {
            const d = dayjs(dateStr, fmt, true);
            if (d.isValid()) { parsedDate = d; break; }
          }
        }

        if (!parsedDate || !parsedDate.isValid()) continue;
        const date = parsedDate.format("DD MMMM YYYY");

        for (const cat of ActualExpenses) {
          const entry = Object.entries(row).find(
            ([k]) => k.trim().toLowerCase() === cat.label.toLowerCase() ||
                     k.trim().toLowerCase() === cat.id.toLowerCase()
          );
          if (!entry) continue;
          // raw:true → amounts are already numbers; guard against 0 and NaN
          const num = Number(entry[1]);
          if (!isNaN(num) && num > 0) {
            entries.push({ categoryId: cat.id, amount: num, date });
          }
        }
      }

      if (entries.length === 0) {
        setImportError("No valid data found in the file.");
        return;
      }

      const res = await fetch("/api/actual-expenses/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const result = await res.json();

      // Switch month first so filteredExpenses is already correct when expenses land
      const importedMonth = dayjs(entries[0].date, "DD MMMM YYYY").format("YYYY-MM");
      setSelectedMonth(importedMonth);
      setPage(1);

      const freshRes = await fetch("/api/actual-expenses");
      const freshData = await freshRes.json();
      if (Array.isArray(freshData)) setExpenses(freshData);

      setImportSuccess(`${result.inserted} added, ${result.updated} updated, ${result.skipped} skipped.`);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }

  const isEditing = editingId !== null;

  // ── sort ──────────────────────────────────────────────────────────────────
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // ── filtered by selected month ────────────────────────────────────────────
  const filteredExpenses = expenses
    .filter(
      (e) =>
        dayjs(e.date, ["DD MMMM YYYY", "DD MMM YYYY"]).format("YYYY-MM") ===
        selectedMonth
    )
    .sort((a, b) => {
      const da = dayjs(a.date, ["DD MMMM YYYY", "DD MMM YYYY"]).valueOf();
      const db = dayjs(b.date, ["DD MMMM YYYY", "DD MMM YYYY"]).valueOf();
      return sortOrder === "asc" ? da - db : db - da;
    });

  // ── export to excel ───────────────────────────────────────────────────────
  function handleExport() {
    const referenceDate = dayjs(selectedMonth + "-01");
    const firstDay      = referenceDate.startOf("month");
    const daysInMonth   = referenceDate.endOf("month").date();

    const allDates = Array.from({ length: daysInMonth }, (_, i) =>
      firstDay.add(i, "day").format("DD MMMM YYYY")
    );

    const rows = allDates.map((d) => {
      const row: Record<string, string | number> = { Date: d };
      for (const cat of ActualExpenses) {
        const match = filteredExpenses.find(
          (e) => e.date === d && e.categoryId === cat.id
        );
        row[cat.label] = match ? match.amount : "";
      }
      return row;
    });

    const totalsRow: Record<string, string | number> = { Date: "Total" };
    for (const cat of ActualExpenses) {
      const sum = filteredExpenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((s, e) => s + e.amount, 0);
      totalsRow[cat.label] = sum > 0 ? sum : "";
    }
    rows.push(totalsRow);

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 14 },
      ...ActualExpenses.map(() => ({ wch: 14 })),
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, referenceDate.format("MMM YYYY"));
    XLSX.writeFile(workbook, `actual-expenses-${referenceDate.format("MM-YYYY")}.xlsx`);
  }

  // ── pagination ────────────────────────────────────────────────────────────
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [selectedMonth]);

  const totalPages    = Math.ceil(filteredExpenses.length / PAGE_SIZE);
  const pagedExpenses = filteredExpenses.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  // ── totals & chart data ───────────────────────────────────────────────────
  const total = filteredExpenses.reduce((s, e) => s + e.amount, 0);

  const chartData = ActualExpenses
    .map((cat) => ({
      label:  cat.label,
      amount: filteredExpenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((s, e) => s + e.amount, 0),
    }))
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const BAR_COLORS = [
    "#0f766e", "#0d9488", "#14b8a6", "#2dd4bf",
    "#5eead4", "#99f6e4", "#ccfbf1", "#f0fdfa",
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
            Actual Expenses
          </h1>

          {/* ── Form ──────────────────────────────────────────────────────── */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-zinc-200 bg-white px-6 py-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h2 className="mb-5 text-base font-medium text-zinc-700 dark:text-zinc-300">
              {isEditing ? "Edit Actual Expense" : "Add Actual Expense"}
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
                  options={ActualExpenses}
                  getOptionLabel={(opt) => opt.label}
                  value={ActualExpenses.find((c) => c.id === categoryId) ?? null}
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
                className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting
                  ? isEditing ? "Saving…" : "Adding…"
                  : isEditing ? "Update" : "Add Actual Expense"}
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={() => resetForm()}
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
                    ? "bg-teal-700 text-white"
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

          {/* ── Import (always visible) ──────────────────────────────────── */}
          <div className="mt-3 flex items-center justify-end gap-2">
            <label className={["flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800", importing ? "pointer-events-none opacity-50" : ""].join(" ")}>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="sr-only"
                onChange={handleImport}
              />
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 7.5m0 0L7.5 12m4.5-4.5V21" />
              </svg>
              {importing ? "Importing…" : "Import Excel"}
            </label>
            {importError   && <p className="text-xs text-red-500">{importError}</p>}
            {importSuccess && <p className="text-xs text-green-600 dark:text-green-400">{importSuccess}</p>}
          </div>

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
                No actual expenses for{" "}
                {monthOptions.find((o) => o.value === selectedMonth)?.label}.
              </p>
            )}

            {!loading && filteredExpenses.length > 0 && (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-medium text-zinc-700 dark:text-zinc-300">
                    Actual Expenses ({filteredExpenses.length})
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
                    <button
                      onClick={() => setClearConfirm(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                      </svg>
                      Clear Month
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/60">
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Category</th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">Amount</th>
                        <th className="px-4 py-3 text-left font-medium text-zinc-500 dark:text-zinc-400">
                          <button
                            onClick={() => setSortOrder((o) => o === "asc" ? "desc" : "asc")}
                            className="flex items-center gap-1 hover:text-zinc-800 dark:hover:text-zinc-200"
                          >
                            Date
                            <span className="text-xs">{sortOrder === "asc" ? "↑" : "↓"}</span>
                          </button>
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
                            <span className="inline-block rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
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

                {/* ── Pagination ─────────────────────────────────────────── */}
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between">
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredExpenses.length)} of {filteredExpenses.length}
                    </p>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setPage(1)} disabled={page === 1} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">«</button>
                      <button onClick={() => setPage((p) => p - 1)} disabled={page === 1} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">‹</button>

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
                                  ? "bg-teal-700 text-white"
                                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800",
                              ].join(" ")}
                            >
                              {p}
                            </button>
                          )
                        )}

                      <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">›</button>
                      <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">»</button>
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
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71717a" }} angle={-35} textAnchor="end" interval={0} tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={(v) => `₹${v.toLocaleString("en-IN")}`} tick={{ fontSize: 11, fill: "#71717a" }} tickLine={false} axisLine={false} width={72} />
                  <Tooltip
                    cursor={{ fill: "#f0fdfa" }}
                    formatter={(value) => [
                      `₹${Number(value ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                      "Amount",
                    ]}
                    contentStyle={{ borderRadius: "0.5rem", border: "1px solid #e4e4e7", fontSize: "0.8rem" }}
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

          {/* ── Pie Chart ────────────────────────────────────────────────── */}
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
                      `₹${Number(value ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} · ${(props.payload as { percentage: string }).percentage}%`,
                      (props.payload as { label: string }).label,
                    ]}
                    contentStyle={{ borderRadius: "0.5rem", border: "1px solid #e4e4e7", fontSize: "0.8rem" }}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(value) => (
                      <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
      {/* ── Clear Month Confirmation Modal ──────────────────────────────── */}
      {clearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Clear {monthOptions.find((o) => o.value === selectedMonth)?.label ?? selectedMonth}?
            </h3>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              This will permanently delete all actual expenses for this month. This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setClearConfirm(false)}
                disabled={clearing}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                onClick={handleClearMonth}
                disabled={clearing}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {clearing ? "Clearing…" : "Yes, clear all"}
              </button>
            </div>
          </div>
        </div>
      )}
    </LocalizationProvider>
  );
}
