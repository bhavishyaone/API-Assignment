const mongoose = require('mongoose');

const channelSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  name: { type: String, required: true, trim: true },
  isPrivate: { type: Boolean, default: false },
}, { timestamps: true });

channelSchema.index({ workspaceId: 1 });

module.exports = mongoose.model('Channel', channelSchema);
