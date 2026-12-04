"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type {
  Category,
  DiningTable,
  ItemStatus,
  MenuItem,
  Order,
  OrderStatus,
  Station,
  StoreSettings,
} from "@/types";
import {
  formatDateTimeID,
  formatElapsed,
  formatRupiah,
  getElapsedMinutes,
  playOrderBell,
} from "@/lib/format";
import { YunamuLogo } from "./YunamuLogo";
import { DigitalReceipt } from "./DigitalReceipt";
import { QrTableCard } from "./QrTableCard";
import { getItemImageSrc } from "./MenuProductVisual";
import {
  IconBag,
  IconCheck,
  IconClock,
  IconClose,
  IconCounter,
  IconPlus,
  IconQr,
  IconReceipt,
  IconSearch,
} from "./YunamuIcons";

type AdminTab = "orders" | "menu" | "tables" | "reports" | "settings";
type StationFilter = "ALL" | Station;

export function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [stationFilter, setStationFilter] = useState<StationFilter>("ALL");
  const [orderView, setOrderView] = useState<"BOARD" | "HISTORY">("BOARD");
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [toast, setToast] = useState<string | null>(null);

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const [menuSearch, setMenuSearch] = useState("");
  const [menuCatFilter, setMenuCatFilter] = useState("all");
  const [editingMenu, setEditingMenu] = useState<Partial<MenuItem> | null>(null);
  const [savingMenu, setSavingMenu] = useState(false);

  const [newTableNum, setNewTableNum] = useState("");
  const [newTableArea, setNewTableArea] = useState<DiningTable["area"]>("Indoor");

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const knownOrderMapRef = useRef<Map<string, string>>(new Map());
  const initializedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchOrdersOnly = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) return;
      const ord = (await res.json()) as { orders: Order[]; settings: StoreSettings };
      const incoming = ord.orders;

      if (initializedRef.current) {
        let shouldBell = false;
        let bellMsg = "";
        for (const o of incoming) {
          const prevStatus = knownOrderMapRef.current.get(o.id);
          if (!prevStatus) {
            shouldBell = true;
            bellMsg = `Pesanan baru masuk: #${o.orderCode} (${o.tableLabel})`;
            break;
          }
          if (prevStatus === "PENDING_PAYMENT" && o.status === "PAID") {
            shouldBell = true;
            bellMsg = `Pembayaran lunas: #${o.orderCode} (${o.tableLabel})`;
            break;
          }
        }
        if (shouldBell) {
          if (soundEnabled) playOrderBell();
          showToast(bellMsg);
        }
      }

      const nextMap = new Map<string, string>();
      incoming.forEach((o) => nextMap.set(o.id, o.status));
      knownOrderMapRef.current = nextMap;
      initializedRef.current = true;

      setOrders(incoming);
      if (ord.settings) setSettings(ord.settings);
    } catch {
      // ignore transient network errors
    }
  }, [soundEnabled, showToast]);

  const fetchAll = useCallback(async () => {
    try {
      const [bootRes, ordersRes] = await Promise.all([
        fetch("/api/bootstrap", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
      ]);
      if (bootRes.ok) {
        const boot = await bootRes.json();
        setCategories(boot.categories);
        setMenuItems(boot.menuItems);
        setTables(boot.tables);
        setSettings(boot.settings);
        setSettingsDraft(boot.settings);
      }
      if (ordersRes.ok) {
        const ord = (await ordersRes.json()) as { orders: Order[] };
        const nextMap = new Map<string, string>();
        ord.orders.forEach((o) => nextMap.set(o.id, o.status));
        knownOrderMapRef.current = nextMap;
        initializedRef.current = true;
        setOrders(ord.orders);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // 3-second serverless-safe live sync (works seamlessly on Cloudflare Workers + D1!)
  useEffect(() => {
    const poll = setInterval(() => {
      fetchOrdersOnly();
      setNowMs(Date.now());
    }, 3500);
    return () => clearInterval(poll);
  }, [fetchOrdersOnly]);

  const handleConfirmPayment = async (order: Order) => {
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm_payment" }),
    });
    if (res.ok) {
      showToast(`#${order.orderCode} dikonfirmasi lunas.`);
      fetchOrdersOnly();
    }
  };

  const handleUpdateOrderStatus = async (order: Order, status: OrderStatus) => {
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", status }),
    });
    if (res.ok) {
      showToast(`#${order.orderCode} diperbarui.`);
      fetchOrdersOnly();
    }
  };

  const handleCycleItemStatus = async (
    order: Order,
    itemId: string,
    currentStatus: ItemStatus
  ) => {
    if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") return;
    const nextMap: Record<ItemStatus, ItemStatus> = {
      QUEUED: "PREPARING",
      PREPARING: "READY",
      READY: "SERVED",
      SERVED: "QUEUED",
    };
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_item_status",
        itemId,
        itemStatus: nextMap[currentStatus],
      }),
    });
    if (res.ok) fetchOrdersOnly();
  };

  const handleToggleMenuStock = async (item: MenuItem) => {
    const res = await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      showToast(`${item.name}: ${!item.isAvailable ? "Tersedia" : "Habis"}`);
      fetchAll();
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMenu?.name?.trim()) return;
    setSavingMenu(true);
    try {
      const isEdit = Boolean(editingMenu.id);
      const url = isEdit ? `/api/menu/${editingMenu.id}` : "/api/menu";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingMenu),
      });
      if (res.ok) {
        showToast(isEdit ? "Menu diperbarui." : "Menu ditambahkan.");
        setEditingMenu(null);
        fetchAll();
      }
    } finally {
      setSavingMenu(false);
    }
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    if (!confirm(`Hapus menu "${item.name}"?`)) return;
    const res = await fetch(`/api/menu/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`"${item.name}" dihapus.`);
      fetchAll();
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNum.trim()) return;
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number: newTableNum.trim(), area: newTableArea }),
    });
    if (res.ok) {
      setNewTableNum("");
      showToast("Meja baru dibuat.");
      fetchAll();
    }
  };

  const handleToggleTable = async (table: DiningTable) => {
    await fetch(`/api/tables/${table.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !table.isActive }),
    });
    fetchAll();
  };

  const handleRegenerateToken = async (table: DiningTable) => {
    if (!confirm(`Buat token QR baru untuk ${table.label}?`)) return;
    await fetch(`/api/tables/${table.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerateToken: true }),
    });
    showToast(`Token QR ${table.label} diperbarui.`);
    fetchAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsDraft),
      });
      if (res.ok) {
        showToast("Pengaturan tersimpan.");
        fetchAll();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const stationMatches = useCallback(
    (order: Order) => {
      if (stationFilter === "ALL") return true;
      if (order.status === "PENDING_PAYMENT") return false;
      return order.items.some((i) => i.station === stationFilter);
    },
    [stationFilter]
  );

  const lanes = useMemo(() => {
    const incoming = orders.filter(
      (o) =>
        (o.status === "PENDING_PAYMENT" || o.status === "PAID") &&
        stationMatches(o)
    );
    const preparing = orders.filter(
      (o) => o.status === "PREPARING" && stationMatches(o)
    );
    const ready = orders.filter(
      (o) => o.status === "READY_TO_SERVE" && stationMatches(o)
    );
    const history = orders.filter(
      (o) => o.status === "COMPLETED" || o.status === "CANCELLED"
    );
    return { incoming, preparing, ready, history };
  }, [orders, stationMatches]);

  const activeCount =
    lanes.incoming.length + lanes.preparing.length + lanes.ready.length;

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menuItems.filter((m) => {
      if (menuCatFilter !== "all" && m.categoryId !== menuCatFilter) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuItems, menuSearch, menuCatFilter]);

  const analytics = useMemo(() => {
    const paidOrders = orders.filter(
      (o) => o.paymentStatus === "PAID" && o.status !== "CANCELLED"
    );
    const totalRevenue = paidOrders.reduce((s, o) => s + o.grandTotal, 0);
    const totalTax = paidOrders.reduce((s, o) => s + o.taxAmount, 0);
    const avgOrder =
      paidOrders.length > 0 ? Math.round(totalRevenue / paidOrders.length) : 0;

    const qrisCount = paidOrders.filter((o) => o.paymentMethod === "QRIS").length;
    const cashCount = paidOrders.filter(
      (o) => o.paymentMethod === "CASH_COUNTER"
    ).length;

    const itemTallies = new Map<
      string,
      { name: string; qty: number; revenue: number; station: Station }
    >();
    let barRevenue = 0;
    let kitchenRevenue = 0;

    paidOrders.forEach((o) => {
      o.items.forEach((i) => {
        const lineRev = i.unitPrice * i.quantity;
        if (i.station === "BAR") barRevenue += lineRev;
        else kitchenRevenue += lineRev;
        const existing = itemTallies.get(i.name);
        if (existing) {
          existing.qty += i.quantity;
          existing.revenue += lineRev;
        } else {
          itemTallies.set(i.name, {
            name: i.name,
            qty: i.quantity,
            revenue: lineRev,
            station: i.station,
          });
        }
      });
    });

    const topItems = Array.from(itemTallies.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);

    return {
      paidOrders,
      totalRevenue,
      totalTax,
      avgOrder,
      qrisCount,
      cashCount,
      barRevenue,
      kitchenRevenue,
      topItems,
    };
  }, [orders]);

  const handleExportCsv = () => {
    const header = [
      "Order Code",
      "Waktu",
      "Meja",
      "Pelanggan",
      "Metode",
      "Status",
      "Subtotal",
      "PB1",
      "Total",
    ];
    const rows = analytics.paidOrders.map((o) => [
      o.orderCode,
      formatDateTimeID(o.createdAt),
      `${o.tableLabel} (${o.areaName})`,
      `"${o.customerName}"`,
      o.paymentMethod,
      o.status,
      o.subtotal,
      o.taxAmount,
      o.grandTotal,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Laporan-Yunamu-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const navItems: {
    id: AdminTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: "orders", label: "Pesanan & KDS", Icon: IconReceipt, count: activeCount },
    { id: "menu", label: "Menu & Stok", Icon: IconBag, count: menuItems.length },
    { id: "tables", label: "Meja & QR", Icon: IconQr, count: tables.length },
    { id: "reports", label: "Laporan", Icon: IconClock },
    { id: "settings", label: "Pengaturan", Icon: IconCounter },
  ];

  const renderOrderTicket = (order: Order) => {
    const elapsedMins = getElapsedMinutes(order.createdAt, nowMs);
    const isUrgent = elapsedMins >= 15;
    const filteredItems =
      stationFilter === "ALL"
        ? order.items
        : order.items.filter((i) => i.station === stationFilter);

    return (
      <article
        key={order.id}
        className="rounded-2xl border border-[#E6DDD4] bg-white p-4 shadow-[0_1px_3px_rgba(19,32,51,0.04)] transition hover:border-copper/60"
      >
        {/* Ticket Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold tracking-[-0.02em] text-navy">
                {order.tableLabel}
              </span>
              <span className="font-mono text-xs text-slatebrand">
                #{order.orderCode}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slatebrand">
              {order.customerName} · {order.areaName}
            </p>
          </div>

          <div className="text-right">
            <span
              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                order.paymentMethod === "QRIS"
                  ? "bg-taupe-tint text-navy"
                  : "bg-[#C98A2E]/15 text-[#9A6313]"
              }`}
            >
              {order.paymentMethod === "QRIS" ? "QRIS" : "Bayar Kasir"}
            </span>
            <p
              className={`mt-1 font-mono text-[11px] tabular-nums ${
                isUrgent ? "font-semibold text-[#A63D2F]" : "text-slatebrand"
              }`}
            >
              {formatElapsed(order.createdAt, nowMs)}
            </p>
          </div>
        </div>

        {/* Itemized Checklist */}
        <div className="mt-3.5 divide-y divide-[#EFE8E1] border-y border-[#EFE8E1]">
          {filteredItems.map((item) => {
            const isDone = item.itemStatus === "READY" || item.itemStatus === "SERVED";
            return (
              <button
                key={item.id}
                type="button"
                disabled={order.status === "PENDING_PAYMENT"}
                onClick={() => handleCycleItemStatus(order, item.id, item.itemStatus)}
                className="flex w-full items-start gap-2.5 py-2.5 text-left transition hover:bg-ivory/50 disabled:cursor-default"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                    isDone
                      ? "border-copper bg-copper text-white"
                      : item.itemStatus === "PREPARING"
                      ? "border-copper/60 bg-copper/15"
                      : "border-taupe bg-white"
                  }`}
                >
                  {isDone && <IconCheck className="h-2.5 w-2.5" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={`text-[13px] font-medium ${
                        item.itemStatus === "SERVED"
                          ? "text-slatebrand line-through"
                          : "text-charcoal"
                      }`}
                    >
                      <span className="mr-1 font-mono text-xs font-semibold text-copper-dark">
                        {item.quantity}×
                      </span>
                      {item.name}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-slatebrand">
                      {item.station === "BAR" ? "Bar" : "Dapur"}
                    </span>
                  </div>
                  {item.modifiers.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-slatebrand">
                      {item.modifiers.map((m) => m.optionName).join(" · ")}
                    </p>
                  )}
                  {item.notes && (
                    <p className="mt-0.5 text-[11px] font-medium text-[#A63D2F]">
                      Catatan: {item.notes}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Meta & Action */}
        <div className="mt-3 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setReceiptOrder(order)}
            className="font-medium text-slatebrand underline decoration-taupe underline-offset-4 hover:text-navy"
          >
            Lihat Struk
          </button>
          <span className="font-mono text-[13px] font-semibold tabular-nums text-navy">
            {formatRupiah(order.grandTotal)}
          </span>
        </div>

        <div className="mt-3">
          {order.status === "PENDING_PAYMENT" && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleConfirmPayment(order)}
                className="flex-1 rounded-xl bg-copper py-2 text-xs font-semibold text-white transition hover:bg-copper-dark"
              >
                Konfirmasi Lunas
              </button>
              <button
                type="button"
                onClick={() => handleUpdateOrderStatus(order, "CANCELLED")}
                className="rounded-xl border border-[#E6DDD4] bg-white px-3 py-2 text-xs font-semibold text-[#A63D2F] hover:border-[#A63D2F]"
              >
                Batal
              </button>
            </div>
          )}

          {order.status === "PAID" && (
            <button
              type="button"
              onClick={() => handleUpdateOrderStatus(order, "PREPARING")}
              className="w-full rounded-xl bg-copper py-2 text-xs font-semibold text-white transition hover:bg-copper-dark"
            >
              Mulai Proses
            </button>
          )}

          {order.status === "PREPARING" && (
            <button
              type="button"
              onClick={() => handleUpdateOrderStatus(order, "READY_TO_SERVE")}
              className="w-full rounded-xl bg-charcoal py-2 text-xs font-semibold text-ivory transition hover:bg-navy"
            >
              Tandai Siap Antar
            </button>
          )}

          {order.status === "READY_TO_SERVE" && (
            <button
              type="button"
              onClick={() => handleUpdateOrderStatus(order, "COMPLETED")}
              className="w-full rounded-xl bg-[#2E7D5B] py-2 text-xs font-semibold text-white transition hover:bg-[#246649]"
            >
              Selesai Diantar ke {order.tableLabel}
            </button>
          )}
        </div>
      </article>
    );
  };

  if (loading || !settings) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory">
        <YunamuLogo size={46} className="animate-pulse" />
        <p className="mt-3 text-xs font-medium text-slatebrand">
          Membuka Yunamu POS...
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal lg:flex-row">
      {/* === CRISP WHITE SIDEBAR (DESKTOP) === */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E6DDD4] bg-white px-4 py-5 lg:flex">
        <div>
          <div className="flex items-center gap-3 px-2">
            <YunamuLogo size={34} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-[-0.02em] text-navy">
                {settings.brandName}
              </p>
              <p className="text-[11px] text-slatebrand">POS & Kitchen System</p>
            </div>
          </div>

          <nav className="mt-7 space-y-1">
            {navItems.map(({ id, label, Icon, count }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] transition ${
                    active
                      ? "bg-ivory font-semibold text-navy"
                      : "font-medium text-slatebrand hover:bg-ivory/60 hover:text-navy"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-copper" />
                  )}
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-copper-dark" : "text-slatebrand-light"
                      }`}
                    />
                    {label}
                  </span>
                  {count !== undefined && (
                    <span
                      className={`font-mono text-[11px] ${
                        id === "orders" && count > 0
                          ? "rounded-full bg-copper px-2 py-0.5 font-semibold text-white"
                          : "text-slatebrand"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[#EFE8E1] pt-4">
          <div className="flex items-center justify-between rounded-xl bg-ivory px-3 py-2.5 text-xs">
            <span className="font-medium text-charcoal">Notifikasi Suara</span>
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playOrderBell();
              }}
              aria-label="Toggle suara"
              className={`relative h-5 w-9 rounded-full transition ${
                soundEnabled ? "bg-copper" : "bg-taupe"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                  soundEnabled ? "left-[18px]" : "left-0.5"
                }`}
              />
            </button>
          </div>

          <Link
            href="/"
            className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slatebrand transition hover:bg-ivory hover:text-navy"
          >
            <span>Buka Website Utama</span>
            <span>↗</span>
          </Link>
        </div>
      </aside>

      {/* === COMPACT MOBILE HEADER === */}
      <header className="sticky top-0 z-30 border-b border-[#E6DDD4] bg-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <YunamuLogo size={32} />
            <div>
              <p className="text-sm font-semibold text-navy">{settings.brandName}</p>
              <p className="text-[11px] text-slatebrand">POS & KDS</p>
            </div>
          </div>
          <Link
            href="/"
            className="rounded-full border border-taupe px-3 py-1.5 text-xs font-semibold text-navy"
          >
            Website
          </Link>
        </div>
        <nav className="no-scrollbar flex gap-4 overflow-x-auto border-t border-[#EFE8E1] px-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 border-b-2 py-2.5 text-xs font-semibold transition ${
                tab === item.id
                  ? "border-copper text-navy"
                  : "border-transparent text-slatebrand"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-copper/40 bg-white px-4 py-2.5 text-xs font-semibold text-navy shadow-lg">
          {toast}
        </div>
      )}

      {/* === RIGHT WORKSPACE COLUMN === */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 56px Workspace Command Topbar */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-[#E6DDD4] bg-white/90 px-6 backdrop-blur-md lg:flex">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-navy">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2E7D5B]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#2E7D5B]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2E7D5B]" />
              Live
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {tab === "orders" && (
              <>
                <div className="flex rounded-lg border border-[#E6DDD4] bg-ivory p-0.5 text-xs">
                  {(
                    [
                      { id: "ALL", label: "Semua" },
                      { id: "BAR", label: "Bar" },
                      { id: "KITCHEN", label: "Dapur" },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStationFilter(s.id)}
                      className={`rounded-md px-3 py-1 font-semibold transition ${
                        stationFilter === s.id
                          ? "bg-white text-navy shadow-2xs"
                          : "text-slatebrand hover:text-navy"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="flex rounded-lg border border-[#E6DDD4] bg-ivory p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setOrderView("BOARD")}
                    className={`rounded-md px-3 py-1 font-semibold transition ${
                      orderView === "BOARD"
                        ? "bg-white text-navy shadow-2xs"
                        : "text-slatebrand hover:text-navy"
                    }`}
                  >
                    Antrean ({activeCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderView("HISTORY")}
                    className={`rounded-md px-3 py-1 font-semibold transition ${
                      orderView === "HISTORY"
                        ? "bg-white text-navy shadow-2xs"
                        : "text-slatebrand hover:text-navy"
                    }`}
                  >
                    Riwayat ({lanes.history.length})
                  </button>
                </div>
              </>
            )}

            {tab === "menu" && (
              <button
                type="button"
                onClick={() =>
                  setEditingMenu({
                    name: "",
                    description: "",
                    basePrice: 25000,
                    categoryId: categories[0]?.id,
                    isSignature: false,
                    isSpicy: false,
                    isAvailable: true,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-copper px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-copper-dark"
              >
                <IconPlus className="h-3.5 w-3.5" /> Tambah Menu
              </button>
            )}

            {tab === "reports" && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-lg bg-copper px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-copper-dark"
              >
                Export CSV
              </button>
            )}

            <button
              type="button"
              onClick={fetchAll}
              className="rounded-lg border border-[#E6DDD4] bg-white px-3 py-1.5 text-xs font-medium text-navy hover:border-copper"
            >
              Sync
            </button>
          </div>
        </div>

        {/* Workspace Content */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="max-w-[1440px]">
            {/* ================= TAB 1: PESANAN & KDS (3-LANE KANBAN BOARD) ================= */}
            {tab === "orders" && (
              <div className="space-y-5">
                {/* Mobile-only filter row */}
                <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                  <div className="flex rounded-lg border border-[#E6DDD4] bg-white p-0.5 text-xs">
                    {(["ALL", "BAR", "KITCHEN"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStationFilter(s)}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          stationFilter === s
                            ? "bg-copper text-white"
                            : "text-slatebrand"
                        }`}
                      >
                        {s === "ALL" ? "Semua" : s === "BAR" ? "Bar" : "Dapur"}
                      </button>
                    ))}
                  </div>
                  <div className="flex rounded-lg border border-[#E6DDD4] bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setOrderView("BOARD")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        orderView === "BOARD" ? "bg-ivory text-navy" : "text-slatebrand"
                      }`}
                    >
                      Aktif ({activeCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderView("HISTORY")}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        orderView === "HISTORY"
                          ? "bg-ivory text-navy"
                          : "text-slatebrand"
                      }`}
                    >
                      Riwayat
                    </button>
                  </div>
                </div>

                {orderView === "BOARD" ? (
                  <div className="grid gap-4 lg:grid-cols-3">
                    {/* Lane 1: Masuk & Menunggu Bayar */}
                    <section className="flex min-h-[420px] flex-col rounded-2xl bg-[#ECE5DD]/75 p-3.5">
                      <div className="mb-3 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-copper" />
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-navy">
                            Masuk & Menunggu Bayar
                          </h2>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs font-semibold text-navy">
                          {lanes.incoming.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {lanes.incoming.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-taupe/80 bg-white/50 px-4 py-10 text-center text-xs text-slatebrand">
                            Belum ada pesanan baru
                          </div>
                        ) : (
                          lanes.incoming.map(renderOrderTicket)
                        )}
                      </div>
                    </section>

                    {/* Lane 2: Sedang Diproses */}
                    <section className="flex min-h-[420px] flex-col rounded-2xl bg-[#ECE5DD]/75 p-3.5">
                      <div className="mb-3 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-charcoal" />
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-navy">
                            Sedang Diproses
                          </h2>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs font-semibold text-navy">
                          {lanes.preparing.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {lanes.preparing.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-taupe/80 bg-white/50 px-4 py-10 text-center text-xs text-slatebrand">
                            Tidak ada pesanan yang sedang dibuat
                          </div>
                        ) : (
                          lanes.preparing.map(renderOrderTicket)
                        )}
                      </div>
                    </section>

                    {/* Lane 3: Siap Antar */}
                    <section className="flex min-h-[420px] flex-col rounded-2xl bg-[#ECE5DD]/75 p-3.5">
                      <div className="mb-3 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#2E7D5B]" />
                          <h2 className="text-xs font-semibold uppercase tracking-wider text-navy">
                            Siap Diantar ke Meja
                          </h2>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs font-semibold text-navy">
                          {lanes.ready.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {lanes.ready.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-taupe/80 bg-white/50 px-4 py-10 text-center text-xs text-slatebrand">
                            Belum ada pesanan siap antar
                          </div>
                        ) : (
                          lanes.ready.map(renderOrderTicket)
                        )}
                      </div>
                    </section>
                  </div>
                ) : (
                  /* History Ledger Table */
                  <div className="overflow-hidden rounded-2xl border border-[#E6DDD4] bg-white shadow-[0_1px_2px_rgba(19,32,51,0.04)]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#EFE8E1] bg-ivory/60 text-[11px] font-semibold text-slatebrand">
                          <tr>
                            <th className="px-4 py-3">Kode</th>
                            <th className="px-4 py-3">Waktu</th>
                            <th className="px-4 py-3">Meja & Tamu</th>
                            <th className="px-4 py-3">Item</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Total</th>
                            <th className="px-4 py-3 text-right">Struk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE8E1]">
                          {lanes.history.map((o) => (
                            <tr key={o.id} className="hover:bg-ivory/40">
                              <td className="px-4 py-3 font-mono font-semibold text-navy">
                                #{o.orderCode}
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slatebrand">
                                {formatDateTimeID(o.createdAt)}
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-navy">
                                  {o.tableLabel}
                                </span>{" "}
                                <span className="text-slatebrand">· {o.customerName}</span>
                              </td>
                              <td className="px-4 py-3 text-slatebrand">
                                {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    o.status === "COMPLETED"
                                      ? "bg-[#2E7D5B]/12 text-[#2E7D5B]"
                                      : "bg-[#A63D2F]/12 text-[#A63D2F]"
                                  }`}
                                >
                                  {o.status === "COMPLETED" ? "Selesai" : "Dibatalkan"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-navy">
                                {formatRupiah(o.grandTotal)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setReceiptOrder(o)}
                                  className="font-semibold text-copper-dark hover:underline"
                                >
                                  PDF
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 2: MENU & STOK ================= */}
            {tab === "menu" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative min-w-[240px] flex-1">
                    <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slatebrand" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Cari nama menu..."
                      className="w-full rounded-xl border border-[#E6DDD4] bg-white py-2 pl-9 pr-3 text-xs focus:border-copper focus:outline-none"
                    />
                  </div>
                  <select
                    value={menuCatFilter}
                    onChange={(e) => setMenuCatFilter(e.target.value)}
                    className="rounded-xl border border-[#E6DDD4] bg-white px-3 py-2 text-xs font-medium text-navy focus:border-copper focus:outline-none"
                  >
                    <option value="all">Semua Kategori ({menuItems.length})</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMenu({
                        name: "",
                        description: "",
                        basePrice: 25000,
                        categoryId: categories[0]?.id,
                        isSignature: false,
                        isSpicy: false,
                        isAvailable: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-copper px-4 py-2 text-xs font-semibold text-white lg:hidden"
                  >
                    <IconPlus className="h-3.5 w-3.5" /> Tambah
                  </button>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#E6DDD4] bg-white shadow-[0_1px_2px_rgba(19,32,51,0.04)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#EFE8E1] bg-ivory/60 text-[11px] font-semibold text-slatebrand">
                        <tr>
                          <th className="px-4 py-3">Item Menu</th>
                          <th className="px-4 py-3">Kategori</th>
                          <th className="px-4 py-3">Harga</th>
                          <th className="px-4 py-3">Stok</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE8E1]">
                        {filteredMenu.map((item) => {
                          const cat = categories.find((c) => c.id === item.categoryId);
                          return (
                            <tr key={item.id} className="hover:bg-ivory/40">
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-3">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={getItemImageSrc(item)}
                                    alt={item.name}
                                    className="h-9 w-9 shrink-0 rounded-lg bg-ivory object-contain p-0.5"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-navy">{item.name}</p>
                                    <p className="max-w-sm truncate text-[11px] text-slatebrand">
                                      {item.description}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-slatebrand">
                                {cat?.name || "-"}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold tabular-nums text-navy">
                                {formatRupiah(item.basePrice)}
                              </td>
                              <td className="px-4 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleMenuStock(item)}
                                  aria-label={`Toggle stok ${item.name}`}
                                  className={`relative h-5 w-9 rounded-full transition ${
                                    item.isAvailable ? "bg-copper" : "bg-taupe"
                                  }`}
                                >
                                  <span
                                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                                      item.isAvailable ? "left-[18px]" : "left-0.5"
                                    }`}
                                  />
                                </button>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="inline-flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setEditingMenu(item)}
                                    className="font-semibold text-navy hover:text-copper-dark"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMenu(item)}
                                    className="font-semibold text-[#A63D2F] hover:underline"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 3: MEJA & QR ================= */}
            {tab === "tables" && (
              <div className="space-y-5">
                <form
                  onSubmit={handleAddTable}
                  className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E6DDD4] bg-white p-4 shadow-[0_1px_2px_rgba(19,32,51,0.04)]"
                >
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Nomor Meja
                    </label>
                    <input
                      type="text"
                      required
                      value={newTableNum}
                      onChange={(e) => setNewTableNum(e.target.value)}
                      placeholder="Contoh: 13"
                      className="mt-1 w-32 rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-xs focus:border-copper focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy">Area</label>
                    <select
                      value={newTableArea}
                      onChange={(e) =>
                        setNewTableArea(e.target.value as DiningTable["area"])
                      }
                      className="mt-1 rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-xs text-navy focus:border-copper focus:outline-none"
                    >
                      <option value="Indoor">Indoor</option>
                      <option value="Outdoor">Outdoor</option>
                      <option value="Smoking">Smoking</option>
                      <option value="VIP">VIP</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-copper px-4 py-2 text-xs font-semibold text-white hover:bg-copper-dark"
                  >
                    <IconPlus className="h-3.5 w-3.5" /> Tambah Meja
                  </button>
                </form>

                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {tables.map((t) => (
                    <QrTableCard
                      key={t.id}
                      table={t}
                      settings={settings}
                      onToggleActive={handleToggleTable}
                      onRegenerateToken={handleRegenerateToken}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ================= TAB 4: LAPORAN ================= */}
            {tab === "reports" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 divide-y divide-[#EFE8E1] rounded-2xl border border-[#E6DDD4] bg-white shadow-[0_1px_2px_rgba(19,32,51,0.04)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="p-5">
                    <p className="text-[11px] font-medium text-slatebrand">Total Omzet</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-navy">
                      {formatRupiah(analytics.totalRevenue)}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium text-slatebrand">Pajak PB1</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-navy">
                      {formatRupiah(analytics.totalTax)}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium text-slatebrand">Order Lunas</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-navy">
                      {analytics.paidOrders.length}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-[11px] font-medium text-slatebrand">
                      Rata-rata Order
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-navy">
                      {formatRupiah(analytics.avgOrder)}
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#E6DDD4] bg-white p-5">
                    <h2 className="text-sm font-semibold text-navy">Menu Terlaris</h2>
                    <div className="mt-4 space-y-3.5">
                      {analytics.topItems.length === 0 ? (
                        <p className="text-xs text-slatebrand">Belum ada transaksi.</p>
                      ) : (
                        analytics.topItems.map((item) => {
                          const maxQty = analytics.topItems[0]?.qty || 1;
                          const pct = Math.round((item.qty / maxQty) * 100);
                          return (
                            <div key={item.name}>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-charcoal">
                                  {item.name}
                                </span>
                                <span className="font-mono text-[11px] text-slatebrand">
                                  {item.qty}× · {formatRupiah(item.revenue)}
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ivory">
                                <div
                                  className="h-full rounded-full bg-copper"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4">
                    <div className="rounded-2xl border border-[#E6DDD4] bg-white p-5">
                      <h2 className="text-sm font-semibold text-navy">
                        Metode Pembayaran
                      </h2>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-ivory p-4">
                          <p className="text-[11px] text-slatebrand">QRIS Instant</p>
                          <p className="mt-1 font-mono text-lg font-semibold text-navy">
                            {analytics.qrisCount} Order
                          </p>
                        </div>
                        <div className="rounded-xl bg-ivory p-4">
                          <p className="text-[11px] text-slatebrand">Bayar di Kasir</p>
                          <p className="mt-1 font-mono text-lg font-semibold text-copper-dark">
                            {analytics.cashCount} Order
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E6DDD4] bg-white p-5">
                      <h2 className="text-sm font-semibold text-navy">
                        Kontribusi Station
                      </h2>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-ivory p-4">
                          <p className="text-[11px] text-slatebrand">Bar (Minuman)</p>
                          <p className="mt-1 font-mono text-base font-semibold tabular-nums text-navy">
                            {formatRupiah(analytics.barRevenue)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-ivory p-4">
                          <p className="text-[11px] text-slatebrand">Kitchen (Makanan)</p>
                          <p className="mt-1 font-mono text-base font-semibold tabular-nums text-navy">
                            {formatRupiah(analytics.kitchenRevenue)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#E6DDD4] bg-white">
                  <div className="flex items-center justify-between border-b border-[#EFE8E1] px-4 py-3.5">
                    <h2 className="text-sm font-semibold text-navy">
                      Riwayat Transaksi Lunas
                    </h2>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="rounded-lg bg-copper px-3 py-1.5 text-xs font-semibold text-white lg:hidden"
                    >
                      Export CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-ivory/60 text-[11px] font-semibold text-slatebrand">
                        <tr>
                          <th className="px-4 py-2.5">Order</th>
                          <th className="px-4 py-2.5">Waktu</th>
                          <th className="px-4 py-2.5">Pelanggan</th>
                          <th className="px-4 py-2.5">Metode</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                          <th className="px-4 py-2.5 text-right">Struk</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE8E1]">
                        {analytics.paidOrders.map((o) => (
                          <tr key={o.id} className="hover:bg-ivory/40">
                            <td className="px-4 py-2.5 font-mono font-semibold text-navy">
                              #{o.orderCode}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-slatebrand">
                              {formatDateTimeID(o.createdAt)}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="font-medium text-charcoal">
                                {o.customerName}
                              </span>{" "}
                              <span className="text-slatebrand">· {o.tableLabel}</span>
                            </td>
                            <td className="px-4 py-2.5 text-slatebrand">
                              {o.paymentMethod === "QRIS" ? "QRIS" : "Kasir"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-navy">
                              {formatRupiah(o.grandTotal)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(o)}
                                className="font-semibold text-copper-dark hover:underline"
                              >
                                PDF
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 5: PENGATURAN ================= */}
            {tab === "settings" && settingsDraft && (
              <form
                onSubmit={handleSaveSettings}
                className="max-w-xl space-y-5 rounded-2xl border border-[#E6DDD4] bg-white p-6 shadow-[0_1px_2px_rgba(19,32,51,0.04)]"
              >
                <div>
                  <h2 className="text-base font-semibold text-navy">Pengaturan Toko</h2>
                  <p className="mt-0.5 text-xs text-slatebrand">
                    Perubahan langsung diterapkan ke halaman pemesanan pelanggan.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Nama Brand
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.brandName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, brandName: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Instagram
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.instagram}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, instagram: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy">
                      Alamat
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.address}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, address: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Pajak PB1 (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={settingsDraft.taxRatePercent}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          taxRatePercent: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Service Charge (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={settingsDraft.serviceChargePercent}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          serviceChargePercent: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#EFE8E1] border-t border-[#EFE8E1] pt-2">
                  {(
                    [
                      {
                        key: "isOpen" as const,
                        title: "Buka Pemesanan Online",
                        desc: "Nonaktifkan jika toko tutup atau dapur penuh.",
                      },
                      {
                        key: "enableQrisPayment" as const,
                        title: "Aktifkan QRIS (Simulasi)",
                        desc: "Pembayaran cashless langsung dari HP pelanggan.",
                      },
                      {
                        key: "enableCashierPayment" as const,
                        title: "Aktifkan Bayar di Kasir",
                        desc: "Izinkan pelanggan bayar tunai / EDC di meja kasir.",
                      },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 py-3.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-navy">{item.title}</p>
                        <p className="text-[11px] text-slatebrand">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsDraft({
                            ...settingsDraft,
                            [item.key]: !settingsDraft[item.key],
                          })
                        }
                        className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                          settingsDraft[item.key] ? "bg-copper" : "bg-taupe"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                            settingsDraft[item.key] ? "left-[18px]" : "left-0.5"
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full rounded-xl bg-copper py-2.5 text-sm font-semibold text-white transition hover:bg-copper-dark disabled:opacity-50"
                >
                  {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>

      {/* === MODAL: ADD / EDIT MENU === */}
      {editingMenu && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-xs"
          onClick={() => setEditingMenu(null)}
        >
          <form
            onSubmit={handleSaveMenu}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#E6DDD4] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-navy">
                {editingMenu.id ? "Edit Menu" : "Tambah Menu"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMenu(null)}
                className="rounded-full p-1 text-slatebrand hover:text-navy"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy">Nama Menu</label>
              <input
                type="text"
                required
                value={editingMenu.name || ""}
                onChange={(e) =>
                  setEditingMenu({ ...editingMenu, name: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy">Kategori</label>
                <select
                  value={editingMenu.categoryId || categories[0]?.id}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, categoryId: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy">Harga (Rp)</label>
                <input
                  type="number"
                  required
                  min={0}
                  step={500}
                  value={editingMenu.basePrice ?? 20000}
                  onChange={(e) =>
                    setEditingMenu({
                      ...editingMenu,
                      basePrice: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy">Deskripsi</label>
              <textarea
                rows={2}
                value={editingMenu.description || ""}
                onChange={(e) =>
                  setEditingMenu({ ...editingMenu, description: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E6DDD4] bg-ivory px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-5">
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={Boolean(editingMenu.isSignature)}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, isSignature: e.target.checked })
                  }
                  className="h-4 w-4 accent-copper"
                />
                Signature
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={Boolean(editingMenu.isSpicy)}
                  onChange={(e) =>
                    setEditingMenu({ ...editingMenu, isSpicy: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#A63D2F]"
                />
                Pedas
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMenu(null)}
                className="flex-1 rounded-xl border border-[#E6DDD4] py-2 text-xs font-semibold text-navy"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingMenu}
                className="flex-1 rounded-xl bg-copper py-2 text-xs font-semibold text-white hover:bg-copper-dark"
              >
                {savingMenu ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* === MODAL: DIGITAL RECEIPT PREVIEW === */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-charcoal/55 p-4 backdrop-blur-xs"
          onClick={() => setReceiptOrder(null)}
        >
          <div
            className="relative my-auto w-full max-w-md rounded-3xl bg-ivory p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-taupe bg-white text-navy hover:border-copper"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
            <DigitalReceipt order={receiptOrder} settings={settings} showActions />
          </div>
        </div>
      )}
    </div>
  );
}
