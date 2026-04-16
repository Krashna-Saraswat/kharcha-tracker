import mongoose, { Schema, model, models } from "mongoose";
import type { Expense } from "@/types/expense";

type ExpenseDocument = Expense & mongoose.Document;

const ExpenseSchema = new Schema<ExpenseDocument>(
  {
    categoryId: { type: String, required: true },
    categoryLabel: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: String, required: true },
    isCash: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

// In development, clear the stale cached model so schema changes are picked up
// without needing a full server restart.
if (process.env.NODE_ENV === "development") {
  delete (models as Record<string, unknown>).Expense;
}

const ExpenseModel =
  (models.Expense as mongoose.Model<ExpenseDocument>) ||
  model<ExpenseDocument>("Expense", ExpenseSchema);

export default ExpenseModel;
