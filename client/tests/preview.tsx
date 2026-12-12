// Development-only fixture. Vite's production entry does not import this file.
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import axios, { type AxiosAdapter } from 'axios';
import App from '../src/App';
import { store } from '../src/stores/store';
import apiClient from '../src/services/api';
import { expiryDays } from '../src/utils/inventory';
import '../src/index.css';

const date = (offset: number) => {
  const value = new Date(); value.setDate(value.getDate() + offset);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const fixtureItems = [
  { _id: 'milk', productName: 'Organic whole milk', quantity: 1.5, unit: 'liters', category: 'Dairy & Eggs', storageLocation: 'Refrigerator', expiryDate: date(0), lowStockThreshold: 0.5, refillTarget: 2 },
  { _id: 'spinach', productName: 'Baby spinach', quantity: 250, unit: 'grams', category: 'Fruits & Vegetable', storageLocation: 'Refrigerator', expiryDate: date(1), lowStockThreshold: 100, refillTarget: 500 },
  { _id: 'tomato', productName: 'Vine-ripened tomatoes', quantity: 0.5, unit: 'kg', category: 'Fruits & Vegetable', storageLocation: 'Counter', expiryDate: date(2), lowStockThreshold: 0.75, refillTarget: 2 },
  { _id: 'yogurt', productName: 'Greek yogurt', quantity: 2, unit: 'Pieces', category: 'Dairy & Eggs', storageLocation: 'Refrigerator', expiryDate: date(-2) },
  { _id: 'rice', productName: 'Basmati rice', quantity: 0, unit: 'kg', category: 'Pantry Items', storageLocation: 'Pantry', expiryDate: date(20), lowStockThreshold: 1, refillTarget: 5 },
].map(item => ({ ...item, notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
let preferences = { enabled: true, daysAhead: 3 };
const params = new URLSearchParams(location.search);
const items = params.has('empty') ? [] : fixtureItems;
const adapter: AxiosAdapter = async config => {
  let data: unknown = { isSuccess: true };
  const url = config.url || '';
  if (url.includes('/meal-plans/')) return { data: { isSuccess: true, data: { weekStart: url.split('/').pop(), version: 0, meals: [], summary: { plannedMeals: 0, cookedMeals: 0, totalServings: 0, ingredients: [] } } }, status: 200, statusText: 'OK', headers: {}, config };
  // Recipe interactions are verified against the real disposable API in live.html.
  if (url.includes('/recipes/')) return { data: { isSuccess: true, data: [] }, status: 200, statusText: 'OK', headers: {}, config };
  if (url.includes('/auth/me')) data = { email: 'preview@example.test', username: 'Alex', role: 'KitchenAdmin', kitchenId: 'DEMO01', userId: 'preview-member' };
  else if (url.includes('/expiry-reminders')) {
    if (config.method === 'put') preferences = JSON.parse(config.data);
    data = { isSuccess: true, preferences };
  } else if (url.includes('/item-action/')) {
    const item = items.find(value => url.endsWith(value._id))!;
    const body = JSON.parse(config.data);
    const mass = body.unit === 'grams' && item.unit === 'kg' ? 0.001 : body.unit === 'ml' && item.unit === 'liters' ? 0.001 : 1;
    const quantity = body.quantityUsed * mass;
    if (quantity <= 0 || quantity > item.quantity) throw new Error('Insufficient stock');
    item.quantity = Number((item.quantity - quantity).toFixed(6));
    data = { isSuccess: true, data: { ...item }, remainingQuantity: item.quantity };
  } else if (url.includes('/kitchenItems/')) data = { isSuccess: true, data: items.map(item => ({ ...item })) };
  else if (url.includes('/shoppingItems/')) data = { isSuccess: true, data: [] };
  else if (url.includes('/kitchen/kitchen/')) data = { isSuccess: true, data: { kitchenName: 'The Sunday Kitchen', kitchenId: 'DEMO01', kitchenItemIds: items.map(item => ({ ...item })) } };
  else if (url.includes('/announcement')) data = { isSuccess: true, hasAnnouncement: false };
  else if (url.includes('/item/') && config.method === 'put') {
    const index = items.findIndex(item => url.endsWith(item._id));
    items[index] = { ...items[index], ...JSON.parse(config.data) };
    data = { isSuccess: true, data: { ...items[index] } };
  }
  return { data, status: 200, statusText: 'OK', headers: {}, config };
};
apiClient.defaults.adapter = adapter;
axios.defaults.adapter = adapter;
// Guard the important today boundary in the same timezone used by the UI.
console.assert(expiryDays(date(0)) === 0, 'Expiry today must remain visible');
createRoot(document.getElementById('root')!).render(<Provider store={store}><MemoryRouter initialEntries={[params.get('page') || '/dashboard']}><App /></MemoryRouter></Provider>);
