"use client";

import { useEffect, useState } from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { INCOME_CATEGORIES } from "@/constants/incomeCategories";
import type { Income } from "@/types/income";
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

  // ── helpers ───────────────────────────────────────────────────────────────
  function resetForm() {
    setCategoryId("");
    setAmount("");
    setDate(dayjs());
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

  // ── totals & chart ────────────────────────────────────────────────────────
  const total = incomes.reduce((sum, i) => sum + i.amount, 0);

  const chartData = INCOME_CATEGORIES
    .map((cat) => ({
      label: cat.label,
      amount: incomes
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
                <select
                  id="category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                >
                  <option value="">Select source</option>
                  {INCOME_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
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
                className="rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800 disabled:opacity-50"
              >
                {submitting
                  ? isEditing ? "Saving…" : "Adding…"
                  : isEditing ? "Update Income" : "Add Income"}
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* ── Table ─────────────────────────────────────────────────────── */}
          <div className="mt-8">
            {loading && (
              <p className="text-center text-sm text-zinc-400">Loading…</p>
            )}
            {fetchError && (
              <p className="text-center text-sm text-red-500">{fetchError}</p>
            )}
            {!loading && !fetchError && incomes.length === 0 && (
              <p className="text-center text-sm text-zinc-400 dark:text-zinc-600">
                No income records yet. Add your first one above.
              </p>
            )}

            {!loading && incomes.length > 0 && (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-medium text-zinc-700 dark:text-zinc-300">
                    Income ({incomes.length})
                  </h2>
                  <span className="text-sm font-semibold text-green-700 dark:text-green-400">
                    Total: ₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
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
                      {incomes.map((income, i) => (
                        <tr
                          key={income.id}
                          className={[
                            i !== incomes.length - 1 ? "border-b border-zinc-100 dark:border-zinc-800" : "",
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
        </div>
      </div>
    </LocalizationProvider>
  );
}
