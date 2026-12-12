import { writeLimiter, expensiveLimiter } from '../middleware/rateLimits.js';
import { getMealPlan, addPlannedMeal, updatePlannedMeal, shopForWeek, cookPlannedMeal } from '../controllers/mealPlanController.js';
import express from 'express';
import kitchenCtrl from '../controllers/kitchenController.js';
import { authMiddleware, verifyKitchenAccess } from '../middleware/auth.js';
import { getRecipes, addMissingIngredients, cookRecipe, saveCustomRecipe } from '../controllers/recipeController.js';

const router = express.Router();

// Apply authMiddleware globally to all kitchen routes
router.use(authMiddleware);
router.use(writeLimiter);
router.post('/saved-recipes/:kitchenId', verifyKitchenAccess, saveCustomRecipe);
router.put('/saved-recipes/:kitchenId/:recipeId', verifyKitchenAccess, saveCustomRecipe);
router.get('/meal-plans/:kitchenId/:weekStart', verifyKitchenAccess, expensiveLimiter, getMealPlan);
router.post('/meal-plans/:kitchenId/:weekStart/meals', verifyKitchenAccess, addPlannedMeal);
router.patch('/meal-plans/:kitchenId/:weekStart/meals/:mealId', verifyKitchenAccess, updatePlannedMeal);
router.delete('/meal-plans/:kitchenId/:weekStart/meals/:mealId', verifyKitchenAccess, updatePlannedMeal);
router.post('/meal-plans/:kitchenId/:weekStart/shopping', verifyKitchenAccess, expensiveLimiter, shopForWeek);
router.post('/meal-plans/:kitchenId/:weekStart/meals/:mealId/cook', verifyKitchenAccess, expensiveLimiter, cookPlannedMeal);
router.get('/recipes/:kitchenId', verifyKitchenAccess, expensiveLimiter, getRecipes);
router.post('/recipes/:kitchenId/:recipeId/shopping', verifyKitchenAccess, expensiveLimiter, addMissingIngredients);
router.post('/recipes/:kitchenId/:recipeId/cook', verifyKitchenAccess, expensiveLimiter, cookRecipe);

// Apply verifyKitchenAccess to ensure cross-kitchen authorization
router.get('/kitchen/:kitchenId/:Id', verifyKitchenAccess, kitchenCtrl.getKitchen);

router.get('/kitchenItems/:kitchenId', verifyKitchenAccess, kitchenCtrl.getAllKitchenItemsByKitchenId);

router.get('/members/:kitchenId', verifyKitchenAccess, kitchenCtrl.getKitchenMembers);

router.post('/addItems/:kitchenId', verifyKitchenAccess, kitchenCtrl.addItemsToKitchen);

router.post('/addShoppingItems/:kitchenId', verifyKitchenAccess, kitchenCtrl.addShoppingItemsToKitchen);

router.get('/shoppingItems/:kitchenId', verifyKitchenAccess, kitchenCtrl.getAllShoppingItemsByKitchenId);

router.patch('/shoppingItem/:kitchenId/:itemId/toggle', verifyKitchenAccess, kitchenCtrl.toggleShoppingItemBought);

router.put('/shoppingItem/:kitchenId/:itemId', verifyKitchenAccess, kitchenCtrl.updateShoppingItem);

router.delete('/shoppingItem/:kitchenId/:itemId', verifyKitchenAccess, kitchenCtrl.deleteShoppingItem);

router.put('/kitchen/:kitchenId/item/:itemId', verifyKitchenAccess, kitchenCtrl.updateKitchenItem);

router.delete('/kitchen/:kitchenId/item/:itemId', verifyKitchenAccess, kitchenCtrl.deleteKitchenItem);

router.post('/leave/:kitchenId', verifyKitchenAccess, kitchenCtrl.leaveKitchen);

router.delete('/deleteKitchen/:kitchenId', verifyKitchenAccess, kitchenCtrl.deleteWholeKitchen);
router.post('/deleteKitchen/:kitchenId', verifyKitchenAccess, kitchenCtrl.deleteWholeKitchen);

router.post('/removeMember/:kitchenId/:targetUserId', verifyKitchenAccess, kitchenCtrl.removeMemberFromKitchen);
router.delete('/removeMember/:kitchenId/:targetUserId', verifyKitchenAccess, kitchenCtrl.removeMemberFromKitchen);

router.patch('/makeAdmin/:kitchenId/:targetUserId', verifyKitchenAccess, kitchenCtrl.makeMemberAdmin);

router.get('/analytics/:kitchenId', verifyKitchenAccess, expensiveLimiter, kitchenCtrl.getKitchenAnalytics);
router.post('/item-action/:kitchenId/:itemId', verifyKitchenAccess, kitchenCtrl.logItemAction);

export default router;
