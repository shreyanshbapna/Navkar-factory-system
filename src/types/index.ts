export type Role =
  | "USER"
  | "EMPLOYEE"
  | "OWNER"
  | "SHOPKEEPER"
  | "LABOUR"
  | "ADMIN";

export type OrderStatus =
  | "PENDING"
  | "IN_PRODUCTION"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "CASH" | "UPI" | "CARD" | "CHEQUE";

export interface User {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  role: Role;
  dueAmount: number;
  ordersCount?: number;
  paymentsCount?: number;
  labourChargesCount?: number;
  totalLabourPayable?: number;
  createdAt?: string;
  updatedAt?: string;
  orders?: Order[];
  payments?: Payment[];
  labourCharges?: LabourCharge[];
}

export type ProductType = "FURNITURE" | "RAW_MATERIAL";

export interface Product {
  id: number;
  name: string;
  category?: string | null;
  productType?: ProductType;
  price?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  quantity: number;
  isLowStock?: boolean;
  isOutOfStock?: boolean;
  orderItemsCount?: number;
  labourChargesCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
  product?: Product;
}

export interface Order {
  id: number;
  userId: number;
  status: OrderStatus;
  totalAmount: number;
  paidAmount?: number;
  dueAmount?: number;
  shippingAddress?: string | null;
  paymentMethod?: string | null;
  createdAt: string;
  updatedAt?: string;
  user?: User;
  items?: OrderItem[];
}

export interface Payment {
  id: number;
  userId: number;
  amount: number;
  method: PaymentMethod;
  note: string | null;
  paidAt: string;
  user?: User;
}

export interface LabourCharge {
  id: number;
  productId: number;
  labourId: number;
  chargeAmount: number;
  unitsBuilt?: number;
  ratePerUnit?: number;
  workDate: string;
  labour?: User;
  product?: Product;
}

export interface DashboardData {
  kpis: {
    totalRevenue: number;
    totalDueAmount: number;
    totalPayments: number;
    totalLabourCharges: number;
    totalProducts: number;
    totalStock: number;
    lowStockCount: number;
    totalOrders: number;
    activeOrdersCount: number;
  };
  orderStatusCounts: {
    PENDING: number;
    IN_PRODUCTION: number;
    READY: number;
    DELIVERED: number;
    CANCELLED: number;
  };
  recentOrders: Array<{
    id: number;
    userName: string;
    userPhone: string;
    status: OrderStatus;
    totalAmount: number;
    createdAt: string;
  }>;
  recentPayments: Array<{
    id: number;
    userName: string;
    amount: number;
    method: PaymentMethod;
    note: string | null;
    paidAt: string;
  }>;
  recentLabourCharges: Array<{
    id: number;
    labourName: string;
    productName: string;
    chargeAmount: number;
    workDate: string;
  }>;
  topDueCustomers: Array<{
    id: number;
    name: string;
    phone: string | null;
    role: Role;
    dueAmount: number;
  }>;
  lowStockProducts: Array<{
    id: number;
    name: string;
    quantity: number;
  }>;
}

export interface ChannelMetrics {
  revenue: number;
  ordersCount: number;
  unitsSold: number;
  averageOrderValue: number;
  percentage: number;
  activeBuyersCount?: number;
}

export interface MonthData {
  monthIndex: number;
  monthName: string;
  fullMonthName: string;
  retailRevenue: number;
  retailOrdersCount: number;
  retailUnitsSold: number;
  shopkeeperRevenue: number;
  shopkeeperOrdersCount: number;
  shopkeeperUnitsSold: number;
  totalRevenue: number;
  totalOrdersCount: number;
  totalUnitsSold: number;
  expenditure: number;
  netProfit: number;
}

export interface ExpenditureBreakdown {
  labourCharges: number;
  materialCost: number;
  operatingOverhead: number;
  totalExpenditure: number;
  netProfit: number;
  profitMargin: number;
}

export interface ExpenditureAnalysis {
  thisMonth: ExpenditureBreakdown;
  fullYear: ExpenditureBreakdown;
  labourTicketsCount: number;
}

export interface BuyerPerformance {
  userId: number;
  name: string;
  phone: string | null;
  role: Role;
  totalSpent: number;
  ordersCount: number;
  unitsPurchased: number;
}

export interface ThisMonthAnalysis {
  monthName: string;
  year: number;
  monthIndex: number;
  totalRevenue: number;
  totalOrdersCount: number;
  totalUnitsSold: number;
  retail: ChannelMetrics;
  shopkeeper: ChannelMetrics;
}

export interface FullYearAnalysis {
  year: number;
  totalYearRevenue: number;
  totalYearOrdersCount: number;
  totalYearUnitsSold: number;
  retail: ChannelMetrics;
  shopkeeper: ChannelMetrics;
  monthlyBreakdown: MonthData[];
  bestMonth: {
    monthName: string;
    revenue: number;
  };
}

export interface OrderAnalytics {
  thisMonth: ThisMonthAnalysis;
  fullYear: FullYearAnalysis;
  overall: {
    totalRevenue: number;
    totalOrdersCount: number;
    totalUnitsSold: number;
    retail: ChannelMetrics;
    shopkeeper: ChannelMetrics;
  };
  expenditure: ExpenditureAnalysis;
  topRetailBuyers?: BuyerPerformance[];
  topShopkeepers?: BuyerPerformance[];
  recentOrders?: Array<{
    id: number;
    customerName: string;
    customerRole: Role;
    channelLabel: "Retail (Customer)" | "Shopkeeper";
    totalAmount: number;
    itemsCount: number;
    status: OrderStatus;
    date: string;
    paymentMethod: string | null;
  }>;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
