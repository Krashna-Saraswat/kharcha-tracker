"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, LineChart, Line,
  PieChart, Pie, Cell, RadarChart, Radar,
  PolarGrid, PolarAngleAxis,
} from "recharts";
import type { Expense } from "@/types/expense";
import { EXPENSE_CATEGORIES } from "@/constants/categories";

dayjs.extend(customParseFormat);

const COLORS_A = ["#18181b", "#3f3f46", "#52525b", "#71717a", "#a1a1aa", "#d4d4d8", "#e4e4e7", "#f4f4f5"];
const COLOR_A  = "#18181b";
const COLOR_B  = "#16a34a";

function fmt(n: number) {
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0 })}`;
}

function parseDate(d: string) {
  return dayjs(d, ["DD MMMM YYYY", "DD MMM YYYY"]);
}

// ── Summary card ──────────────────────────────────────────────────────────────
function SummaryCard({
  label, value, sub, highlight,
}: { label: string; value: string; sub?: string; highlight?: "green" | "red" | "neutral" }) {
  const subColor =
    highlight === "green" ? "text-green-600" :
    highlight === "red"   ? "text-red-500"   : "text-zinc-400";
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">{label}</p>
      <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{value}</p>
      {sub && <p className={`mt-1 text-xs font-medium ${subColor}`}>{sub}</p>}
    </div>
  );
}

export default function ComparePage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  // Available months derived from data
  const [monthA, setMonthA] = useState(""); // "YYYY-MM"
  const [monthB, setMonthB] = useState("");

  useEffect(() => {
    fetch("/api/expenses")
      .then((r) => r.json())
      .then((data: Expense[]) => {
        setExpenses(data);
        // Default: last two months that have data
        const months = [...new Set(
          data.map((e) => parseDate(e.date).format("YYYY-MM"))
        )].sort().reverse();
        if (months[0]) setMonthA(months[0]);
        if (months[1]) setMonthB(months[1]);
      })
      .finally(() => setLoading(false));
  }, []);

  const availableMonths = useMemo(() => {
    const set = new Set(expenses.map((e) => parseDate(e.date).format("YYYY-MM")));
    return [...set].sort().reverse();
  }, [expenses]);

  function expensesForMonth(ym: string) {
    return expenses.filter((e) => parseDate(e.date).format("YYYY-MM") === ym);
  }

  const dataA = useMemo(() => expensesForMonth(monthA), [expenses, monthA]);
  const dataB = useMemo(() => expensesForMonth(monthB), [expenses, monthB]);

  const totalA = dataA.reduce((s, e) => s + e.amount, 0);
  const totalB = dataB.reduce((s, e) => s + e.amount, 0);
  const diff   = totalA - totalB;
  const pct    = totalB > 0 ? ((diff / totalB) * 100).toFixed(1) : null;

  // ── Category comparison (grouped bar) ────────────────────────────────────
  const categoryBar = EXPENSE_CATEGORIES
    .map((cat) => ({
      name: cat.label,
      [monthA || "A"]: dataA.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0),
      [monthB || "B"]: dataB.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0),
    }))
    .filter((d) => Number(d[monthA || "A"]) > 0 || Number(d[monthB || "B"]) > 0);

  // ── Daily trend (line chart) ──────────────────────────────────────────────
  const buildDailyTrend = (ym: string, data: Expense[]) => {
    const refDate = dayjs(ym + "-01");
    const days    = refDate.daysInMonth();
    return Array.from({ length: days }, (_, i) => {
      const dayDate = refDate.add(i, "day");
      // Normalise each expense date to "YYYY-MM-DD" for comparison,
      // supporting both "DD MMMM YYYY" (new) and "DD MMM YYYY" (old) formats.
      const sum = data
        .filter((e) => parseDate(e.date).format("YYYY-MM-DD") === dayDate.format("YYYY-MM-DD"))
        .reduce((s, e) => s + e.amount, 0);
      return { day: i + 1, amount: sum || null };
    });
  };

  const trendA = useMemo(() => buildDailyTrend(monthA, dataA), [monthA, dataA]);
  const trendB = useMemo(() => buildDailyTrend(monthB, dataB), [monthB, dataB]);

  const trendMerged = useMemo(() => {
    const maxLen = Math.max(trendA.length, trendB.length);
    return Array.from({ length: maxLen }, (_, i) => ({
      day: i + 1,
      [monthA || "A"]: trendA[i]?.amount ?? null,
      [monthB || "B"]: trendB[i]?.amount ?? null,
    }));
  }, [trendA, trendB, monthA, monthB]);

  // ── Pie data ──────────────────────────────────────────────────────────────
  function pieData(data: Expense[]) {
    return EXPENSE_CATEGORIES
      .map((cat) => ({
        name: cat.label,
        value: data.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0),
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }

  const pieA = useMemo(() => pieData(dataA), [dataA]);
  const pieB = useMemo(() => pieData(dataB), [dataB]);

  // ── Radar data ────────────────────────────────────────────────────────────
  const radarData = EXPENSE_CATEGORIES
    .map((cat) => ({
      category: cat.label,
      [monthA || "A"]: dataA.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0),
      [monthB || "B"]: dataB.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + e.amount, 0),
    }))
    .filter((d) => Number(d[monthA || "A"]) > 0 || Number(d[monthB || "B"]) > 0);

  // ── Top category per month ────────────────────────────────────────────────
  function topCategory(data: Expense[]) {
    if (!data.length) return "—";
    const map = new Map<string, number>();
    data.forEach((e) => map.set(e.categoryLabel, (map.get(e.categoryLabel) ?? 0) + e.amount));
    return [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  }

  const labelA = monthA ? dayjs(monthA + "-01").format("MMM YYYY") : "Month A";
  const labelB = monthB ? dayjs(monthB + "-01").format("MMM YYYY") : "Month B";

  const tooltipStyle = {
    contentStyle: { borderRadius: "0.5rem", border: "1px solid #e4e4e7", fontSize: "0.75rem" },
  };

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Monthly Comparison
        </h1>
        <p className="mb-8 text-sm text-zinc-500 dark:text-zinc-400">
          Compare expenses across two months with multiple chart views.
        </p>

        {/* ── Month selectors ───────────────────────────────────────────── */}
        <div className="mb-8 flex flex-wrap gap-4">
          {[
            { label: "Month A", value: monthA, set: setMonthA, color: "border-zinc-900" },
            { label: "Month B", value: monthB, set: setMonthB, color: "border-green-600" },
          ].map(({ label, value, set, color }) => (
            <div key={label}>
              <p className="mb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
              <select
                value={value}
                onChange={(e) => set(e.target.value)}
                className={`rounded-lg border-2 ${color} bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:outline-none dark:bg-zinc-900 dark:text-zinc-50`}
              >
                <option value="">Select month</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {dayjs(m + "-01").format("MMM YYYY")}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {loading && <p className="text-center text-sm text-zinc-400">Loading…</p>}

        {!loading && (!monthA || !monthB) && (
          <p className="text-center text-sm text-zinc-400 dark:text-zinc-600">
            Select two months above to see the comparison.
          </p>
        )}

        {!loading && monthA && monthB && (
          <>
            {/* ── Summary cards ─────────────────────────────────────────── */}
            <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <SummaryCard label={labelA} value={fmt(totalA)} sub={`${dataA.length} entries`} />
              <SummaryCard label={labelB} value={fmt(totalB)} sub={`${dataB.length} entries`} />
              <SummaryCard
                label="Difference"
                value={fmt(Math.abs(diff))}
                sub={diff > 0 ? `▲ ${labelA} higher` : diff < 0 ? `▼ ${labelA} lower` : "No change"}
                highlight={diff > 0 ? "red" : diff < 0 ? "green" : "neutral"}
              />
              <SummaryCard
                label="Change"
                value={pct ? `${Math.abs(Number(pct))}%` : "—"}
                sub={diff > 0 ? "increase" : diff < 0 ? "decrease" : ""}
                highlight={diff > 0 ? "red" : diff < 0 ? "green" : "neutral"}
              />
            </div>

            <div className="mb-4 grid grid-cols-2 gap-4">
              <SummaryCard label={`Top category — ${labelA}`} value={topCategory(dataA)} />
              <SummaryCard label={`Top category — ${labelB}`} value={topCategory(dataB)} />
            </div>

            {/* ── Grouped bar — category comparison ─────────────────────── */}
            <div className="mb-6 rounded-2xl border border-zinc-200 bg-white px-6 py-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">Category Comparison</h2>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={categoryBar} margin={{ top: 4, right: 8, left: 8, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#71717a" }} angle={-35} textAnchor="end" interval={0} tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={(v) => `₹${v.toLocaleString("en-IN")}`} tick={{ fontSize: 10, fill: "#71717a" }} tickLine={false} axisLine={false} width={72} />
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "0.75rem", paddingTop: "8px" }} formatter={(v) => dayjs(v + "-01").format("MMM YYYY")} />
                  <Bar dataKey={monthA} fill={COLOR_A} radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey={monthB} fill={COLOR_B} radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* ── Line chart — daily trend ───────────────────────────────── */}
            <div className="mb-6 rounded-2xl border border-zinc-200 bg-white px-6 py-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">Daily Spending Trend</h2>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={trendMerged} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#71717a" }} tickLine={false} axisLine={false} label={{ value: "Day", position: "insideBottomRight", offset: -4, fontSize: 10, fill: "#71717a" }} />
                  <YAxis tickFormatter={(v) => `₹${v.toLocaleString("en-IN")}`} tick={{ fontSize: 10, fill: "#71717a" }} tickLine={false} axisLine={false} width={72} />
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "0.75rem" }} formatter={(v) => dayjs(v + "-01").format("MMM YYYY")} />
                  <Line dataKey={monthA} stroke={COLOR_A} strokeWidth={2} dot={false} connectNulls />
                  <Line dataKey={monthB} stroke={COLOR_B} strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* ── Pie charts — side by side ──────────────────────────────── */}
            <div className="mb-6 grid gap-6 sm:grid-cols-2">
              {[
                { label: labelA, data: pieA },
                { label: labelB, data: pieB },
              ].map(({ label, data }) => (
                <div key={label} className="rounded-2xl border border-zinc-200 bg-white px-6 py-6 dark:border-zinc-800 dark:bg-zinc-900">
                  <h2 className="mb-4 text-sm font-medium text-zinc-600 dark:text-zinc-400">{label} — Breakdown</h2>
                  {data.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-400">No data</p>
                  ) : (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={data} cx="50%" cy="50%" innerRadius={55} outerRadius={90} dataKey="value" nameKey="name">
                          {data.map((_, i) => (
                            <Cell key={i} fill={COLORS_A[i % COLORS_A.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(Number(v ?? 0))} {...tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: "0.7rem" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              ))}
            </div>

            {/* ── Radar chart ────────────────────────────────────────────── */}
            {radarData.length > 0 && (
              <div className="mb-6 rounded-2xl border border-zinc-200 bg-white px-6 py-6 dark:border-zinc-800 dark:bg-zinc-900">
                <h2 className="mb-6 text-sm font-medium text-zinc-600 dark:text-zinc-400">Spending Profile</h2>
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={110}>
                    <PolarGrid stroke="#e4e4e7" />
                    <PolarAngleAxis dataKey="category" tick={{ fontSize: 10, fill: "#71717a" }} />
                    <Radar name={labelA} dataKey={monthA} stroke={COLOR_A} fill={COLOR_A} fillOpacity={0.25} />
                    <Radar name={labelB} dataKey={monthB} stroke={COLOR_B} fill={COLOR_B} fillOpacity={0.2} />
                    <Legend wrapperStyle={{ fontSize: "0.75rem" }} />
                    <Tooltip formatter={(v) => fmt(Number(v ?? 0))} {...tooltipStyle} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* ── Category table ─────────────────────────────────────────── */}
            <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
                <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Category Breakdown</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <th className="px-5 py-3 text-left text-xs font-medium text-zinc-500">Category</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-zinc-500">{labelA}</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-zinc-500">{labelB}</th>
                    <th className="px-5 py-3 text-right text-xs font-medium text-zinc-500">Diff</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryBar.map((row, i) => {
                    const a = Number(row[monthA] ?? 0);
                    const b = Number(row[monthB] ?? 0);
                    const d = a - b;
                    return (
                      <tr key={row.name} className={i !== categoryBar.length - 1 ? "border-b border-zinc-50 dark:border-zinc-800" : ""}>
                        <td className="px-5 py-3 text-zinc-700 dark:text-zinc-300">{row.name}</td>
                        <td className="px-5 py-3 text-right font-medium text-zinc-900 dark:text-zinc-50">{a > 0 ? fmt(a) : "—"}</td>
                        <td className="px-5 py-3 text-right font-medium text-zinc-900 dark:text-zinc-50">{b > 0 ? fmt(b) : "—"}</td>
                        <td className={`px-5 py-3 text-right text-xs font-medium ${d > 0 ? "text-red-500" : d < 0 ? "text-green-600" : "text-zinc-400"}`}>
                          {d !== 0 ? `${d > 0 ? "▲" : "▼"} ${fmt(Math.abs(d))}` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <td className="px-5 py-3 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Total</td>
                    <td className="px-5 py-3 text-right text-xs font-semibold text-zinc-900 dark:text-zinc-50">{fmt(totalA)}</td>
                    <td className="px-5 py-3 text-right text-xs font-semibold text-zinc-900 dark:text-zinc-50">{fmt(totalB)}</td>
                    <td className={`px-5 py-3 text-right text-xs font-semibold ${diff > 0 ? "text-red-500" : diff < 0 ? "text-green-600" : "text-zinc-400"}`}>
                      {diff !== 0 ? `${diff > 0 ? "▲" : "▼"} ${fmt(Math.abs(diff))}` : "—"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
