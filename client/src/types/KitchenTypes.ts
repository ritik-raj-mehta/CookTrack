export type ProductTypes = {
  _id?: string;
  category: string;
  expiryDate: string;
  notes: string;
  productName: string;
  quantity: number;
  lowStockThreshold?: number;
  refillTarget?: number;
  storageLocation: string;
  unit: string;
  productId?: string;
};

export type KitchenItem = {
  _id: string;
  productName: string;
  quantity: number;
  lowStockThreshold?: number;
  refillTarget?: number;
  unit: string;
  category: string;
  createdAt: string;   // ISO date
  updatedAt: string;   // ISO date
  expiryDate?: string; // ISO date, optional
  storageLocation: string;
  notes?: string;
};

export type ItemsTypes = {
  restockItemId?: string;
  _id?: string;
  productName: string;
  category: string;
  quantity: number;
  lowStockThreshold?: number;
  refillTarget?: number;
  unit: string;
  storageLocation: string;
  expiryDate: string;
  notes: string;
  createdAt?: string;
};

export type KitchenMember = {
  _id: string;
  userName: string;
  userEmail: string;
  role: string;
  phoneNumber?: string;
  createdAt: string;
};

export type ShoppingItemInput = {
  pantryItemId?: string;
  name: string;
  neededQuantity: number;
  unit: string;
  notes?: string;
};

export type ShoppingItem = {
  pantryItemId?: string;
  _id: string;
  kitchenId?: string;
  name: string;
  neededQuantity: number;
  unit: string;
  notes?: string;
  isBought?: boolean;
  createdAt: string;
  updatedAt?: string;
};

export type KitchenData = {
  _id?: string;
  kitchenName: string;
  kitchenId: string;
  createdBy?: string;
  members?: string[];
  kitchenItemIds?: KitchenItem[];
  kitchenShoppingItemIds?: ShoppingItem[];
};

export type MonthlyTrend = {
  month: string;
  year: number;
  consumed: number;
  wasted: number;
  restocked: number;
  saved: number;
};

export type CategoryStat = {
  category: string;
  count: number;
  percentage?: number;
};

export type StorageStat = {
  location: string;
  count: number;
  percentage?: number;
};

export type ActivityLog = {
  _id: string;
  productName: string;
  category: string;
  quantity: number;
  unit: string;
  action: 'consumed' | 'wasted' | 'restocked';
  userName: string;
  loggedAt: string;
};

export type AnalyticsData = {
  inventoryHealth: {
    totalProducts: number;
    totalUnits: number;
    freshCount: number;
    expiringSoonCount: number;
    expiredCount: number;
    atRiskValue: number;
  };
  wasteStats: {
    totalConsumed: number;
    totalWasted: number;
    totalRestocked: number;
    consumedRatio: number;
    moneySaved: number;
    moneyWasted: number;
    ecoScore: string;
    ecoLabel: string;
  };
  monthlyTrends: MonthlyTrend[];
  topWastedCategories: CategoryStat[];
  categoryDistribution: CategoryStat[];
  storageDistribution: StorageStat[];
  recentActivity: ActivityLog[];
};
