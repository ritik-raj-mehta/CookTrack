import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String,
  totalHits: { type: Number, required: true },
  resetTime: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export default mongoose.model('RateLimit', schema);
