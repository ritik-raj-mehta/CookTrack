import mongoose from 'mongoose';

const MealSchema = new mongoose.Schema({
  _id: false,
  id: { type: String, required: true },
  date: { type: String, required: true },
  slot: { type: String, enum: ['breakfast', 'lunch', 'dinner'], required: true },
  servings: { type: Number, min: 1, max: 12, required: true },
  recipeId: { type: String, required: true },
  // Only the server copies a validated catalogue recipe into this snapshot.
  recipe: { type: mongoose.Schema.Types.Mixed, required: true },
  createdBy: { type: String, required: true },
  status: { type: String, enum: ['planned', 'cooked'], default: 'planned' },
  cookedAt: Date,
  cookingSessionId: mongoose.Schema.Types.ObjectId,
});
const WeeklyPlanSchema = new mongoose.Schema({
  kitchenId: { type: String, required: true },
  weekStart: { type: String, required: true },
  meals: { type: [MealSchema], default: [] },
}, { timestamps: true, optimisticConcurrency: true });
WeeklyPlanSchema.index({ kitchenId: 1, weekStart: 1 }, { unique: true });
export default mongoose.model('WeeklyPlan', WeeklyPlanSchema);
