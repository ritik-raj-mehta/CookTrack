export type RecipeAllocation = {
  itemId: string;
  productName: string;
  quantity: number;
  unit: string;
  expiryDate: string | null;
};
export type RecipeIngredient = {
  id: string;
  name: string;
  unit: string;
  requiredQuantity: number;
  baseQuantity: number;
  availableQuantity: number;
  missingQuantity: number;
  unitMismatch: boolean;
  usesExpiringSoon: boolean;
  allocations: RecipeAllocation[];
};
export type RecipeMatch = {
  isCustom?: boolean;
  createdBy?: string;
  version?: number;
  id: string;
  name: string;
  subtitle: string;
  minutes: number;
  servings: number;
  baseServings: number;
  kind: 'skillet' | 'chickpea' | 'pasta' | 'bowl' | 'oats' | 'paneer' | 'salad';
  tag: string;
  steps: string[];
  ingredients: RecipeIngredient[];
  canCook: boolean;
  missingCount: number;
  matchPercentage: number;
  expiringIngredientCount: number;
};
