import CustomRecipe from '../src/models/CustomRecipe.js';
import WeeklyPlan from '../src/models/WeeklyPlan.js';
import { validateRecipe, getCatalogue } from '../src/services/recipeCatalogue.js';
import { addDays } from '../src/services/mealPlanning.js';
import { localDate } from '../src/services/recipeMatcher.js';
// Local-only browser verification against a disposable MongoDB replica set.
// This script never reads .env and never connects to the application's database.
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import authRoutes from '../src/routes/auth.js';
import kitchenRoutes from '../src/routes/kitchen.js';
import User from '../src/models/User.js';
import Kitchen from '../src/models/Kitchen.js';
import KitchenItem from '../src/models/KitchenItem.js';
import CookingSession from '../src/models/CookingSession.js';
import ItemLog from '../src/models/ItemLog.js';
import ShoppingItem from '../src/models/ShoppingItem.js';

process.env.JWT_SECRET = randomBytes(32).toString('hex');
const database = await MongoMemoryReplSet.create({ binary: { version: '7.0.24', downloadDir: fileURLToPath(new URL('../node_modules/.cache/mongodb-binaries', import.meta.url)) }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
await mongoose.connect(database.getUri(), { dbName: 'cooktrack_disposable_browser_preview' });
await Promise.all([User.init(), Kitchen.init(), KitchenItem.init(), ShoppingItem.init(), CookingSession.init(), ItemLog.init(), CustomRecipe.init(), WeeklyPlan.init()]);
const user = await User.create({ userName: 'Alex', userEmail: 'preview@example.test', userPassword: 'not-a-login-password', phoneNumber: '0000000000', kitchenId: 'DEMO01', role: 'KitchenAdmin' });
const date = offset => { const value = new Date(); value.setUTCDate(value.getUTCDate() + offset); return value.toISOString().slice(0, 10); };
const sample = [
  ['Organic whole milk', 1.5, 'liters', 'Dairy & Eggs', 1], ['Rolled oats', 0.25, 'kg', 'Pantry Items', 30],
  ['Bananas', 3, 'Pieces', 'Fruits & Vegetable', 2], ['Baby spinach', 200, 'grams', 'Fruits & Vegetable', 1],
  ['Vine-ripened tomatoes', 0.5, 'kg', 'Fruits & Vegetable', 2], ['Eggs', 6, 'Pieces', 'Dairy & Eggs', 7],
  ['Olive oil', 0.5, 'liters', 'Pantry Items', 90], ['Salt', 100, 'grams', 'Pantry Items', 180],
  ['Dry pasta', 0.5, 'kg', 'Pantry Items', 100], ['Garlic', 30, 'grams', 'Fruits & Vegetable', 20],
  ['Greek yogurt', 200, 'grams', 'Dairy & Eggs', -2], ['Basmati rice', 0, 'kg', 'Pantry Items', 90],
];
const items = await KitchenItem.create(sample.map(([productName, quantity, unit, category, days]) => ({ kitchenId: 'DEMO01', productName, quantity, unit, category, expiryDate: date(days), storageLocation: category === 'Pantry Items' ? 'Pantry' : 'Refrigerator', lowStockThreshold: unit === 'grams' ? 50 : 0.5, refillTarget: unit === 'grams' ? 500 : 5 })));
await Kitchen.create({ kitchenId: 'DEMO01', kitchenName: 'The Sunday Kitchen', members: [String(user._id)], createdBy: String(user._id), kitchenItemIds: items.map(item => item._id) });
const saved = validateRecipe({ name: 'Our Sunday tomato toast', subtitle: 'A little family favourite, saved for the week.', minutes: 15, servings: 2, kind: 'salad', ingredients: [{ name: 'Wholemeal bread', quantity: 4, unit: 'Pieces' }, { name: 'Tomatoes', quantity: 150, unit: 'grams' }, { name: 'Olive oil', quantity: 10, unit: 'ml' }], steps: ['Toast the bread to your liking.', 'Dice the tomatoes and toss with oil.', 'Spoon the tomatoes over the toast and serve.'] });
await CustomRecipe.create({ ...saved, kitchenId: 'DEMO01', createdBy: String(user._id) });
const today = localDate('Asia/Calcutta');
const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
const weekStart = addDays(today, -((weekday + 6) % 7));
const catalogue = await getCatalogue('DEMO01');
const planned = [[0, 'breakfast', 'banana-oat-porridge'], [1, 'dinner', 'tomato-spinach-pasta'], [3, 'lunch', 'chickpea-tomato-pan'], [5, 'lunch', 'garden-egg-skillet'], [6, 'dinner', catalogue.find(recipe => recipe.isCustom).id]];
await WeeklyPlan.create({ kitchenId: 'DEMO01', weekStart, meals: planned.map(([offset, slot, recipeId]) => ({ id: randomUUID(), date: addDays(weekStart, offset), slot, servings: 2, recipeId, recipe: catalogue.find(recipe => recipe.id === recipeId), createdBy: String(user._id) })) });
const token = jwt.sign({ Id: String(user._id), KitchenId: 'DEMO01' }, process.env.JWT_SECRET, { expiresIn: '8h' });
const app = express();
app.use(cors({ origin: ['http://127.0.0.1:5176', 'http://localhost:5176', 'http://127.0.0.1:5173', 'http://localhost:5173'], credentials: true }));
app.use(express.json()); app.use(cookieParser());
app.get('/test/session', (req, res) => res.json({ token, user: { userId: String(user._id), kitchenId: 'DEMO01', username: 'Alex', email: user.userEmail, role: user.role } }));
app.get('/api/platform/announcement', (req, res) => res.json({ isSuccess: true, hasAnnouncement: false }));
app.use('/api/auth', authRoutes); app.use('/api/kitchen', kitchenRoutes);
app.use((error, req, res, next) => { void next; res.status(error.status || 500).json({ message: error.message }); });
const server = app.listen(5017, '127.0.0.1', () => console.log('Disposable API ready at http://127.0.0.1:5017. UI: http://127.0.0.1:5176/tests/live.html'));
let stopping = false;
async function stop() {
  if (stopping) return; stopping = true;
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect(); await database.stop();
}
process.once('SIGINT', () => { void stop(); });
process.once('SIGTERM', () => { void stop(); });
