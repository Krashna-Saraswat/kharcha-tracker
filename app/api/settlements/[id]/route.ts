import connectDB from "@/lib/mongodb";
import SettlementModel from "@/models/Settlement";

// DELETE /api/settlements/:id
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectDB();
    const deleted = await SettlementModel.findByIdAndDelete(id);
    if (!deleted) {
      return Response.json({ error: "settlement not found" }, { status: 404 });
    }
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error("[DELETE /api/settlements/:id]", err);
    return Response.json({ error: "Failed to delete settlement" }, { status: 500 });
  }
}
