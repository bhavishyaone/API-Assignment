const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const workspaceInviteSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true, default: () => nanoid(32) },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['ADMIN', 'MEMBER'], default: 'MEMBER' },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date },
}, { timestamps: true });

workspaceInviteSchema.index({ workspaceId: 1 });

module.exports = mongoose.model('WorkspaceInvite', workspaceInviteSchema);
