"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type {
  Category,
  DiningTable,
  MenuItem,
  ModifierGroup,
  OrderType,
  PaymentMethod,
  StoreSettings,
} from "@/types";
import { formatRupiah } from "@/lib/format";
import { YunamuLogo } from "./YunamuLogo";
import { getItemBgHex, MenuProductVisual } from "./MenuProductVisual";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBag,
  IconCheck,
  IconClock,
  IconClose,
  IconCounter,
  IconMinus,
  IconPlus,
  IconQr,
  IconReceipt,
  IconSearch,
  IconTrash,
} from "./YunamuIcons";

interface CartLine {
  cartId: string;
  menuItem: MenuItem;
  quantity: number;
  selectedModifiers: {
    groupId: string;
    groupName: string;
    optionId: string;
    optionName: string;
    priceDelta: number;
  }[];
  notes: string;
  unitPrice: number;
}

interface BootstrapPayload {
  settings: StoreSettings;
  categories: Category[];
  modifierGroups: ModifierGroup[];
  menuItems: MenuItem[];
  currentTable: DiningTable | null;
}

export function CustomerOrderView({ tableToken }: { tableToken: string }) {
  const router = useRouter();
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [signatureOnly, setSignatureOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");

  // Cart & Modals
  const [cart, setCart] = useState<CartLine[]>([]);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState("");
  const [modalSelections, setModalSelections] = useState<Record<string, string[]>>({});
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout Form
  const [customerName, setCustomerName] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [recentOrderCode, setRecentOrderCode] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/bootstrap?tableToken=${encodeURIComponent(tableToken)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Gagal memuat menu.");
      const json = (await res.json()) as BootstrapPayload;
      setData(json);
      if (!json.settings.enableQrisPayment && json.settings.enableCashierPayment) {
        setPaymentMethod("CASH_COUNTER");
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [tableToken]);

  useEffect(() => {
    fetchCatalog();
    try {
      const savedOrder = localStorage.getItem(`yunamu_last_order_${tableToken}`);
      if (savedOrder) setRecentOrderCode(savedOrder);
      const savedName = localStorage.getItem("yunamu_customer_name");
      if (savedName) setCustomerName(savedName);
    } catch {
      // ignore storage errors
    }
  }, [fetchCatalog, tableToken]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchCatalog();
      }
    }, 20000);
    const onFocus = () => fetchCatalog();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchCatalog]);

  const modifierGroupMap = useMemo(() => {
    const map = new Map<string, ModifierGroup>();
    data?.modifierGroups.forEach((g) => map.set(g.id, g));
    return map;
  }, [data?.modifierGroups]);

  const openItemModal = (item: MenuItem) => {
    if (!item.isAvailable || !data?.settings.isOpen) return;
    setActiveItem(item);
    setModalQty(1);
    setModalNotes("");

    const defaults: Record<string, string[]> = {};
    item.modifierGroupIds.forEach((gid) => {
      const grp = modifierGroupMap.get(gid);
      if (!grp || grp.options.length === 0) return;
      if (grp.required || gid === "mod-sugar" || gid === "mod-ice") {
        defaults[gid] = [grp.options[0].id];
      } else {
        defaults[gid] = [];
      }
    });
    setModalSelections(defaults);
  };

  const toggleModifierOption = (group: ModifierGroup, optionId: string) => {
    setModalSelections((prev) => {
      const current = prev[group.id] || [];
      if (group.maxSelect === 1) {
        if (current.includes(optionId) && !group.required) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [optionId] };
      }
      if (current.includes(optionId)) {
        return { ...prev, [group.id]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= group.maxSelect) {
        return prev;
      }
      return { ...prev, [group.id]: [...current, optionId] };
    });
  };

  const activeModalPrice = useMemo(() => {
    if (!activeItem) return 0;
    let delta = 0;
    for (const gid of activeItem.modifierGroupIds) {
      const grp = modifierGroupMap.get(gid);
      if (!grp) continue;
      const picked = modalSelections[gid] || [];
      picked.forEach((optId) => {
        const opt = grp.options.find((o) => o.id === optId);
        if (opt) delta += opt.priceDelta;
      });
    }
    return (activeItem.basePrice + delta) * modalQty;
  }, [activeItem, modifierGroupMap, modalSelections, modalQty]);

  const addActiveItemToCart = () => {
    if (!activeItem) return;
    const selectedModifiers: CartLine["selectedModifiers"] = [];
    let delta = 0;

    for (const gid of activeItem.modifierGroupIds) {
      const grp = modifierGroupMap.get(gid);
      if (!grp) continue;
      const picked = modalSelections[gid] || [];
      picked.forEach((optId) => {
        const opt = grp.options.find((o) => o.id === optId);
        if (opt) {
          selectedModifiers.push({
            groupId: grp.id,
            groupName: grp.name,
            optionId: opt.id,
            optionName: opt.name,
            priceDelta: opt.priceDelta,
          });
          delta += opt.priceDelta;
        }
      });
    }

    const unitPrice = activeItem.basePrice + delta;
    const signatureKey = `${activeItem.id}|${selectedModifiers
      .map((m) => m.optionId)
      .sort()
      .join(",")}|${modalNotes.trim().toLowerCase()}`;

    setCart((prev) => {
      const existingIdx = prev.findIndex((c) => c.cartId === signatureKey);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + modalQty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          cartId: signatureKey,
          menuItem: activeItem,
          quantity: modalQty,
          selectedModifiers,
          notes: modalNotes.trim(),
          unitPrice,
        },
      ];
    });

    setActiveItem(null);
  };

  const updateCartQty = (cartId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) =>
          line.cartId === cartId ? { ...line, quantity: line.quantity + delta } : line
        )
        .filter((line) => line.quantity > 0)
    );
  };

  const filteredCategoriesWithItems = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    return data.categories
      .filter((cat) => activeCategory === "all" || cat.id === activeCategory)
      .map((cat) => {
        const items = data.menuItems.filter((item) => {
          if (item.categoryId !== cat.id) return false;
          if (signatureOnly && !item.isSignature) return false;
          if (spicyOnly && !item.isSpicy) return false;
          if (q) {
            const matchName = item.name.toLowerCase().includes(q);
            const matchDesc = item.description.toLowerCase().includes(q);
            if (!matchName && !matchDesc) return false;
          }
          return true;
        });
        return { category: cat, items };
      })
      .filter((group) => group.items.length > 0);
  }, [data, activeCategory, signatureOnly, spicyOnly, search]);

  const cartSummary = useMemo(() => {
    const totalQty = cart.reduce((acc, l) => acc + l.quantity, 0);
    const subtotal = cart.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0);
    const taxRate = data?.settings.taxRatePercent ?? 10;
    const serviceRate = data?.settings.serviceChargePercent ?? 0;
    const taxAmount = Math.round((subtotal * taxRate) / 100);
    const serviceAmount = Math.round((subtotal * serviceRate) / 100);
    const grandTotal = subtotal + taxAmount + serviceAmount;
    return {
      totalQty,
      subtotal,
      taxRate,
      taxAmount,
      serviceRate,
      serviceAmount,
      grandTotal,
    };
  }, [cart, data?.settings]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setCheckoutError("Mohon isi nama pemesan terlebih dahulu.");
      return;
    }
    if (cart.length === 0) return;

    setSubmitting(true);
    setCheckoutError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableToken,
          orderType,
          customerName: customerName.trim(),
          customerWhatsapp: customerWhatsapp.trim(),
          paymentMethod,
          items: cart.map((line) => ({
            menuItemId: line.menuItem.id,
            quantity: line.quantity,
            selectedModifiers: line.selectedModifiers.map((m) => ({
              groupId: m.groupId,
              optionId: m.optionId,
            })),
            notes: line.notes,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses pesanan.");
      }

      try {
        localStorage.setItem(`yunamu_last_order_${tableToken}`, json.order.orderCode);
        localStorage.setItem("yunamu_customer_name", customerName.trim());
      } catch {
        // ignore storage errors
      }

      setCart([]);
      setCartOpen(false);
      router.push(`/order/${json.order.orderCode}`);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : "Gagal memproses pesanan."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
        <YunamuLogo size={48} className="animate-pulse" />
        <p className="mt-3 text-xs font-medium text-slatebrand">
          Memuat menu Yunamu Coffee...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
        <h1 className="text-xl font-semibold text-navy">Gagal Memuat Menu</h1>
        <p className="mt-1 text-sm text-slatebrand">{error}</p>
        <button
          type="button"
          onClick={fetchCatalog}
          className="mt-5 rounded-full bg-copper px-6 py-2.5 text-xs font-semibold text-white"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const { settings, currentTable, categories } = data;

  if (!currentTable || !currentTable.isActive) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
        <YunamuLogo size={52} />
        <h1 className="mt-4 text-xl font-semibold text-navy">
          QR Meja Tidak Aktif
        </h1>
        <p className="mt-1.5 max-w-sm text-sm text-slatebrand">
          Kode QR meja tidak valid atau sedang dinonaktifkan.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-full bg-copper px-6 py-2.5 text-xs font-semibold text-white"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory pb-28 text-charcoal">
      {/* === SINGLE UNIFIED STICKY HEADER + CLEAN UNDERLINE CATEGORY BAR === */}
      <header className="sticky top-0 z-30 border-b border-taupe/70 bg-ivory/95 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          {/* Top Row */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href="/" className="shrink-0" title="Beranda Yunamu Coffee">
                <YunamuLogo size={34} />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-navy">
                    {settings.brandName}
                  </h1>
                  <span className="shrink-0 rounded-full bg-taupe-tint px-2 py-0.5 text-[11px] font-medium text-copper-dark">
                    {currentTable.label}
                  </span>
                </div>
                <p className="truncate text-[11px] text-slatebrand">
                  Area {currentTable.area} · {settings.openingHours}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Clean Segmented Switch */}
              <div className="flex rounded-full border border-taupe/80 bg-ivory-paper p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setOrderType("DINE_IN")}
                  className={`rounded-full px-2.5 py-1 font-semibold transition ${
                    orderType === "DINE_IN"
                      ? "bg-copper text-white"
                      : "text-slatebrand hover:text-navy"
                  }`}
                >
                  Dine-In
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("TAKEAWAY")}
                  className={`rounded-full px-2.5 py-1 font-semibold transition ${
                    orderType === "TAKEAWAY"
                      ? "bg-copper text-white"
                      : "text-slatebrand hover:text-navy"
                  }`}
                >
                  Takeaway
                </button>
              </div>

              {recentOrderCode && (
                <Link
                  href={`/order/${recentOrderCode}`}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full border border-taupe bg-ivory-paper text-navy hover:border-copper"
                  title={`Lacak #${recentOrderCode}`}
                >
                  <IconReceipt className="h-3.5 w-3.5" />
                  <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-copper" />
                </Link>
              )}
            </div>
          </div>

          {/* Search & Minimal Filter Row */}
          <div className="flex items-center gap-2 pb-2.5">
            <div className="relative flex-1">
              <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slatebrand" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari menu..."
                className="w-full rounded-xl border border-taupe/80 bg-ivory-paper py-2 pl-9 pr-8 text-[13px] text-charcoal placeholder:text-slatebrand focus:border-copper focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slatebrand hover:text-navy"
                >
                  <IconClose className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSignatureOnly((v) => !v)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                signatureOnly
                  ? "bg-copper text-white"
                  : "border border-taupe/80 bg-ivory-paper text-charcoal hover:border-copper"
              }`}
            >
              Signature
            </button>

            <button
              type="button"
              onClick={() => setSpicyOnly((v) => !v)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                spicyOnly
                  ? "bg-[#A63D2F] text-white"
                  : "border border-taupe/80 bg-ivory-paper text-charcoal hover:border-[#A63D2F]/60"
              }`}
            >
              Pedas
            </button>
          </div>

          {/* Clean Architectural Underline Category Tabs */}
          <nav className="no-scrollbar -mb-px flex items-center gap-5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 border-b-2 pb-2.5 pt-1 text-[13px] font-semibold transition ${
                activeCategory === "all"
                  ? "border-copper text-navy"
                  : "border-transparent text-slatebrand hover:text-navy"
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`shrink-0 border-b-2 pb-2.5 pt-1 text-[13px] font-semibold transition ${
                    isActive
                      ? "border-copper text-navy"
                      : "border-transparent text-slatebrand hover:text-navy"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        {/* Store Closed Alert */}
        {!settings.isOpen && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#B84A39]/30 bg-[#B84A39]/10 px-4 py-3 text-xs font-medium text-[#9B3627]">
            <IconClock className="h-4 w-4 shrink-0" />
            Pemesanan online sedang ditutup sementara.
          </div>
        )}

        {/* Active Recent Order Link */}
        {recentOrderCode && (
          <Link
            href={`/order/${recentOrderCode}`}
            className="mb-5 flex items-center justify-between rounded-xl border border-copper/40 bg-ivory-paper px-4 py-2.5 text-xs transition hover:border-copper"
          >
            <span className="flex items-center gap-2 text-charcoal">
              <span className="h-2 w-2 rounded-full bg-copper" />
              Pesanan aktif{" "}
              <strong className="font-mono font-semibold text-navy">
                #{recentOrderCode}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-copper-dark">
              Lihat Status <IconArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

        {/* === MENU GRID — REFINED FULL-BLEED FLAVOR CARDS === */}
        <main className="space-y-10">
          {filteredCategoriesWithItems.length === 0 ? (
            <div className="rounded-2xl border border-taupe/70 bg-ivory-paper px-6 py-14 text-center">
              <p className="text-base font-semibold text-navy">
                Menu tidak ditemukan
              </p>
              <p className="mt-1 text-xs text-slatebrand">
                Coba kata kunci lain atau tampilkan semua menu.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveCategory("all");
                  setSignatureOnly(false);
                  setSpicyOnly(false);
                }}
                className="mt-4 rounded-full bg-copper px-5 py-2 text-xs font-semibold text-white"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            filteredCategoriesWithItems.map(({ category, items }) => (
              <section key={category.id}>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="text-lg font-semibold tracking-[-0.025em] text-navy">
                    {category.name}
                  </h2>
                  <span className="font-mono text-xs text-slatebrand">
                    {items.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
                  {items.map((item) => {
                    const qtyInCart = cart
                      .filter((c) => c.menuItem.id === item.id)
                      .reduce((s, c) => s + c.quantity, 0);
                    const cardHex = getItemBgHex(item);

                    return (
                      <article
                        key={item.id}
                        onClick={() => openItemModal(item)}
                        style={{ backgroundColor: cardHex }}
                        className={`group relative flex flex-col justify-between rounded-[24px] p-3.5 pt-4 text-navy transition sm:p-4 ${
                          item.isAvailable && settings.isOpen
                            ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(19,32,51,0.11)] active:scale-[0.99]"
                            : "cursor-not-allowed opacity-50"
                        }`}
                      >
                        {/* Clean Top Title Row — Victory Striker ONLY here */}
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-card text-[24px] tracking-[0.02em] text-navy sm:text-[27px]">
                            {item.name}
                          </h3>
                          {(item.isSignature || item.isSpicy) && (
                            <div className="mt-1.5 flex shrink-0 items-center gap-1">
                              {item.isSignature && (
                                <span
                                  className="h-2 w-2 rounded-full bg-copper-dark"
                                  title="Signature Yunamu"
                                />
                              )}
                              {item.isSpicy && (
                                <span
                                  className="h-2 w-2 rounded-full bg-[#A63D2F]"
                                  title="Pedas"
                                />
                              )}
                            </div>
                          )}
                        </div>

                        {/* Dead-Centered Unique Cutout */}
                        <div className="relative my-2 flex h-36 items-center justify-center sm:h-40">
                          <MenuProductVisual
                            item={item}
                            size="card"
                            isAvailable={item.isAvailable}
                            className="transition-transform duration-300 group-hover:scale-105"
                          />
                          {!item.isAvailable && (
                            <span className="absolute rounded-full bg-charcoal/90 px-3 py-1 text-[11px] font-semibold text-ivory">
                              Habis
                            </span>
                          )}
                        </div>

                        {/* Sleek Bottom Price & Add Capsule */}
                        <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/90 px-3 py-2 shadow-[0_2px_8px_rgba(19,32,51,0.05)] backdrop-blur-sm">
                          <span className="text-[13px] font-bold tabular-nums text-navy sm:text-sm">
                            {formatRupiah(item.basePrice)}
                          </span>

                          <button
                            type="button"
                            disabled={!item.isAvailable || !settings.isOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              openItemModal(item);
                            }}
                            aria-label={`Tambah ${item.name}`}
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition sm:h-8 sm:w-8 ${
                              qtyInCart > 0
                                ? "bg-copper text-xs font-bold tabular-nums text-white"
                                : "bg-navy text-ivory hover:bg-copper"
                            } disabled:opacity-40`}
                          >
                            {qtyInCart > 0 ? qtyInCart : <IconPlus className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </main>
      </div>

      {/* === CLEAN FLOATING WARM IVORY CART BAR === */}
      {cartSummary.totalQty > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ivory via-ivory/95 to-transparent px-4 pb-4 pt-2">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-4xl items-center justify-between rounded-2xl border border-taupe bg-ivory-paper px-4 py-3 text-navy shadow-[0_12px_32px_rgba(19,32,51,0.14)] transition hover:border-copper active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-copper text-white">
                <IconBag className="h-4 w-4" />
              </div>
              <div className="text-left">
                <p className="text-xs text-slatebrand">
                  {cartSummary.totalQty} item ·{" "}
                  {orderType === "DINE_IN" ? currentTable.label : "Takeaway"}
                </p>
                <p className="text-sm font-bold tabular-nums text-navy">
                  {formatRupiah(cartSummary.subtotal)}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-copper px-4 py-2 text-xs font-semibold text-white">
              Checkout <IconArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* === CLEAN DETAIL MODAL (STUDIO PHOTO STAGE + MINIMAL WARM IVORY PANEL) === */}
      {activeItem &&
        (() => {
          const stageHex = getItemBgHex(activeItem);

          return (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 backdrop-blur-xs sm:items-center sm:p-4"
              onClick={() => setActiveItem(null)}
            >
              <div
                className="flex h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-ivory text-charcoal shadow-2xl sm:h-[86vh] sm:rounded-[28px]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Clean Studio Item-Color Stage (Zero messy watermark!) */}
                <div
                  style={{ backgroundColor: stageHex }}
                  className="relative flex h-[40%] min-h-[245px] shrink-0 items-center justify-center px-5 pt-4"
                >
                  <button
                    type="button"
                    onClick={() => setActiveItem(null)}
                    aria-label="Kembali"
                    className="absolute left-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-navy shadow-xs transition hover:bg-white"
                  >
                    <IconArrowLeft className="h-4 w-4" />
                  </button>

                  <span className="absolute right-4 top-4 z-20 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold text-navy backdrop-blur-xs">
                    {currentTable.label}
                  </span>

                  <MenuProductVisual item={activeItem} size="detail" />
                </div>

                {/* Clean Spacious Warm Ivory Customization Sheet */}
                <div className="relative z-10 -mt-4 flex flex-1 flex-col overflow-hidden rounded-t-[24px] bg-ivory pt-5">
                  <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4">
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-xl font-semibold tracking-[-0.025em] text-navy">
                          {activeItem.name}
                        </h3>
                        <p className="shrink-0 text-lg font-bold tabular-nums text-copper-dark">
                          {formatRupiah(activeModalPrice)}
                        </p>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slatebrand">
                        {activeItem.description}
                      </p>
                    </div>

                    {/* Modifier Option Groups */}
                    {activeItem.modifierGroupIds.map((gid) => {
                      const grp = modifierGroupMap.get(gid);
                      if (!grp) return null;
                      const picked = modalSelections[gid] || [];

                      return (
                        <div key={grp.id} className="border-t border-taupe/60 pt-4">
                          <div className="mb-2.5 flex items-center justify-between">
                            <span className="text-xs font-semibold text-navy">
                              {grp.name}
                            </span>
                            <span className="text-[11px] text-slatebrand">
                              {grp.required
                                ? "Wajib"
                                : grp.maxSelect > 1
                                ? `Maks. ${grp.maxSelect}`
                                : "Opsional"}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {grp.options.map((opt) => {
                              const isSelected = picked.includes(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => toggleModifierOption(grp, opt.id)}
                                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                                    isSelected
                                      ? "bg-copper text-white"
                                      : "border border-taupe/80 bg-ivory-paper text-charcoal hover:border-copper"
                                  }`}
                                >
                                  <span>{opt.name}</span>
                                  {opt.priceDelta > 0 && (
                                    <span
                                      className={`ml-1 text-[11px] ${
                                        isSelected ? "text-ivory/90" : "text-copper-dark"
                                      }`}
                                    >
                                      +{opt.priceDelta / 1000}k
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    <div className="border-t border-taupe/60 pt-4">
                      <label className="mb-1.5 block text-xs font-semibold text-navy">
                        Catatan <span className="font-normal text-slatebrand">(Opsional)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={modalNotes}
                        onChange={(e) => setModalNotes(e.target.value)}
                        placeholder="Misal: sambal pisah, sedikit es..."
                        className="w-full rounded-xl border border-taupe/80 bg-ivory-paper px-3.5 py-2.5 text-xs text-charcoal placeholder:text-slatebrand focus:border-copper focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Sticky Add Footer */}
                  <div className="flex items-center gap-3 border-t border-taupe/70 bg-ivory-paper px-5 py-3.5">
                    <div className="flex items-center gap-1 rounded-xl border border-taupe/80 bg-ivory p-1">
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-ivory-paper text-navy hover:bg-taupe-soft"
                      >
                        <IconMinus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-sm font-semibold tabular-nums text-navy">
                        {modalQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.min(20, q + 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-ivory-paper text-navy hover:bg-taupe-soft"
                      >
                        <IconPlus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={addActiveItemToCart}
                      className="flex-1 rounded-xl bg-copper py-3 text-sm font-semibold text-white transition hover:bg-copper-dark active:scale-[0.99]"
                    >
                      Tambah ke Keranjang
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* === CLEAN CHECKOUT DRAWER ON WARM IVORY === */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-ivory text-charcoal shadow-2xl sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-taupe/70 bg-ivory-paper px-5 py-4">
              <div>
                <h3 className="text-base font-semibold tracking-[-0.02em] text-navy">
                  Konfirmasi Pesanan
                </h3>
                <p className="text-xs text-slatebrand">
                  {orderType === "DINE_IN"
                    ? `${currentTable.label} · ${currentTable.area}`
                    : "Takeaway · Ambil di Counter"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-taupe bg-ivory text-navy hover:border-copper"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </div>

            <form
              onSubmit={handleCheckout}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div className="rounded-2xl border border-taupe/70 bg-ivory-paper p-4">
                  <p className="mb-3 text-xs font-semibold text-slatebrand">
                    Ringkasan ({cartSummary.totalQty} item)
                  </p>
                  <div className="divide-y divide-taupe/60">
                    {cart.map((line) => (
                      <div key={line.cartId} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-navy">
                              {line.menuItem.name}
                            </p>
                            {line.selectedModifiers.length > 0 && (
                              <p className="mt-0.5 text-[11px] text-slatebrand">
                                {line.selectedModifiers
                                  .map((m) => m.optionName)
                                  .join(" · ")}
                              </p>
                            )}
                            {line.notes && (
                              <p className="mt-0.5 text-[11px] italic text-copper-dark">
                                Catatan: {line.notes}
                              </p>
                            )}
                            <p className="mt-1 text-xs font-semibold tabular-nums text-copper-dark">
                              {formatRupiah(line.unitPrice * line.quantity)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 rounded-xl border border-taupe/80 bg-ivory p-0.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(line.cartId, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-ivory-paper text-navy hover:bg-taupe-soft"
                            >
                              {line.quantity === 1 ? (
                                <IconTrash className="h-3.5 w-3.5 text-[#A63D2F]" />
                              ) : (
                                <IconMinus className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums text-navy">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(line.cartId, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-ivory-paper text-navy hover:bg-taupe-soft"
                            >
                              <IconPlus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Customer Info */}
                <div className="space-y-3 rounded-2xl border border-taupe/70 bg-ivory-paper p-4">
                  <p className="text-xs font-semibold text-slatebrand">
                    Data Pemesan
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      Nama Pemesan <span className="text-[#A63D2F]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Masukkan nama Anda..."
                      className="mt-1 w-full rounded-xl border border-taupe/80 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-copper focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy">
                      No. WhatsApp{" "}
                      <span className="font-normal text-slatebrand">(Opsional)</span>
                    </label>
                    <input
                      type="tel"
                      value={customerWhatsapp}
                      onChange={(e) => setCustomerWhatsapp(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="mt-1 w-full rounded-xl border border-taupe/80 bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-copper focus:outline-none"
                    />
                  </div>
                </div>

                {/* Payment Method */}
                <div className="space-y-2 rounded-2xl border border-taupe/70 bg-ivory-paper p-4">
                  <p className="text-xs font-semibold text-slatebrand">
                    Metode Pembayaran
                  </p>

                  {settings.enableQrisPayment && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("QRIS")}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                        paymentMethod === "QRIS"
                          ? "border-copper bg-taupe-tint/70"
                          : "border-taupe/70 bg-ivory hover:border-copper/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-copper text-white">
                          <IconQr className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-navy">
                            QRIS Instant{" "}
                            <span className="text-[11px] font-normal text-copper-dark">
                              (Simulasi)
                            </span>
                          </p>
                          <p className="text-[11px] text-slatebrand">
                            Otomatis masuk Bar & Kitchen
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          paymentMethod === "QRIS"
                            ? "border-copper bg-copper text-white"
                            : "border-taupe"
                        }`}
                      >
                        {paymentMethod === "QRIS" && <IconCheck className="h-3 w-3" />}
                      </span>
                    </button>
                  )}

                  {settings.enableCashierPayment && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("CASH_COUNTER")}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                        paymentMethod === "CASH_COUNTER"
                          ? "border-copper bg-taupe-tint/70"
                          : "border-taupe/70 bg-ivory hover:border-copper/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-taupe-soft text-navy">
                          <IconCounter className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-navy">
                            Bayar di Kasir
                          </p>
                          <p className="text-[11px] text-slatebrand">
                            Tunai / Debit / EDC di counter kasir
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          paymentMethod === "CASH_COUNTER"
                            ? "border-copper bg-copper text-white"
                            : "border-taupe"
                        }`}
                      >
                        {paymentMethod === "CASH_COUNTER" && (
                          <IconCheck className="h-3 w-3" />
                        )}
                      </span>
                    </button>
                  )}
                </div>

                {/* Totals */}
                <div className="space-y-1.5 rounded-2xl border border-taupe/70 bg-ivory-paper p-4 text-xs">
                  <div className="flex justify-between text-slatebrand">
                    <span>Subtotal</span>
                    <span className="font-medium tabular-nums text-charcoal">
                      {formatRupiah(cartSummary.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slatebrand">
                    <span>Pajak PB1 ({cartSummary.taxRate}%)</span>
                    <span className="font-medium tabular-nums text-charcoal">
                      {formatRupiah(cartSummary.taxAmount)}
                    </span>
                  </div>
                  {cartSummary.serviceAmount > 0 && (
                    <div className="flex justify-between text-slatebrand">
                      <span>Service ({cartSummary.serviceRate}%)</span>
                      <span className="font-medium tabular-nums text-charcoal">
                        {formatRupiah(cartSummary.serviceAmount)}
                      </span>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between border-t border-dashed border-taupe pt-2.5 text-sm font-bold text-navy">
                    <span>Total Bayar</span>
                    <span className="tabular-nums text-copper-dark">
                      {formatRupiah(cartSummary.grandTotal)}
                    </span>
                  </div>
                </div>

                {checkoutError && (
                  <div className="rounded-xl border border-[#A63D2F]/30 bg-[#A63D2F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A63D2F]">
                    {checkoutError}
                  </div>
                )}
              </div>

              <div className="border-t border-taupe/70 bg-ivory-paper px-5 py-3.5">
                <button
                  type="submit"
                  disabled={submitting || cart.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-copper px-5 py-3 text-sm font-semibold text-white transition hover:bg-copper-dark disabled:opacity-50"
                >
                  {submitting
                    ? "Membuat Pesanan..."
                    : paymentMethod === "QRIS"
                    ? `Bayar QRIS · ${formatRupiah(cartSummary.grandTotal)}`
                    : `Pesan (Bayar di Kasir) · ${formatRupiah(cartSummary.grandTotal)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
