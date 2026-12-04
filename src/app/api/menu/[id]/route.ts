import { NextRequest, NextResponse } from "next/server";
import { deleteMenuItem, upsertMenuItem } from "@/lib/store";
import type { MenuItem } from "@/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<MenuItem>;
    const item = await upsertMenuItem({ ...body, id });
    return NextResponse.json({ item });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui menu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await deleteMenuItem(id);
  return NextResponse.json({ ok: true });
}
