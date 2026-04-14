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
import type { Expense }    from "@/types/expense";
import type { Income }     from "@/types/income";
import type { Settlement } from "@/types/settlement";
import { EXPENSE_CATEGORIES }               from "@/constants/categories";
import { INCOME_CATEGORIES, SETTLEMENT_SOURCES } from "@/constants/incomeCategories";

dayjs.extend(customParseFormat);

// ── helpers ───────────────────────────────────────────────────────────────────

const EXPENSE_FMTS = ["DD MMMM YYYY", "DD MMM YYYY"];
const INCOME_FMTS  = ["DD MMM YYYY"];

function toYM(str: string, fmts: string[]) {
  return dayjs(str, fmts).format("YYYY-MM");
}

const INR = (n: number) =>
  `₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 0 })}`;

const COLOR_A   = "#6366f1"; // indigo — Month A
const COLOR_B   = "#f59e0b"; // amber  — Month B

const PIE_COLORS = [
  "#6366f1","#f59e0b","#10b981","#ef4444","#3b82f6",
  "#8b5cf6","#f97316","#14b8a6","#ec4899","#84cc16",
  "#06b6d4","#f43f5e","#a855f7","#eab308","#22c55e",
  "#64748b","#0ea5e9","#d946ef","#fb923c","#4ade80",
];

const CARD_STYLE =
  "rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";
const TOOLTIP_STYLE = {
  contentStyle: { borderRadius: "0.5rem", border: "1px solid #e4e4e7", fontSize: "0.75rem" },
};

function monthLabel(ym: string) {
  return dayjs(ym + "-01").format("MMM YYYY");
}

// ── per-month computation ─────────────────────────────────────────────────────

type MonthStats = {
  expenses:         Expense[];
  totalExpense:     number;
  directIncome:     number;
  settlementIncome: number;
  actualIncome:     number;
  savings:          number;
  savingsRate:      number;
  expenseRate:      number;
  categoryTotals:   Record<string, number>;
  incomeBySource:   Record<string, number>;
  topExpCat:        string;
};

function compute(
  ym: string,
  expenses: Expense[],
  incomes: Income[],
  settlements: Settlement[]
): MonthStats {
  const exp = expenses.filter((e) => toYM(e.date, EXPENSE_FMTS) === ym);
  const inc = incomes.filter((i) => toYM(i.date, INCOME_FMTS) === ym);
  const set = settlements.filter((s) => toYM(s.toDate, INCOME_FMTS) === ym);

  const totalExpense = exp.reduce((s, e) => s + e.amount, 0);

  const directIncome = inc
    .filter((i) => !["zomato", "swiggy"].includes(i.categoryId))
    .reduce((s, i) => s + i.amount, 0);
  const settlementIncome = set.reduce((s, t) => s + t.receivedAmount, 0);
  const actualIncome     = directIncome + settlementIncome;
  const savings          = actualIncome - totalExpense;
  const savingsRate      = actualIncome > 0 ? (savings / actualIncome) * 100 : 0;
  const expenseRate      = actualIncome > 0 ? (totalExpense / actualIncome) * 100 : 0;

  const categoryTotals: Record<string, number> = {};
  for (const cat of EXPENSE_CATEGORIES) {
    categoryTotals[cat.id] = exp
      .filter((e) => e.categoryId === cat.id)
      .reduce((s, e) => s + e.amount, 0);
  }

  const incomeBySource: Record<string, number> = {};
  for (const src of SETTLEMENT_SOURCES) {
    incomeBySource[src.id] = set
      .filter((s) => s.source === src.id)
      .reduce((s, t) => s + t.receivedAmount, 0);
  }
  for (const cat of INCOME_CATEGORIES.filter(
    (c) => !["zomato", "swiggy"].includes(c.id)
  )) {
    incomeBySource[cat.id] = inc
      .filter((i) => i.categoryId === cat.id)
      .reduce((s, i) => s + i.amount, 0);
  }

  const topExpCat = (() => {
    const sorted = EXPENSE_CATEGORIES
      .map((c) => ({ label: c.label, amt: categoryTotals[c.id] ?? 0 }))
      .filter((c) => c.amt > 0)
      .sort((a, b) => b.amt - a.amt);
    return sorted[0]?.label ?? "—";
  })();

  return {
    expenses: exp, totalExpense,
    directIncome, settlementIncome, actualIncome,
    savings, savingsRate, expenseRate,
    categoryTotals, incomeBySource, topExpCat,
  };
}

