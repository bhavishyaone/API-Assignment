const mongoose = require('mongoose');

const blockerSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  content: { type: String, required: true },
  resolved: { type: Boolean, default: false },
}, { timestamps: true });

blockerSchema.index({ workspaceId: 1 });

module.exports = mongoose.model('Blocker', blockerSchema);
