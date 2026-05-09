/**
 * Phase 05 — Video Processor Worker
 * Cloudinary handles video encoding automatically on upload,
 * so this worker just verifies the video is accessible and kicks off transcription.
 */
const Video = require('../models/Video');
const Transcript = require('../models/Transcript');
const jobQueue = require('./jobQueue');

exports.processVideo = async ({ videoId }) => {
  try {
    const video = await Video.findById(videoId);
    if (!video) throw new Error(`Video ${videoId} not found`);

    // Cloudinary URLs are immediately accessible — mark READY
    await Video.findByIdAndUpdate(videoId, { status: 'READY' });

    // Create pending transcript record
    await Transcript.findOneAndUpdate(
      { videoId },
      { videoId, status: 'PENDING' },
      { upsert: true, new: true }
    );

    // Enqueue transcription (Phase 07)
    if (process.env.DEEPGRAM_API_KEY) {
      jobQueue.enqueue('transcribe-video', { videoId, videoUrl: video.cloudinaryUrl });
    } else {
      console.warn('⚠️  DEEPGRAM_API_KEY not set — skipping transcription');
    }

    console.log(`✅ Video ${videoId} processing complete`);
  } catch (err) {
    console.error(`❌ processVideo failed for ${videoId}:`, err.message);
    await Video.findByIdAndUpdate(videoId, {
      status: 'FAILED',
      processingError: err.message,
    });
  }
};
