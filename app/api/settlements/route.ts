import connectDB from "@/lib/mongodb";
import SettlementModel from "@/models/Settlement";
import IncomeModel from "@/models/Income";
import { SETTLEMENT_SOURCES } from "@/constants/incomeCategories";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";

dayjs.extend(customParseFormat);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const DATE_FORMATS = ["DD MMM YYYY", "DD MMMM YYYY"];

function parseDate(str: string) {
  return dayjs(str, DATE_FORMATS);
}

// GET /api/settlements
// Returns each settlement enriched with totalSales (from daily income records) and cut.
export async function GET() {
  try {
    await connectDB();
    const settlements = await SettlementModel.find().sort({ createdAt: -1 });

    const enriched = await Promise.all(
      settlements.map(async (s) => {
        const from = parseDate(s.fromDate);
        const to   = parseDate(s.toDate);

        // Fetch all daily income entries for this platform
        const dailyRecords = await IncomeModel.find({ categoryId: s.source });

        const totalSales = dailyRecords
          .filter((i) => {
            const d = parseDate(i.date);
            return (
              d.isValid() &&
              (d.isSame(from, "day") || d.isAfter(from, "day")) &&
              (d.isSame(to,   "day") || d.isBefore(to,  "day"))
            );
          })
          .reduce((sum, i) => sum + i.amount, 0);

        return {
          ...s.toJSON(),
          totalSales,
          cut: totalSales - s.receivedAmount,
        };
      })
    );

    return Response.json(enriched);
  } catch (err) {
    console.error("[GET /api/settlements]", err);
    return Response.json({ error: "Failed to fetch settlements" }, { status: 500 });
  }
}

// POST /api/settlements
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { source, fromDate, toDate, receivedAmount } = body ?? {};

    const sourceEntry = SETTLEMENT_SOURCES.find((s) => s.id === source);
    if (!sourceEntry) {
      return Response.json({ error: "invalid source" }, { status: 400 });
    }

    if (!fromDate || typeof fromDate !== "string") {
      return Response.json({ error: "fromDate is required" }, { status: 400 });
    }

    if (!toDate || typeof toDate !== "string") {
      return Response.json({ error: "toDate is required" }, { status: 400 });
    }

    if (
      receivedAmount === undefined ||
      isNaN(Number(receivedAmount)) ||
      Number(receivedAmount) < 0
    ) {
      return Response.json(
        { error: "receivedAmount must be a non-negative number" },
        { status: 400 }
      );
    }

    await connectDB();

    // Compute totalSales for the new settlement right away
    const from = parseDate(fromDate as string);
    const to   = parseDate(toDate as string);
    const dailyRecords = await IncomeModel.find({ categoryId: sourceEntry.id });

    const totalSales = dailyRecords
      .filter((i) => {
        const d = parseDate(i.date);
        return (
          d.isValid() &&
          (d.isSame(from, "day") || d.isAfter(from, "day")) &&
          (d.isSame(to,   "day") || d.isBefore(to,  "day"))
        );
      })
      .reduce((sum, i) => sum + i.amount, 0);

    const settlement = await SettlementModel.create({
      source: sourceEntry.id,
      sourceLabel: sourceEntry.label,
      fromDate,
      toDate,
      receivedAmount: Number(receivedAmount),
    });

    return Response.json(
      {
        ...settlement.toJSON(),
        totalSales,
        cut: totalSales - Number(receivedAmount),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/settlements]", err);
    return Response.json({ error: "Failed to create settlement" }, { status: 500 });
  }
}
