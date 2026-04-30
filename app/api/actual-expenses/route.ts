import connectDB from "@/lib/mongodb";
import ActualExpenseModel from "@/models/ActualExpense";
import { ActualExpenses } from "@/constants/categories";
import dayjs from "dayjs";

// GET /api/actual-expenses
export async function GET() {
  try {
    await connectDB();
    const expenses = await ActualExpenseModel.find().sort({ createdAt: -1 });
    return Response.json(expenses.map((e) => e.toJSON()));
  } catch (err) {
    console.error("[GET /api/actual-expenses]", err);
    return Response.json({ error: "Failed to fetch actual expenses" }, { status: 500 });
  }
}

// POST /api/actual-expenses
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { categoryId, amount, date } = body ?? {};

    const category = ActualExpenses.find((c) => c.id === categoryId);
    if (!category) {
      return Response.json({ error: "invalid categoryId" }, { status: 400 });
    }

    if (amount === undefined || isNaN(Number(amount)) || Number(amount) <= 0) {
      return Response.json({ error: "amount must be a positive number" }, { status: 400 });
    }

    if (!date || typeof date !== "string") {
      return Response.json({ error: "date is required" }, { status: 400 });
    }

    await connectDB();
    const expense = await ActualExpenseModel.create({
      categoryId:    category.id,
      categoryLabel: category.label,
      amount:        Number(amount),
      date,
    });

    return Response.json(expense.toJSON(), { status: 201 });
  } catch (err) {
    console.error("[POST /api/actual-expenses]", err);
    return Response.json({ error: "Failed to create actual expense" }, { status: 500 });
  }
}

// DELETE /api/actual-expenses?month=YYYY-MM
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return Response.json({ error: "month query param required (YYYY-MM)" }, { status: 400 });
    }

    // Dates are stored as "DD MMMM YYYY" — match by "MMMM YYYY" suffix
    const monthLabel = dayjs(month + "-01").format("MMMM YYYY"); // e.g. "March 2026"

    await connectDB();
    const result = await ActualExpenseModel.deleteMany({
      date: { $regex: monthLabel, $options: "i" },
    });

    return Response.json({ deleted: result.deletedCount });
  } catch (err) {
    console.error("[DELETE /api/actual-expenses]", err);
    return Response.json({ error: "Failed to clear expenses" }, { status: 500 });
  }
}
