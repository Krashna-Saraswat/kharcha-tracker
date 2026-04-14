import mongoose, { Schema, model, models } from "mongoose";
import type { Income } from "@/types/income";

type IncomeDocument = Income & mongoose.Document;

const IncomeSchema = new Schema<IncomeDocument>(
  {
    categoryId: { type: String, required: true },
    categoryLabel: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: String, required: true },
    type: { type: String, enum: ["daily", "settlement"], default: "daily" },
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
  delete (models as Record<string, unknown>).Income;
}

const IncomeModel =
  (models.Income as mongoose.Model<IncomeDocument>) ||
  model<IncomeDocument>("Income", IncomeSchema);

export default IncomeModel;
