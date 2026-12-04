export type Station = "BAR" | "KITCHEN";

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "PREPARING"
  | "READY_TO_SERVE"
  | "COMPLETED"
  | "CANCELLED";

export type ItemStatus = "QUEUED" | "PREPARING" | "READY" | "SERVED";

export type PaymentMethod = "QRIS" | "CASH_COUNTER";

export type PaymentStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELLED";

export type OrderType = "DINE_IN" | "TAKEAWAY";

export interface StoreSettings {
  brandName: string;
  tagline: string;
  instagram: string;
  address: string;
  whatsapp: string;
  openingHours: string;
  taxRatePercent: number;
  serviceChargePercent: number;
  isOpen: boolean;
  enableQrisPayment: boolean;
  enableCashierPayment: boolean;
}

export interface DiningTable {
  id: string;
  number: string;
  label: string;
  area: "Indoor" | "Outdoor" | "Smoking" | "VIP";
  qrToken: string;
  isActive: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  station: Station;
  sortOrder: number;
}

export interface ModifierOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  required: boolean;
  maxSelect: number;
  options: ModifierOption[];
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  basePrice: number;
  priceDisplayNote?: string;
  station: Station;
  isSignature: boolean;
  isSpicy: boolean;
  isAvailable: boolean;
  modifierGroupIds: string[];
  imageUrl?: string;
}

export interface SelectedModifier {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  station: Station;
  itemStatus: ItemStatus;
  modifiers: SelectedModifier[];
  notes: string;
}

export interface Order {
  id: string;
  orderCode: string;
  tableId: string | null;
  tableLabel: string;
  areaName: string;
  customerName: string;
  customerWhatsapp: string;
  orderType: OrderType;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  qrisPayload: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  serviceRatePercent: number;
  serviceAmount: number;
  grandTotal: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseState {
  settings: StoreSettings;
  tables: DiningTable[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  menuItems: MenuItem[];
  orders: Order[];
  orderSequence: number;
}
