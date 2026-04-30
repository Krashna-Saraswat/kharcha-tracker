import connectDB from "@/lib/mongodb";
import ActualExpenseModel from "@/models/ActualExpense";
import { ActualExpenses } from "@/constants/categories";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { entries } = body ?? {};

    if (!Array.isArray(entries) || entries.length === 0) {
      return Response.json({ error: "entries must be a non-empty array" }, { status: 400 });
    }

    await connectDB();

    const results = { inserted: 0, updated: 0, skipped: 0 };

    for (const entry of entries) {
      const { categoryId, amount, date } = entry;

      const category = ActualExpenses.find((c) => c.id === categoryId);
      if (!category || !date || typeof date !== "string") {
        results.skipped++;
        continue;
      }

      const num = Number(amount);
      if (isNaN(num) || num <= 0) {
        results.skipped++;
        continue;
      }

      const existing = await ActualExpenseModel.findOne({ date, categoryId: category.id });
      if (existing) {
        await ActualExpenseModel.findByIdAndUpdate(existing._id, {
          amount: num,
          categoryLabel: category.label,
        });
        results.updated++;
      } else {
        await ActualExpenseModel.create({
          categoryId:    category.id,
          categoryLabel: category.label,
          amount:        num,
          date,
        });
        results.inserted++;
      }
    }

    return Response.json(results);
  } catch (err) {
    console.error("[POST /api/actual-expenses/import]", err);
    return Response.json({ error: "Failed to import actual expenses" }, { status: 500 });
  }
}
