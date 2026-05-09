const mongoose = require('mongoose');

const actionItemSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  assigneeName: { type: String },
  description: { type: String, required: true },
  dueDate: { type: Date },
  status: { type: String, enum: ['OPEN', 'DONE'], default: 'OPEN' },
}, { timestamps: true });

actionItemSchema.index({ workspaceId: 1 });
actionItemSchema.index({ assigneeId: 1 });

module.exports = mongoose.model('ActionItem', actionItemSchema);
