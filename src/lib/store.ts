import { EventEmitter } from "events";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type {
  DatabaseState,
  DiningTable,
  ItemStatus,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  SelectedModifier,
  StoreSettings,
} from "@/types";
import { createInitialSeed } from "./seed";

export interface RealtimeEvent {
  type:
    | "order:created"
    | "order:updated"
    | "menu:updated"
    | "table:updated"
    | "settings:updated";
  payload?: unknown;
  timestamp: string;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
}

const globalForStore = globalThis as unknown as {
  __yunamuEmitter?: EventEmitter;
  __yunamuMemDb?: DatabaseState;
};

export function getEventBus(): EventEmitter {
  if (!globalForStore.__yunamuEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForStore.__yunamuEmitter = emitter;
  }
  return globalForStore.__yunamuEmitter;
}

function broadcast(type: RealtimeEvent["type"], payload?: unknown): void {
  getEventBus().emit("event", {
    type,
    payload,
    timestamp: new Date().toISOString(),
  } satisfies RealtimeEvent);
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function getD1(): Promise<D1DatabaseLike | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as unknown as { DB?: D1DatabaseLike } | undefined;
    if (env?.DB) return env.DB;
  } catch {
    // Running outside Cloudflare Workers context (e.g., local next dev / build)
  }
  return null;
}

export async function getDb(): Promise<DatabaseState> {
  const d1 = await getD1();
  if (d1) {
    try {
      await d1
        .prepare(
          "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)"
        )
        .run();

      const row = await d1
        .prepare("SELECT data FROM app_state WHERE id = ?")
        .bind("main")
        .first<{ data: string }>();

      if (row?.data) {
        return JSON.parse(row.data) as DatabaseState;
      }

      const seed = createInitialSeed();
      await d1
        .prepare(
          "INSERT OR REPLACE INTO app_state (id, data, updated_at) VALUES (?, ?, ?)"
        )
        .bind("main", JSON.stringify(seed), new Date().toISOString())
        .run();
      return seed;
    } catch {
      // Fallback to in-memory seed if D1 call fails transiently
    }
  }

  // Local Node fallback (dev mode)
  if (globalForStore.__yunamuMemDb) {
    return globalForStore.__yunamuMemDb;
  }
  try {
    const fs = await import("fs");
    const path = await import("path");
    const dataDir = path.join(process.cwd(), "data");
    const dbPath = path.join(dataDir, "yunamu-db.json");
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseState;
      globalForStore.__yunamuMemDb = parsed;
      return parsed;
    }
    const seed = createInitialSeed();
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2), "utf-8");
    globalForStore.__yunamuMemDb = seed;
    return seed;
  } catch {
    const seed = createInitialSeed();
    globalForStore.__yunamuMemDb = seed;
    return seed;
  }
}

export async function saveDb(state: DatabaseState): Promise<void> {
  const d1 = await getD1();
  if (d1) {
    await d1
      .prepare(
        "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)"
      )
      .run();
    await d1
      .prepare(
        "INSERT OR REPLACE INTO app_state (id, data, updated_at) VALUES (?, ?, ?)"
      )
      .bind("main", JSON.stringify(state), new Date().toISOString())
      .run();
    return;
  }

  globalForStore.__yunamuMemDb = state;
  try {
    const fs = await import("fs");
    const path = await import("path");
    const dataDir = path.join(process.cwd(), "data");
    const dbPath = path.join(dataDir, "yunamu-db.json");
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf-8");
    fs.renameSync(tmpPath, dbPath);
  } catch {
    // Ignore filesystem errors on edge runtimes
  }
}

export interface CreateOrderInput {
  tableToken?: string | null;
  orderType: OrderType;
  customerName: string;
  customerWhatsapp?: string;
  paymentMethod: PaymentMethod;
  items: {
    menuItemId: string;
    quantity: number;
    selectedModifiers: { groupId: string; optionId: string }[];
    notes?: string;
  }[];
}

