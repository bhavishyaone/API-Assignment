const mongoose = require('mongoose');

// Adapted for Cloudinary instead of S3
const videoSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  channelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Channel', default: null },
  uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'Untitled Video', trim: true },
  aiTitle: { type: String },
  summary: { type: String },

  // Cloudinary fields (replaces S3)
  cloudinaryPublicId: { type: String, required: true },
  cloudinaryUrl: { type: String, required: true },   // secure_url from Cloudinary
  thumbnailUrl: { type: String },                    // Cloudinary auto-generated thumbnail

  duration: { type: Number },     // seconds — from Cloudinary response
  size: { type: Number },         // bytes
  resolution: { type: String },

  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'READY', 'FAILED'],
    default: 'READY',             // Cloudinary uploads are immediately playable
  },
  processingError: { type: String },
}, { timestamps: true });

videoSchema.index({ workspaceId: 1, createdAt: -1 });
videoSchema.index({ uploaderId: 1 });
videoSchema.index({ channelId: 1 });
videoSchema.index({ status: 1 });

module.exports = mongoose.model('Video', videoSchema);
