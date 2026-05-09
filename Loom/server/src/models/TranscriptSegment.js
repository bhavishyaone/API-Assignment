const mongoose = require('mongoose');

const transcriptSegmentSchema = new mongoose.Schema({
  transcriptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transcript', required: true },
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  startMs: { type: Number, required: true },
  endMs: { type: Number, required: true },
  text: { type: String, required: true },
  confidence: { type: Number },
  embedding: { type: [Number], default: undefined }, // 1536 dims — Atlas Vector Search
});

transcriptSegmentSchema.index({ transcriptId: 1 });

module.exports = mongoose.model('TranscriptSegment', transcriptSegmentSchema);
