const mongoose = require('mongoose');

const transcriptSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true, unique: true },
  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'COMPLETE', 'FAILED'],
    default: 'PENDING',
  },
  language: { type: String, default: 'en' },
  fullText: { type: String },
}, { timestamps: true });


module.exports = mongoose.model('Transcript', transcriptSchema);
