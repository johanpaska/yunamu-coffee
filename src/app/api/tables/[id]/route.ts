import { NextRequest, NextResponse } from "next/server";
import { updateTable } from "@/lib/store";
import type { DiningTable } from "@/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<
      Pick<DiningTable, "isActive" | "area" | "label">
    > & { regenerateToken?: boolean };
    const table = await updateTable(id, body);
    return NextResponse.json({ table });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui meja.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
