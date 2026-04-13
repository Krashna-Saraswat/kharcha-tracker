import connectDB from "@/lib/mongodb";
import IncomeModel from "@/models/Income";
import { INCOME_CATEGORIES } from "@/constants/incomeCategories";

// GET /api/income
export async function GET() {
  try {
    await connectDB();
    const income = await IncomeModel.find().sort({ createdAt: -1 });
    return Response.json(income.map((i) => i.toJSON()));
  } catch (err) {
    console.error("[GET /api/income]", err);
    return Response.json({ error: "Failed to fetch income" }, { status: 500 });
  }
}

// POST /api/income
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { categoryId, amount, date } = body ?? {};

    const category = INCOME_CATEGORIES.find((c) => c.id === categoryId);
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
    const income = await IncomeModel.create({
      categoryId: category.id,
      categoryLabel: category.label,
      amount: Number(amount),
      date,
    });

    return Response.json(income.toJSON(), { status: 201 });
  } catch (err) {
    console.error("[POST /api/income]", err);
    return Response.json({ error: "Failed to create income" }, { status: 500 });
  }
}
