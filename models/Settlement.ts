import mongoose, { Schema, model, models } from "mongoose";
import type { Settlement } from "@/types/settlement";

type SettlementDocument = Settlement & mongoose.Document;

const SettlementSchema = new Schema<SettlementDocument>(
  {
    source: { type: String, required: true },
    sourceLabel: { type: String, required: true },
    fromDate: { type: String, required: true },
    toDate: { type: String, required: true },
    receivedAmount: { type: Number, required: true, min: 0 },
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
  delete (models as Record<string, unknown>).Settlement;
}

const SettlementModel =
  (models.Settlement as mongoose.Model<SettlementDocument>) ||
  model<SettlementDocument>("Settlement", SettlementSchema);

export default SettlementModel;
