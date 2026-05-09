const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  logoUrl: { type: String },
  plan: { type: String, enum: ['free', 'pro'], default: 'free' },
  videosUsed: { type: Number, default: 0 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

workspaceSchema.index({ ownerId: 1 });

module.exports = mongoose.model('Workspace', workspaceSchema);
