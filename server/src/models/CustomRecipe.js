import mongoose from 'mongoose';

const CustomRecipeSchema = new mongoose.Schema({
  kitchenId: { type: String, required: true, index: true },
  createdBy: { type: String, required: true },
  name: { type: String, required: true, maxlength: 100 },
  subtitle: { type: String, default: '', maxlength: 180 },
  minutes: { type: Number, required: true, min: 1, max: 240 },
  servings: { type: Number, required: true, min: 1, max: 12 },
  kind: { type: String, default: 'bowl' },
  tag: { type: String, default: 'Family recipe' },
  ingredients: [{ _id: false, id: String, name: String, quantity: Number, unit: String, category: String }],
  steps: [String],
}, { timestamps: true, optimisticConcurrency: true });
CustomRecipeSchema.index({ kitchenId: 1, updatedAt: -1 });
export default mongoose.model('CustomRecipe', CustomRecipeSchema);