// ── stat card ─────────────────────────────────────────────────────────────────

function StatCard({
  title, a, b,
}: {
  title: string;
  a: { label: string; value: string; color?: string };
  b: { label: string; value: string; color?: string };
}) {
  return (
    <div className={`${CARD_STYLE} p-5`}>
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
        {title}
      </p>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-indigo-400">{a.label}</span>
          <span className={`text-sm font-semibold truncate ${a.color ?? "text-indigo-600 dark:text-indigo-400"}`}>
            {a.value}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-amber-400">{b.label}</span>
          <span className={`text-sm font-semibold truncate ${b.color ?? "text-amber-600 dark:text-amber-400"}`}>
            {b.value}
          </span>
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className={`${CARD_STYLE} mt-6 px-6 py-6`}>
      <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">{title}</h2>
      {sub && <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{sub}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────────────────

export default function ComparePage() {
  const [expenses,    setExpenses]    = useState<Expense[]>([]);
  const [incomes,     setIncomes]     = useState<Income[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [fetchErr, setFetchErr] = useState("");

  // All months that have either expenses or income
  const [monthA, setMonthA] = useState("");
  const [monthB, setMonthB] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/expenses").then((r) => r.json()),
      fetch("/api/income").then((r) => r.json()),
      fetch("/api/settlements").then((r) => r.json()),
    ])
      .then(([exp, inc, set]) => {
        const expArr: Expense[]    = Array.isArray(exp) ? exp : [];
        const incArr: Income[]     = Array.isArray(inc) ? inc : [];
        const setArr: Settlement[] = Array.isArray(set) ? set : [];
        setExpenses(expArr);
        setIncomes(incArr);
        setSettlements(setArr);

        const monthsExp = expArr.map((e) => toYM(e.date, EXPENSE_FMTS));
        const monthsInc = incArr.map((i) => toYM(i.date, INCOME_FMTS));
        const all = [...new Set([...monthsExp, ...monthsInc])].sort().reverse();
        if (all[0]) setMonthA(all[0]);
        if (all[1]) setMonthB(all[1]);
      })
      .catch(() => setFetchErr("Failed to load data."))
      .finally(() => setLoading(false));
  }, []);

  const availableMonths = useMemo(() => {
    const mExp = expenses.map((e) => toYM(e.date, EXPENSE_FMTS));
    const mInc = incomes.map((i) => toYM(i.date, INCOME_FMTS));
    return [...new Set([...mExp, ...mInc])].sort().reverse();
  }, [expenses, incomes]);

  const dataA = useMemo(
    () => compute(monthA, expenses, incomes, settlements),
    [monthA, expenses, incomes, settlements]
  );
  const dataB = useMemo(
    () => compute(monthB, expenses, incomes, settlements),
    [monthB, expenses, incomes, settlements]
  );

  const labelA = monthA ? monthLabel(monthA) : "Month A";
  const labelB = monthB ? monthLabel(monthB) : "Month B";

  // ── chart datasets ────────────────────────────────────────────────────────

  // Overview: income / expense / savings
  const overviewData = [
    { name: "Income",   [labelA]: dataA.actualIncome,        [labelB]: dataB.actualIncome        },
    { name: "Expenses", [labelA]: dataA.totalExpense,         [labelB]: dataB.totalExpense         },
    { name: "Savings",  [labelA]: Math.max(0, dataA.savings), [labelB]: Math.max(0, dataB.savings) },
  ];

  // Income by source
  const incomeSrc = [
    ...SETTLEMENT_SOURCES,
    ...INCOME_CATEGORIES.filter((c) => !["zomato", "swiggy"].includes(c.id)),
  ]
    .map((s) => ({
      name:     s.label,
      [labelA]: dataA.incomeBySource[s.id] ?? 0,
      [labelB]: dataB.incomeBySource[s.id] ?? 0,
    }))
    .filter((d) => (d[labelA] as number) > 0 || (d[labelB] as number) > 0);

  // Category grouped bar
  const catBar = EXPENSE_CATEGORIES
    .map((cat) => ({
      name:     cat.label,
      [labelA]: dataA.categoryTotals[cat.id] ?? 0,
      [labelB]: dataB.categoryTotals[cat.id] ?? 0,
    }))
    .filter((d) => (d[labelA] as number) > 0 || (d[labelB] as number) > 0)
    .sort(
      (a, b) =>
        (b[labelA] as number) + (b[labelB] as number) -
        ((a[labelA] as number) + (a[labelB] as number))
    );

  // Horizontal category bar (sorted for readability)
  const catHBar = [...catBar].sort(
    (a, b) =>
      (b[labelA] as number) + (b[labelB] as number) -
      ((a[labelA] as number) + (a[labelB] as number))
  );

  // Daily trend
  function buildTrend(ym: string, data: Expense[]) {
    if (!ym) return [];
    const ref  = dayjs(ym + "-01");
    const days = ref.daysInMonth();
    return Array.from({ length: days }, (_, i) => {
      const d = ref.add(i, "day").format("YYYY-MM-DD");
      const sum = data
        .filter((e) => dayjs(e.date, EXPENSE_FMTS).format("YYYY-MM-DD") === d)
        .reduce((s, e) => s + e.amount, 0);
      return { day: i + 1, amount: sum || null };
    });
  }
  const trendA = useMemo(() => buildTrend(monthA, dataA.expenses), [monthA, dataA.expenses]);
  const trendB = useMemo(() => buildTrend(monthB, dataB.expenses), [monthB, dataB.expenses]);
  const trendMerged = useMemo(() => {
    const len = Math.max(trendA.length, trendB.length);
    return Array.from({ length: len }, (_, i) => ({
      day:      i + 1,
      [labelA]: trendA[i]?.amount ?? null,
      [labelB]: trendB[i]?.amount ?? null,
    }));
  }, [trendA, trendB, labelA, labelB]);

  // Pie
  const pieA = EXPENSE_CATEGORIES
    .map((c) => ({ name: c.label, value: dataA.categoryTotals[c.id] ?? 0 }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const pieB = EXPENSE_CATEGORIES
    .map((c) => ({ name: c.label, value: dataB.categoryTotals[c.id] ?? 0 }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  // Radar
  const radarData = EXPENSE_CATEGORIES
    .map((cat) => ({
      category: cat.label,
      [labelA]:  dataA.categoryTotals[cat.id] ?? 0,
      [labelB]:  dataB.categoryTotals[cat.id] ?? 0,
    }))
    .filter((d) => (d[labelA] as number) > 0 || (d[labelB] as number) > 0);

  // ── render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-400">
        Loading…
      </div>
    );
  }
  if (fetchErr) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-red-500">
        {fetchErr}
      </div>
    );
  }

  const ready = !!monthA && !!monthB;

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-12 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl">

        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Monthly Comparison
        </h1>
        <p className="mb-8 text-sm text-zinc-500 dark:text-zinc-400">
          Every cost tracked against income — select two months to compare.
        </p>

        {/* ── Month selectors ───────────────────────────────────────────────── */}
        <div className="mb-8 grid grid-cols-2 gap-4 sm:max-w-sm">
          {(
            [
              { key: "A", val: monthA, set: setMonthA, cls: "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200" },
              { key: "B", val: monthB, set: setMonthB, cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200" },
            ] as const
          ).map(({ key, val, set, cls }) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                Month {key}
              </label>
              <select
                value={val}
                onChange={(e) => set(e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-sm font-medium focus:outline-none ${cls}`}
              >
                <option value="">Select</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>{monthLabel(m)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {!ready && (
          <p className="mt-16 text-center text-sm text-zinc-400 dark:text-zinc-600">
            Select two months above to see the comparison.
          </p>
        )}

        {ready && (
          <>
            {/* ── Summary cards ─────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                title="Actual Income"
                a={{ label: labelA, value: INR(dataA.actualIncome) }}
                b={{ label: labelB, value: INR(dataB.actualIncome) }}
              />
              <StatCard
                title="Total Expenses"
                a={{ label: labelA, value: INR(dataA.totalExpense) }}
                b={{ label: labelB, value: INR(dataB.totalExpense) }}
              />
              <StatCard
                title="Savings"
                a={{
                  label: labelA, value: `${dataA.savings < 0 ? "−" : ""}${INR(dataA.savings)}`,
                  color: dataA.savings >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500",
                }}
                b={{
                  label: labelB, value: `${dataB.savings < 0 ? "−" : ""}${INR(dataB.savings)}`,
                  color: dataB.savings >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500",
                }}
              />
              <StatCard
                title="Expense Rate"
                a={{
                  label: labelA, value: `${dataA.expenseRate.toFixed(1)}%`,
                  color: dataA.expenseRate > 90 ? "text-red-500" : dataA.expenseRate > 70 ? "text-amber-600" : "text-indigo-600 dark:text-indigo-400",
                }}
                b={{
                  label: labelB, value: `${dataB.expenseRate.toFixed(1)}%`,
                  color: dataB.expenseRate > 90 ? "text-red-500" : dataB.expenseRate > 70 ? "text-amber-600" : "text-amber-600 dark:text-amber-400",
                }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                title="Top Expense"
                a={{ label: labelA, value: dataA.topExpCat }}
                b={{ label: labelB, value: dataB.topExpCat }}
              />
              <StatCard
                title="Direct Income"
                a={{ label: labelA, value: INR(dataA.directIncome) }}
                b={{ label: labelB, value: INR(dataB.directIncome) }}
              />
              <StatCard
                title="Settlement Income"
                a={{ label: labelA, value: INR(dataA.settlementIncome) }}
                b={{ label: labelB, value: INR(dataB.settlementIncome) }}
              />
              <StatCard
                title="Savings Rate"
                a={{
                  label: labelA, value: `${dataA.savingsRate.toFixed(1)}%`,
                  color: dataA.savingsRate >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500",
                }}
                b={{
                  label: labelB, value: `${dataB.savingsRate.toFixed(1)}%`,
                  color: dataB.savingsRate >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500",
                }}
              />
            </div>

            {/* ── Income vs Expenses vs Savings ─────────────────────────────── */}
            <ChartCard title="Income vs Expenses vs Savings">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={overviewData} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`}
                    tick={{ fontSize: 11, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                    width={60}
                  />
                  <Tooltip
                    formatter={(v, name) => [INR(Number(v)), name]}
                    {...TOOLTIP_STYLE}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(v) => <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>}
                  />
                  <Bar dataKey={labelA} fill={COLOR_A} radius={[4, 4, 0, 0]} maxBarSize={56} />
                  <Bar dataKey={labelB} fill={COLOR_B} radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* ── Income by Source ──────────────────────────────────────────── */}
            {incomeSrc.length > 0 && (
              <ChartCard
                title="Income by Source"
                sub="Zomato/Swiggy shows settled (received) amount, not gross sales"
              >
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={incomeSrc} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#71717a" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`}
                      tick={{ fontSize: 11, fill: "#71717a" }}
                      tickLine={false}
                      axisLine={false}
                      width={60}
                    />
                    <Tooltip formatter={(v, name) => [INR(Number(v)), name]} {...TOOLTIP_STYLE} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(v) => <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>}
                    />
                    <Bar dataKey={labelA} fill={COLOR_A} radius={[4, 4, 0, 0]} maxBarSize={48} />
                    <Bar dataKey={labelB} fill={COLOR_B} radius={[4, 4, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* ── Category grouped bar ──────────────────────────────────────── */}
            {catBar.length > 0 && (
              <ChartCard title="Expense by Category (Grouped)">
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart
                    data={catBar}
                    margin={{ top: 4, right: 8, left: 8, bottom: 60 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#71717a" }}
                      angle={-35}
                      textAnchor="end"
                      interval={0}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`}
                      tick={{ fontSize: 10, fill: "#71717a" }}
                      tickLine={false}
                      axisLine={false}
                      width={60}
                    />
                    <Tooltip formatter={(v, name) => [INR(Number(v)), name]} {...TOOLTIP_STYLE} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(v) => <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>}
                    />
                    <Bar dataKey={labelA} fill={COLOR_A} radius={[4, 4, 0, 0]} maxBarSize={32} />
                    <Bar dataKey={labelB} fill={COLOR_B} radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* ── Horizontal category bar ───────────────────────────────────── */}
            {catHBar.length > 0 && (
              <ChartCard title="Expense by Category (Horizontal)">
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(260, catHBar.length * 36)}
                >
                  <BarChart
                    data={catHBar}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 90, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`}
                      tick={{ fontSize: 10, fill: "#71717a" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#71717a" }}
                      tickLine={false}
                      axisLine={false}
                      width={86}
                    />
                    <Tooltip formatter={(v, name) => [INR(Number(v)), name]} {...TOOLTIP_STYLE} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(v) => <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>}
                    />
                    <Bar dataKey={labelA} fill={COLOR_A} radius={[0, 4, 4, 0]} maxBarSize={16} />
                    <Bar dataKey={labelB} fill={COLOR_B} radius={[0, 4, 4, 0]} maxBarSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* ── Daily spending trend ──────────────────────────────────────── */}
            <ChartCard title="Daily Spending Trend">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart
                  data={trendMerged}
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 10, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                    label={{ value: "Day of month", position: "insideBottomRight", offset: -4, fontSize: 10, fill: "#71717a" }}
                  />
                  <YAxis
                    tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`}
                    tick={{ fontSize: 10, fill: "#71717a" }}
                    tickLine={false}
                    axisLine={false}
                    width={60}
                  />
                  <Tooltip formatter={(v, name) => [INR(Number(v)), name]} {...TOOLTIP_STYLE} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(v) => <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>}
                  />
                  <Line dataKey={labelA} stroke={COLOR_A} strokeWidth={2} dot={false} connectNulls />
                  <Line dataKey={labelB} stroke={COLOR_B} strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* ── Expense pie charts ────────────────────────────────────────── */}
            {(pieA.length > 0 || pieB.length > 0) && (
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                {(
                  [
                    { label: labelA, data: pieA, total: dataA.totalExpense, income: dataA.actualIncome },
                    { label: labelB, data: pieB, total: dataB.totalExpense, income: dataB.actualIncome },
                  ] as const
                ).map(({ label, data, total, income }) => (
                  <div key={label} className={`${CARD_STYLE} px-6 py-6`}>
                    <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                      {label} — Expense Breakdown
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Total: {INR(total)}
                      {income > 0 && ` (${((total / income) * 100).toFixed(1)}% of income)`}
                    </p>
                    {data.length === 0 ? (
                      <p className="py-8 text-center text-xs text-zinc-400">No expenses</p>
                    ) : (
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie
                            data={data}
                            cx="50%"
                            cy="42%"
                            innerRadius={55}
                            outerRadius={88}
                            dataKey="value"
                            nameKey="name"
                            paddingAngle={2}
                            label={({ percent }) =>
                              (percent ?? 0) >= 0.05
                                ? `${((percent ?? 0) * 100).toFixed(0)}%`
                                : ""
                            }
                            labelLine={false}
                          >
                            {data.map((_, i) => (
                              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v) => INR(Number(v))}
                            {...TOOLTIP_STYLE}
                          />
                          <Legend
                            iconType="circle"
                            iconSize={7}
                            formatter={(v) => (
                              <span style={{ fontSize: "0.7rem", color: "#71717a" }}>{v}</span>
                            )}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* ── Radar chart ───────────────────────────────────────────────── */}
            {radarData.length > 0 && (
              <ChartCard title="Spending Profile" sub="Category shape across both months">
                <ResponsiveContainer width="100%" height={340}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={110}>
                    <PolarGrid stroke="#e4e4e7" />
                    <PolarAngleAxis dataKey="category" tick={{ fontSize: 10, fill: "#71717a" }} />
                    <Radar
                      name={labelA}
                      dataKey={labelA}
                      stroke={COLOR_A}
                      fill={COLOR_A}
                      fillOpacity={0.25}
                    />
                    <Radar
                      name={labelB}
                      dataKey={labelB}
                      stroke={COLOR_B}
                      fill={COLOR_B}
                      fillOpacity={0.2}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(v) => (
                        <span style={{ fontSize: "0.75rem", color: "#71717a" }}>{v}</span>
                      )}
                    />
                    <Tooltip formatter={(v, name) => [INR(Number(v)), name]} {...TOOLTIP_STYLE} />
                  </RadarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* ── Category breakdown table ──────────────────────────────────── */}
            {catBar.length > 0 && (
              <div className={`${CARD_STYLE} mt-6 overflow-hidden`}>
                <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
                  <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    Category Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                    % of income = that category&apos;s spend ÷ actual income for the month
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                        <th className="px-5 py-3 text-left text-xs font-medium text-zinc-500">Category</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-indigo-500">{labelA}</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-indigo-300">% Inc.</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-amber-500">{labelB}</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-amber-300">% Inc.</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-zinc-500">Δ Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {catBar.map((row, i) => {
                        const vA   = row[labelA] as number;
                        const vB   = row[labelB] as number;
                        const diff = vB - vA;
                        const pA   = dataA.actualIncome > 0 ? (vA / dataA.actualIncome) * 100 : 0;
                        const pB   = dataB.actualIncome > 0 ? (vB / dataB.actualIncome) * 100 : 0;
                        return (
                          <tr
                            key={row.name}
                            className={
                              i !== catBar.length - 1
                                ? "border-b border-zinc-50 dark:border-zinc-800"
                                : ""
                            }
                          >
                            <td className="px-5 py-3 text-zinc-700 dark:text-zinc-300">{row.name}</td>
                            <td className="px-5 py-3 text-right font-medium text-indigo-600 dark:text-indigo-400">
                              {vA > 0 ? INR(vA) : <span className="text-zinc-300 dark:text-zinc-600">—</span>}
                            </td>
                            <td className="px-5 py-3 text-right text-xs text-zinc-400">
                              {vA > 0 ? `${pA.toFixed(1)}%` : "—"}
                            </td>
                            <td className="px-5 py-3 text-right font-medium text-amber-600 dark:text-amber-400">
                              {vB > 0 ? INR(vB) : <span className="text-zinc-300 dark:text-zinc-600">—</span>}
                            </td>
                            <td className="px-5 py-3 text-right text-xs text-zinc-400">
                              {vB > 0 ? `${pB.toFixed(1)}%` : "—"}
                            </td>
                            <td
                              className={`px-5 py-3 text-right text-xs font-medium ${
                                diff > 0
                                  ? "text-red-500"
                                  : diff < 0
                                  ? "text-green-600 dark:text-green-400"
                                  : "text-zinc-400"
                              }`}
                            >
                              {diff === 0 ? "—" : `${diff > 0 ? "▲" : "▼"} ${INR(Math.abs(diff))}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50">
                        <td className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                          Total Expenses
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-indigo-600 dark:text-indigo-400">
                          {INR(dataA.totalExpense)}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-semibold text-zinc-500">
                          {dataA.expenseRate.toFixed(1)}%
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-amber-600 dark:text-amber-400">
                          {INR(dataB.totalExpense)}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-semibold text-zinc-500">
                          {dataB.expenseRate.toFixed(1)}%
                        </td>
                        <td
                          className={`px-5 py-3 text-right text-xs font-semibold ${
                            dataB.totalExpense > dataA.totalExpense
                              ? "text-red-500"
                              : dataB.totalExpense < dataA.totalExpense
                              ? "text-green-600 dark:text-green-400"
                              : "text-zinc-400"
                          }`}
                        >
                          {dataB.totalExpense === dataA.totalExpense
                            ? "—"
                            : `${dataB.totalExpense > dataA.totalExpense ? "▲" : "▼"} ${INR(Math.abs(dataB.totalExpense - dataA.totalExpense))}`}
                        </td>
                      </tr>
                      <tr className="border-t border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                        <td className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                          Actual Income
                        </td>
                        <td colSpan={2} className="px-5 py-3 text-right font-semibold text-indigo-600 dark:text-indigo-400">
                          {INR(dataA.actualIncome)}
                        </td>
                        <td colSpan={2} className="px-5 py-3 text-right font-semibold text-amber-600 dark:text-amber-400">
                          {INR(dataB.actualIncome)}
                        </td>
                        <td />
                      </tr>
                      <tr className="border-t border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/50">
                        <td className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                          Savings
                        </td>
                        <td
                          colSpan={2}
                          className={`px-5 py-3 text-right font-semibold ${
                            dataA.savings >= 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-red-500"
                          }`}
                        >
                          {dataA.savings < 0 ? "−" : ""}{INR(dataA.savings)}
                        </td>
                        <td
                          colSpan={2}
                          className={`px-5 py-3 text-right font-semibold ${
                            dataB.savings >= 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-red-500"
                          }`}
                        >
                          {dataB.savings < 0 ? "−" : ""}{INR(dataB.savings)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
