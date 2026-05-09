/**
 * Phase 09 — Embedding Worker (Gemini text-embedding-004 — FREE, 768 dims)
 * Embeds transcript segments for semantic search via MongoDB Atlas Vector Search.
 */
const { embeddingModel } = require('../config/gemini');
const TranscriptSegment = require('../models/TranscriptSegment');

const BATCH_SIZE = 20; // Gemini free tier: 1500 req/min, be conservative

exports.embedVideo = async ({ transcriptId }) => {
  if (!process.env.GEMINI_API_KEY) {
    console.warn('⚠️  GEMINI_API_KEY not set — skipping embeddings');
    return;
  }

  try {
    const segments = await TranscriptSegment.find({
      transcriptId,
      embedding: { $exists: false },
    });

    if (!segments.length) {
      console.log(`📌 No unemedded segments for transcript ${transcriptId}`);
      return;
    }

    console.log(`🔢 Embedding ${segments.length} segments...`);

    for (let i = 0; i < segments.length; i += BATCH_SIZE) {
      const batch = segments.slice(i, i + BATCH_SIZE);

      // Gemini embeds one at a time — parallelise within batch
      const embeddings = await Promise.all(
        batch.map(async (seg) => {
          const result = await embeddingModel.embedContent(seg.text);
          return result.embedding.values; // float32[], 768 dims
        })
      );

      const bulkOps = batch.map((seg, j) => ({
        updateOne: {
          filter: { _id: seg._id },
          update: { $set: { embedding: embeddings[j] } },
        },
      }));

      await TranscriptSegment.bulkWrite(bulkOps);
      console.log(`  Embedded batch ${Math.floor(i / BATCH_SIZE) + 1}`);

      // Respect free-tier rate limits
      if (i + BATCH_SIZE < segments.length) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    console.log(`✅ Embeddings done for transcript ${transcriptId}`);
  } catch (err) {
    console.error('❌ Embedding failed:', err.message);
  }
};
