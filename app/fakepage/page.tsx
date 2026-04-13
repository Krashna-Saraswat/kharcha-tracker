"use client";

import { useRef, useState } from "react";
import * as XLSX from "xlsx";

type CategoryTotal = {
  category: string;
  total: number;
};

export default function FakePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [totals, setTotals] = useState<CategoryTotal[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  function processFile(file: File) {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setError("Please upload a valid Excel file (.xlsx or .xls).");
      return;
    }

    setError("");
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        // sheet_to_json with header:1 gives us raw arrays — row[0] is the header row
        const raw = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
          header: 1,
          defval: null,
        });

        if (raw.length < 2) {
          setError("The sheet needs at least a header row and one data row.");
          return;
        }

        const headers = raw[0] as (string | null)[];
        const dataRows = raw.slice(1) as (string | number | null)[][];

        // Find which column indices to skip (Date / empty headers)
        const skipPattern = /^\s*$|^date$|^day$|^dt$|^s\.?no\.?$|^sr\.?$/i;

        // Build per-column totals
        const colTotals: CategoryTotal[] = [];

        headers.forEach((header, colIdx) => {
          if (!header || skipPattern.test(String(header))) return;

          let sum = 0;
          for (const row of dataRows) {
            const val = row[colIdx];
            const num = val !== null && val !== "" ? Number(val) : NaN;
            if (!isNaN(num)) sum += num;
          }

          colTotals.push({ category: String(header).trim(), total: sum });
        });

        // Sort largest first
        colTotals.sort((a, b) => b.total - a.total);

        const gt = colTotals.reduce((s, c) => s + c.total, 0);
        setTotals(colTotals);
        setRowCount(dataRows.filter((r) => r.some((c) => c !== null && c !== "")).length);
        setGrandTotal(gt);
      } catch {
        setError("Failed to parse the file. Please check the format.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  const maxTotal = totals.length > 0 ? totals[0].total : 1;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Excel Importer
        </h1>
        <p className="mb-8 text-sm text-zinc-500 dark:text-zinc-400">
          Each column is treated as a category. Amounts are summed across all rows. Date column is ignored.
        </p>

        {/* ── Drop zone ─────────────────────────────────────────────────── */}
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={[
            "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 transition-colors",
            dragging
              ? "border-zinc-500 bg-zinc-100 dark:bg-zinc-800"
              : "border-zinc-300 bg-white hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500",
          ].join(" ")}
        >
          <svg className="h-10 w-10 text-zinc-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
          </svg>
          <div className="text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {fileName || "Click or drag & drop your Excel file here"}
            </p>
            <p className="mt-1 text-xs text-zinc-400">.xlsx or .xls · columns = categories · rows = daily entries</p>
          </div>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
        </div>

        {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

        {/* ── Summary bar ───────────────────────────────────────────────── */}
        {totals.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-5 text-sm text-zinc-500 dark:text-zinc-400">
              <span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-50">{rowCount}</span> date rows
              </span>
              <span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-50">{totals.length}</span> categories
              </span>
            </div>
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Grand Total: ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}

        {/* ── Cards ─────────────────────────────────────────────────────── */}
        {totals.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {totals.map((item, i) => {
              const pct = maxTotal > 0 ? (item.total / maxTotal) * 100 : 0;
              const isTop = i === 0;

              return (
                <div
                  key={item.category}
                  className={[
                    "relative flex flex-col rounded-2xl border p-5 shadow-sm",
                    isTop
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-50 dark:text-zinc-900"
                      : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
                  ].join(" ")}
                >
                  {/* Rank */}
                  <span
                    className={[
                      "absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                      isTop
                        ? "bg-white/20 text-white dark:bg-black/10 dark:text-zinc-700"
                        : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500",
                    ].join(" ")}
                  >
                    {i + 1}
                  </span>

                  {/* Category name */}
                  <p
                    className={[
                      "mb-1 truncate pr-8 text-xs font-medium uppercase tracking-wide",
                      isTop ? "text-zinc-400 dark:text-zinc-500" : "text-zinc-400 dark:text-zinc-500",
                    ].join(" ")}
                  >
                    {item.category}
                  </p>

                  {/* Total amount */}
                  <p
                    className={[
                      "mb-4 text-xl font-semibold tracking-tight",
                      isTop ? "text-white dark:text-zinc-900" : "text-zinc-900 dark:text-zinc-50",
                    ].join(" ")}
                  >
                    ₹{item.total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </p>

                  {/* Progress bar */}
                  <div
                    className={[
                      "h-1.5 w-full overflow-hidden rounded-full",
                      isTop ? "bg-white/20 dark:bg-black/10" : "bg-zinc-100 dark:bg-zinc-800",
                    ].join(" ")}
                  >
                    <div
                      className={[
                        "h-full rounded-full",
                        isTop ? "bg-white dark:bg-zinc-800" : "bg-zinc-900 dark:bg-zinc-50",
                      ].join(" ")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* % of grand total */}
                  <p
                    className="mt-2 text-xs text-zinc-400 dark:text-zinc-500"
                  >
                    {grandTotal > 0 ? ((item.total / grandTotal) * 100).toFixed(1) : 0}% of total
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
