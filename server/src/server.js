import 'dotenv/config';
import WeeklyPlan from './models/WeeklyPlan.js';
import CustomRecipe from './models/CustomRecipe.js';
import CookingSession from './models/CookingSession.js';
import RateLimit from './models/RateLimit.js';
import connectDB from './config/db.js';
import { createApp } from './app.js';

const PORT = process.env.PORT || 5000;
if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
  throw new Error('Set distinct JWT_SECRET and JWT_REFRESH_SECRET values before starting the API.');
}
if (process.env.NODE_ENV === 'production' && (!process.env.CLIENT_URL || [process.env.JWT_SECRET, process.env.JWT_REFRESH_SECRET].some(secret => secret.length < 32 || /^(your_|replace_|change.?me)/i.test(secret)))) {
  throw new Error('Production requires CLIENT_URL and JWT secrets of at least 32 characters.');
}
await connectDB(process.env.MONGO_URI);
await Promise.all([WeeklyPlan.init(), CustomRecipe.init(), CookingSession.init(), RateLimit.init()]);
const app = createApp();
const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
