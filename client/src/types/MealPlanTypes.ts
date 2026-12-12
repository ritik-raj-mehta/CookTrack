import type { RecipeMatch } from './RecipeTypes';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
export type PlannedMeal = {
  id: string;
  date: string;
  slot: MealSlot;
  servings: number;
  recipeId: string;
  recipeName: string;
  kind: RecipeMatch['kind'];
  status: 'planned' | 'cooked';
  cookedAt?: string;
  currentMatch: RecipeMatch;
};
export type WeeklyIngredient = {
  id: string;
  name: string;
  unit: string;
  requiredQuantity: number;
  pantryQuantity: number;
  pendingQuantity: number;
  missingQuantity: number;
  toBuyQuantity: number;
};
export type WeeklyPlan = {
  weekStart: string;
  version: number;
  meals: PlannedMeal[];
  summary: { plannedMeals: number; cookedMeals: number; totalServings: number; ingredients: WeeklyIngredient[] };
};
