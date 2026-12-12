import mongoose from 'mongoose';

const CookingSessionSchema = new mongoose.Schema({
  kitchenId: { type: String, required: true },
  userId: { type: String, required: true },
  requestId: { type: String, required: true },
  recipeId: { type: String, required: true },
  recipeName: { type: String, required: true },
  servings: { type: Number, required: true },
  consumedItems: [{ _id: false, itemId: mongoose.Schema.Types.ObjectId, productName: String, quantity: Number, unit: String }],
}, { timestamps: true });

CookingSessionSchema.index({ kitchenId: 1, requestId: 1 }, { unique: true });
CookingSessionSchema.index({ kitchenId: 1, createdAt: -1 });
export default mongoose.model('CookingSession', CookingSessionSchema);
