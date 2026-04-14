import mongoose, { Schema, model, models } from "mongoose";
import type { ActualExpense } from "@/types/actualExpense";

type ActualExpenseDocument = ActualExpense & mongoose.Document;

const ActualExpenseSchema = new Schema<ActualExpenseDocument>(
  {
    categoryId:    { type: String, required: true },
    categoryLabel: { type: String, required: true },
    amount:        { type: Number, required: true, min: 0 },
    date:          { type: String, required: true },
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

if (process.env.NODE_ENV === "development") {
  delete (models as Record<string, unknown>).ActualExpense;
}

const ActualExpenseModel =
  (models.ActualExpense as mongoose.Model<ActualExpenseDocument>) ||
  model<ActualExpenseDocument>("ActualExpense", ActualExpenseSchema);

export default ActualExpenseModel;
