export const KITCHEN_CATEGORIES = [
  "Fruits & Vegetable",
  "Dairy & Eggs",
  "Meat & Poultry",
  "Seafood",
  "Pantry Items",
  "Frozen Fruits",
  "Beverages",
  "Snacks",
  "Condiment & Sauces",
  "Baking Supplies",
] as const;

export const KITCHEN_UNITS = [
  "Pieces",
  "kg",
  "grams",
  "liters",
  "ml",
  "cups",
  "cans",
  "bottles",
  "package",
] as const;

export const STORAGE_LOCATIONS = [
  "Pantry",
  "Refrigerator",
  "Freezer",
  "Cupboard",
  "Counter",
  "Spice Rack",
  "Wine Rack",
  "Kitchen Cabinet",
] as const;

export const EXPIRY_PRESETS = [
  { label: "+3 Days", days: 3 },
  { label: "+7 Days", days: 7 },
  { label: "+14 Days", days: 14 },
  { label: "+1 Month", days: 30 },
] as const;

export const QUICK_PANTRY_STAPLES = [
  { productName: "Whole Milk", category: "Dairy & Eggs", quantity: 1, unit: "liters", storageLocation: "Refrigerator", days: 5 },
  { productName: "Farm Eggs", category: "Dairy & Eggs", quantity: 12, unit: "Pieces", storageLocation: "Refrigerator", days: 14 },
  { productName: "Basmati Rice", category: "Pantry Items", quantity: 5, unit: "kg", storageLocation: "Pantry", days: 180 },
  { productName: "Vine Tomatoes", category: "Fruits & Vegetable", quantity: 1, unit: "kg", storageLocation: "Refrigerator", days: 5 },
  { productName: "Olive Oil", category: "Condiment & Sauces", quantity: 1, unit: "bottles", storageLocation: "Pantry", days: 180 },
  { productName: "Brown Bread", category: "Baking Supplies", quantity: 1, unit: "package", storageLocation: "Pantry", days: 5 },
] as const;

export const QUICK_SHOPPING_STAPLES = [
  { name: "Milk", neededQuantity: 2, unit: "liters" },
  { name: "Eggs", neededQuantity: 12, unit: "Pieces" },
  { name: "Bread", neededQuantity: 1, unit: "package" },
  { name: "Tomatoes", neededQuantity: 1, unit: "kg" },
  { name: "Onions", neededQuantity: 1, unit: "kg" },
  { name: "Greek Yogurt", neededQuantity: 2, unit: "cups" },
] as const;

export function getFutureDateString(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function normalizeDateInputValue(value?: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (match) return match[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}
