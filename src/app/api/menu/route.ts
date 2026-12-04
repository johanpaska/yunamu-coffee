import { NextRequest, NextResponse } from "next/server";
import { getDb, upsertMenuItem } from "@/lib/store";
import type { MenuItem } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({
    categories: db.categories,
    menuItems: db.menuItems,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<MenuItem>;
    const item = await upsertMenuItem(body);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan menu.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