function buildSimulatedQrisPayload(orderCode: string, grandTotal: number): string {
  const amt = String(grandTotal);
  const checksum = randomHex(2).toUpperCase();
  return `00020101021226580014ID.YUNAMU.DEMO0115${orderCode}52045812530336054${String(
    amt.length
  ).padStart(2, "0")}${amt}5802ID5913YUNAMU COFFEE6007BANDUNG6304${checksum}`;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const db = await getDb();

  if (!db.settings.isOpen) {
    throw new Error("Maaf, pemesanan online sedang ditutup sementara.");
  }
  if (!input.customerName?.trim()) {
    throw new Error("Nama pemesan wajib diisi.");
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("Keranjang pesanan masih kosong.");
  }
  if (input.paymentMethod === "QRIS" && !db.settings.enableQrisPayment) {
    throw new Error("Pembayaran QRIS sedang tidak tersedia.");
  }
  if (input.paymentMethod === "CASH_COUNTER" && !db.settings.enableCashierPayment) {
    throw new Error("Opsi Bayar di Kasir sedang dinonaktifkan.");
  }

  let table: DiningTable | undefined;
  if (input.tableToken) {
    table = db.tables.find((t) => t.qrToken === input.tableToken && t.isActive);
  }
  if (input.orderType === "DINE_IN" && !table) {
    throw new Error("QR Meja tidak valid atau meja sedang nonaktif.");
  }

  const orderItems: OrderItem[] = [];
  let subtotal = 0;

  for (const reqItem of input.items) {
    const menu = db.menuItems.find((m) => m.id === reqItem.menuItemId);
    if (!menu) throw new Error("Menu tidak ditemukan.");
    if (!menu.isAvailable) {
      throw new Error(
        `Menu "${menu.name}" baru saja habis (Sold Out). Silakan hapus dari keranjang.`
      );
    }
    const qty = Math.max(1, Math.min(50, Math.floor(reqItem.quantity || 1)));

    const resolvedModifiers: SelectedModifier[] = [];
    let modifierSum = 0;

    for (const groupId of menu.modifierGroupIds) {
      const group = db.modifierGroups.find((g) => g.id === groupId);
      if (!group) continue;
      const chosenForGroup = (reqItem.selectedModifiers || []).filter(
        (m) => m.groupId === groupId
      );
      if (group.required && chosenForGroup.length === 0 && group.options.length > 0) {
        const firstOpt = group.options[0];
        resolvedModifiers.push({
          groupId: group.id,
          groupName: group.name,
          optionId: firstOpt.id,
          optionName: firstOpt.name,
          priceDelta: firstOpt.priceDelta,
        });
        modifierSum += firstOpt.priceDelta;
      } else {
        for (const chosen of chosenForGroup.slice(0, group.maxSelect)) {
          const opt = group.options.find((o) => o.id === chosen.optionId);
          if (opt) {
            resolvedModifiers.push({
              groupId: group.id,
              groupName: group.name,
              optionId: opt.id,
              optionName: opt.name,
              priceDelta: opt.priceDelta,
            });
            modifierSum += opt.priceDelta;
          }
        }
      }
    }

    const unitPrice = menu.basePrice + modifierSum;
    subtotal += unitPrice * qty;

    orderItems.push({
      id: `oi-${randomHex(4)}`,
      menuItemId: menu.id,
      name: menu.name,
      basePrice: menu.basePrice,
      unitPrice,
      quantity: qty,
      station: menu.station,
      itemStatus: "QUEUED",
      modifiers: resolvedModifiers,
      notes: (reqItem.notes || "").trim().slice(0, 120),
    });
  }

  const taxRatePercent = db.settings.taxRatePercent;
  const serviceRatePercent = db.settings.serviceChargePercent;
  const taxAmount = Math.round((subtotal * taxRatePercent) / 100);
  const serviceAmount = Math.round((subtotal * serviceRatePercent) / 100);
  const grandTotal = subtotal + taxAmount + serviceAmount;

  db.orderSequence += 1;
  const orderCode = `YNM-${String(db.orderSequence).padStart(3, "0")}`;
  const nowIso = new Date().toISOString();
  const expiresAt =
    input.paymentMethod === "QRIS"
      ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
      : null;

  const newOrder: Order = {
    id: `ord-${randomHex(5)}`,
    orderCode,
    tableId: table ? table.id : null,
    tableLabel: table ? table.label : "Takeaway",
    areaName: table ? table.area : "Counter",
    customerName: input.customerName.trim().slice(0, 60),
    customerWhatsapp: (input.customerWhatsapp || "").trim().slice(0, 20),
    orderType: input.orderType,
    status: "PENDING_PAYMENT",
    paymentMethod: input.paymentMethod,
    paymentStatus: "PENDING",
    qrisPayload:
      input.paymentMethod === "QRIS"
        ? buildSimulatedQrisPayload(orderCode, grandTotal)
        : null,
    expiresAt,
    paidAt: null,
    subtotal,
    taxRatePercent,
    taxAmount,
    serviceRatePercent,
    serviceAmount,
    grandTotal,
    items: orderItems,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.orders.unshift(newOrder);
  await saveDb(db);
  broadcast("order:created", { orderCode: newOrder.orderCode, id: newOrder.id });
  return newOrder;
}

export async function findOrder(idOrCode: string): Promise<Order | undefined> {
  const db = await getDb();
  return db.orders.find(
    (o) =>
      o.id === idOrCode ||
      o.orderCode.toLowerCase() === idOrCode.toLowerCase()
  );
}

export async function confirmOrderPayment(idOrCode: string): Promise<Order> {
  const db = await getDb();
  const order = db.orders.find(
    (o) =>
      o.id === idOrCode ||
      o.orderCode.toLowerCase() === idOrCode.toLowerCase()
  );
  if (!order) throw new Error("Pesanan tidak ditemukan.");
  if (order.status === "CANCELLED") throw new Error("Pesanan sudah dibatalkan.");

  const nowIso = new Date().toISOString();
  order.paymentStatus = "PAID";
  if (order.status === "PENDING_PAYMENT") {
    order.status = "PAID";
  }
  order.paidAt = order.paidAt || nowIso;
  order.updatedAt = nowIso;

  await saveDb(db);
  broadcast("order:updated", {
    orderCode: order.orderCode,
    id: order.id,
    status: order.status,
    justPaid: true,
  });
  return order;
}

export async function updateOrderStatus(
  idOrCode: string,
  nextStatus: OrderStatus
): Promise<Order> {
  const db = await getDb();
  const order = db.orders.find(
    (o) =>
      o.id === idOrCode ||
      o.orderCode.toLowerCase() === idOrCode.toLowerCase()
  );
  if (!order) throw new Error("Pesanan tidak ditemukan.");

  const nowIso = new Date().toISOString();
  order.status = nextStatus;

  if (nextStatus === "PAID") {
    order.paymentStatus = "PAID";
    order.paidAt = order.paidAt || nowIso;
  } else if (nextStatus === "PREPARING") {
    order.items.forEach((item) => {
      if (item.itemStatus === "QUEUED") item.itemStatus = "PREPARING";
    });
  } else if (nextStatus === "READY_TO_SERVE") {
    order.items.forEach((item) => {
      if (item.itemStatus !== "SERVED") item.itemStatus = "READY";
    });
  } else if (nextStatus === "COMPLETED") {
    order.items.forEach((item) => {
      item.itemStatus = "SERVED";
    });
  } else if (nextStatus === "CANCELLED") {
    if (order.paymentStatus === "PENDING") {
      order.paymentStatus = "CANCELLED";
    }
  }

  order.updatedAt = nowIso;
  await saveDb(db);
  broadcast("order:updated", {
    orderCode: order.orderCode,
    id: order.id,
    status: order.status,
  });
  return order;
}

export async function updateOrderItemStatus(
  idOrCode: string,
  itemId: string,
  itemStatus: ItemStatus
): Promise<Order> {
  const db = await getDb();
  const order = db.orders.find(
    (o) =>
      o.id === idOrCode ||
      o.orderCode.toLowerCase() === idOrCode.toLowerCase()
  );
  if (!order) throw new Error("Pesanan tidak ditemukan.");

  const item = order.items.find((i) => i.id === itemId);
  if (!item) throw new Error("Item pesanan tidak ditemukan.");

  item.itemStatus = itemStatus;

  if (order.status !== "CANCELLED" && order.status !== "PENDING_PAYMENT") {
    const allServed = order.items.every((i) => i.itemStatus === "SERVED");
    const allReadyOrServed = order.items.every(
      (i) => i.itemStatus === "READY" || i.itemStatus === "SERVED"
    );
    const anyPreparingOrDone = order.items.some((i) => i.itemStatus !== "QUEUED");

    if (allServed) {
      order.status = "COMPLETED";
    } else if (allReadyOrServed) {
      order.status = "READY_TO_SERVE";
    } else if (anyPreparingOrDone) {
      order.status = "PREPARING";
    }
  }

  order.updatedAt = new Date().toISOString();
  await saveDb(db);
  broadcast("order:updated", {
    orderCode: order.orderCode,
    id: order.id,
    status: order.status,
  });
  return order;
}

export async function upsertMenuItem(
  item: Partial<MenuItem> & { id?: string }
): Promise<MenuItem> {
  const db = await getDb();
  if (item.id) {
    const existing = db.menuItems.find((m) => m.id === item.id);
    if (!existing) throw new Error("Menu tidak ditemukan.");
    Object.assign(existing, {
      ...(item.name !== undefined ? { name: item.name.trim() } : {}),
      ...(item.description !== undefined ? { description: item.description.trim() } : {}),
      ...(item.basePrice !== undefined ? { basePrice: Math.max(0, Number(item.basePrice)) } : {}),
      ...(item.categoryId !== undefined ? { categoryId: item.categoryId } : {}),
      ...(item.station !== undefined ? { station: item.station } : {}),
      ...(item.isSignature !== undefined ? { isSignature: Boolean(item.isSignature) } : {}),
      ...(item.isSpicy !== undefined ? { isSpicy: Boolean(item.isSpicy) } : {}),
      ...(item.isAvailable !== undefined ? { isAvailable: Boolean(item.isAvailable) } : {}),
      ...(item.priceDisplayNote !== undefined ? { priceDisplayNote: item.priceDisplayNote } : {}),
      ...(item.imageUrl !== undefined ? { imageUrl: item.imageUrl } : {}),
    });
    if (item.categoryId) {
      const cat = db.categories.find((c) => c.id === item.categoryId);
      if (cat) existing.station = cat.station;
    }
    await saveDb(db);
    broadcast("menu:updated", { id: existing.id });
    return existing;
  }

  const cat = db.categories.find((c) => c.id === item.categoryId) || db.categories[0];
  const created: MenuItem = {
    id: `menu-${randomHex(4)}`,
    categoryId: cat.id,
    name: (item.name || "Menu Baru").trim(),
    description: (item.description || "Menu spesial Yunamu Coffee.").trim(),
    basePrice: Math.max(0, Number(item.basePrice || 20000)),
    station: cat.station,
    isSignature: Boolean(item.isSignature),
    isSpicy: Boolean(item.isSpicy),
    isAvailable: item.isAvailable ?? true,
    modifierGroupIds:
      cat.station === "BAR"
        ? ["mod-temp", "mod-sugar", "mod-ice"]
        : ["mod-spicy"],
    imageUrl: item.imageUrl || undefined,
  };
  db.menuItems.push(created);
  await saveDb(db);
  broadcast("menu:updated", { id: created.id });
  return created;
}

export async function deleteMenuItem(id: string): Promise<void> {
  const db = await getDb();
  db.menuItems = db.menuItems.filter((m) => m.id !== id);
  await saveDb(db);
  broadcast("menu:updated", { id, deleted: true });
}

export async function createTable(input: {
  number: string;
  area: DiningTable["area"];
}): Promise<DiningTable> {
  const db = await getDb();
  const num = input.number.trim().padStart(2, "0");
  const token = `t${num}-${randomHex(3)}`;
  const table: DiningTable = {
    id: `tbl-${randomHex(3)}`,
    number: num,
    label: `Meja ${num}`,
    area: input.area || "Indoor",
    qrToken: token,
    isActive: true,
  };
  db.tables.push(table);
  await saveDb(db);
  broadcast("table:updated", { id: table.id });
  return table;
}

export async function updateTable(
  id: string,
  patch: Partial<Pick<DiningTable, "isActive" | "area" | "label">> & {
    regenerateToken?: boolean;
  }
): Promise<DiningTable> {
  const db = await getDb();
  const table = db.tables.find((t) => t.id === id);
  if (!table) throw new Error("Meja tidak ditemukan.");

  if (patch.isActive !== undefined) table.isActive = patch.isActive;
  if (patch.area !== undefined) table.area = patch.area;
  if (patch.label !== undefined) table.label = patch.label;
  if (patch.regenerateToken) {
    table.qrToken = `t${table.number}-${randomHex(3)}`;
  }
  await saveDb(db);
  broadcast("table:updated", { id: table.id });
  return table;
}

export async function updateSettings(
  patch: Partial<StoreSettings>
): Promise<StoreSettings> {
  const db = await getDb();
  Object.assign(db.settings, patch);
  await saveDb(db);
  broadcast("settings:updated", db.settings);
  return db.settings;
}
