import connectDB from "@/lib/mongodb";
import ExpenseModel from "@/models/Expense";
import { EXPENSE_CATEGORIES } from "@/constants/categories";

// GET /api/expenses/:id
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectDB();
    const expense = await ExpenseModel.findById(id);
    if (!expense) {
      return Response.json({ error: "expense not found" }, { status: 404 });
    }
    return Response.json(expense.toJSON());
  } catch (err) {
    console.error("[GET /api/expenses/:id]", err);
    return Response.json({ error: "Failed to fetch expense" }, { status: 500 });
  }
}

// PUT /api/expenses/:id — full replace
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
    const updated = await ExpenseModel.findByIdAndUpdate(
      id,
      { categoryId: category.id, categoryLabel: category.label, amount: Number(amount), date, isCash: Boolean(isCash) },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return Response.json({ error: "expense not found" }, { status: 404 });
    }

    return Response.json(updated.toJSON());
  } catch (err) {
    console.error("[PUT /api/expenses/:id]", err);
    return Response.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

// PATCH /api/expenses/:id — partial update
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const patch: Record<string, unknown> = {};

    if (body.categoryId !== undefined) {
      const category = EXPENSE_CATEGORIES.find((c) => c.id === body.categoryId);
      if (!category) {
        return Response.json({ error: "invalid categoryId" }, { status: 400 });
      }
      patch.categoryId = category.id;
      patch.categoryLabel = category.label;
    }

    if (body.amount !== undefined) {
      if (isNaN(Number(body.amount)) || Number(body.amount) <= 0) {
        return Response.json({ error: "amount must be a positive number" }, { status: 400 });
      }
      patch.amount = Number(body.amount);
    }

    if (body.date !== undefined) {
      if (typeof body.date !== "string") {
        return Response.json({ error: "date must be a string" }, { status: 400 });
      }
      patch.date = body.date;
    }

    if (body.isCash !== undefined) {
      patch.isCash = Boolean(body.isCash);
    }

    await connectDB();
    const updated = await ExpenseModel.findByIdAndUpdate(id, patch, { new: true, runValidators: true });

    if (!updated) {
      return Response.json({ error: "expense not found" }, { status: 404 });
    }

    return Response.json(updated.toJSON());
  } catch (err) {
    console.error("[PATCH /api/expenses/:id]", err);
    return Response.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

// DELETE /api/expenses/:id
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectDB();
    const deleted = await ExpenseModel.findByIdAndDelete(id);
    if (!deleted) {
      return Response.json({ error: "expense not found" }, { status: 404 });
    }
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error("[DELETE /api/expenses/:id]", err);
    return Response.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
