/**
 * Phase 07 — Transcription Worker (Deepgram Nova-2)
 * Uses Cloudinary URL directly — no file download needed.
 */
const { createClient } = require('@deepgram/sdk');
const Transcript = require('../models/Transcript');
const TranscriptSegment = require('../models/TranscriptSegment');
const jobQueue = require('./jobQueue');

exports.transcribeVideo = async ({ videoId, videoUrl }) => {
  if (!process.env.DEEPGRAM_API_KEY) {
    console.warn('⚠️  DEEPGRAM_API_KEY not set — skipping transcription');
    return;
  }

  const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

  try {
    await Transcript.findOneAndUpdate(
      { videoId },
      { status: 'PROCESSING' },
      { upsert: true }
    );

    console.log(`🎙️  Transcribing video ${videoId}...`);

    // Pass Cloudinary URL directly to Deepgram — no download needed
    const { result, error } = await deepgram.listen.prerecorded.transcribeUrl(
      { url: videoUrl },
      {
        model: 'nova-2',
        punctuate: true,
        diarize: true,
        utterances: true,
        language: 'en',
      }
    );

    if (error) throw new Error(`Deepgram error: ${error.message}`);

    const utterances = result?.results?.utterances ?? [];
    const fullText = utterances.map((u) => u.transcript).join(' ');

    // Upsert transcript record
    const transcript = await Transcript.findOneAndUpdate(
      { videoId },
      { status: 'COMPLETE', fullText },
      { upsert: true, new: true }
    );

    // Bulk insert segments
    if (utterances.length > 0) {
      const segments = utterances.map((u) => ({
        transcriptId: transcript._id,
        videoId,
        startMs: Math.round(u.start * 1000),
        endMs: Math.round(u.end * 1000),
        text: u.transcript,
        confidence: u.confidence,
      }));
      await TranscriptSegment.insertMany(segments);
    }

    console.log(`✅ Transcription done for ${videoId}: ${utterances.length} segments`);

    // Queue AI analysis (Phase 08)
    if (process.env.GEMINI_API_KEY && fullText.trim().length > 20) {
      jobQueue.enqueue('analyze-video', {
        videoId,
        transcriptId: transcript._id.toString(),
        fullText,
      });
    }

  } catch (err) {
    console.error(`❌ Transcription failed for ${videoId}:`, err.message);
    await Transcript.findOneAndUpdate(
      { videoId },
      { status: 'FAILED' },
      { upsert: true }
    );
  }
};
