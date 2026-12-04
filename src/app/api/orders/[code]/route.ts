import { NextRequest, NextResponse } from "next/server";
import {
  confirmOrderPayment,
  findOrder,
  getDb,
  updateOrderItemStatus,
  updateOrderStatus,
} from "@/lib/store";
import type { ItemStatus, OrderStatus } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await findOrder(code);
  if (!order) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  const db = await getDb();
  const table = order.tableId
    ? db.tables.find((t) => t.id === order.tableId) || null
    : null;

  return NextResponse.json({
    order,
    settings: db.settings,
    tableToken: table?.qrToken || null,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as {
      action?: "confirm_payment" | "update_status" | "update_item_status";
      status?: OrderStatus;
      itemId?: string;
      itemStatus?: ItemStatus;
    };

    if (body.action === "confirm_payment") {
      const order = await confirmOrderPayment(code);
      return NextResponse.json({ order });
    }

    if (body.action === "update_item_status" && body.itemId && body.itemStatus) {
      const order = await updateOrderItemStatus(code, body.itemId, body.itemStatus);
      return NextResponse.json({ order });
    }

    if (body.status) {
      const order = await updateOrderStatus(code, body.status);
      return NextResponse.json({ order });
    }

    return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui pesanan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
