const mongoose = require('mongoose');

const decisionSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  content: { type: String, required: true },
}, { timestamps: true });

decisionSchema.index({ workspaceId: 1 });

module.exports = mongoose.model('Decision', decisionSchema);
