import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const db = await getDb();
  const token = request.nextUrl.searchParams.get("tableToken");

  const table = token
    ? db.tables.find((t) => t.qrToken === token) || null
    : null;

  return NextResponse.json({
    settings: db.settings,
    categories: db.categories,
    modifierGroups: db.modifierGroups,
    menuItems: db.menuItems,
    tables: db.tables,
    currentTable: table,
  });
}
