import connectDB from "@/lib/mongodb";
import ExpenseModel from "@/models/Expense";
import { EXPENSE_CATEGORIES } from "@/constants/categories";

// GET /api/expenses
export async function GET() {
  try {
    await connectDB();
    const expenses = await ExpenseModel.find().sort({ createdAt: -1 });
    return Response.json(expenses.map((e) => e.toJSON()));
  } catch (err) {
    console.error("[GET /api/expenses]", err);
    return Response.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

// POST /api/expenses
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { categoryId, amount, date, isCash } = body ?? {};

    const category = EXPENSE_CATEGORIES.find((c) => c.id === categoryId);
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
    const expense = await ExpenseModel.create({
      categoryId: category.id,
      categoryLabel: category.label,
      amount: Number(amount),
      date,
      isCash: Boolean(isCash),
    });

    return Response.json(expense.toJSON(), { status: 201 });
  } catch (err) {
    console.error("[POST /api/expenses]", err);
    return Response.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
