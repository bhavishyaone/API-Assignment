const cloudinary = require('../config/cloudinary');
const Video = require('../models/Video');
const Transcript = require('../models/Transcript');
const TranscriptSegment = require('../models/TranscriptSegment');
const ActionItem = require('../models/ActionItem');
const Decision = require('../models/Decision');
const Blocker = require('../models/Blocker');
const jobQueue = require('../workers/jobQueue');

// POST /api/videos/upload-signature
exports.getUploadSignature = async (req, res) => {
  const { workspaceId } = req.body;
  if (!workspaceId) return res.status(400).json({ error: 'workspaceId is required' });

  const timestamp = Math.round(Date.now() / 1000);
  const folder = `loom/videos/${workspaceId}`;

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET
  );

  res.json({
    signature,
    timestamp,
    folder,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  });
};

// POST /api/videos/confirm
exports.confirmUpload = async (req, res) => {
  const {
    cloudinaryPublicId, cloudinaryUrl, thumbnailUrl,
    duration, workspaceId, channelId, title,
  } = req.body;

  if (!cloudinaryPublicId || !cloudinaryUrl || !workspaceId) {
    return res.status(400).json({ error: 'cloudinaryPublicId, cloudinaryUrl, workspaceId required' });
  }

  const video = await Video.create({
    workspaceId,
    channelId: channelId || null,
    uploaderId: req.user.userId,
    cloudinaryPublicId,
    cloudinaryUrl,
    thumbnailUrl: thumbnailUrl ||
      `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/so_auto,w_640,h_360,c_fill,f_jpg/${cloudinaryPublicId}.jpg`,
    duration: duration || null,
    title: title || 'Untitled Video',
    status: 'READY',
  });

  // Kick off processing pipeline
  jobQueue.enqueue('process-video', { videoId: video._id.toString(), videoUrl: cloudinaryUrl });

  res.status(201).json(video);
};

// GET /api/videos/:id
exports.getVideo = async (req, res) => {
  const video = await Video.findById(req.params.id)
    .populate('uploaderId', 'name avatarUrl')
    .populate('channelId', 'name');
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
};

// GET /api/videos
exports.listVideos = async (req, res) => {
  const { workspaceId, channelId, cursor, limit = 20 } = req.query;
  if (!workspaceId) return res.status(400).json({ error: 'workspaceId is required' });

  const query = { workspaceId };
  if (channelId) query.channelId = channelId;
  if (cursor) query._id = { $lt: cursor };

  const videos = await Video.find(query)
    .sort({ _id: -1 })
    .limit(parseInt(limit) + 1)
    .populate('uploaderId', 'name avatarUrl');

  const hasMore = videos.length > parseInt(limit);
  const results = hasMore ? videos.slice(0, -1) : videos;
  const nextCursor = hasMore ? results[results.length - 1]._id : null;

  res.json({ videos: results, nextCursor, hasMore });
};

// DELETE /api/videos/:id
exports.deleteVideo = async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  try {
    await cloudinary.uploader.destroy(video.cloudinaryPublicId, { resource_type: 'video' });
  } catch (e) {
    console.error('Cloudinary delete error:', e.message);
  }

  await video.deleteOne();
  res.json({ message: 'Video deleted' });
};

// POST /api/videos/:id/transcribe  — retry/trigger transcription manually
exports.retryTranscription = async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  if (!process.env.DEEPGRAM_API_KEY) {
    return res.status(503).json({ error: 'DEEPGRAM_API_KEY not configured on server' });
  }

  // Reset transcript to PENDING
  await Transcript.findOneAndUpdate(
    { videoId: req.params.id },
    { videoId: req.params.id, status: 'PENDING', fullText: null },
    { upsert: true }
  );

  // Clear old segments
  await TranscriptSegment.deleteMany({ videoId: req.params.id });

  // Enqueue fresh transcription
  jobQueue.enqueue('transcribe-video', {
    videoId: video._id.toString(),
    videoUrl: video.cloudinaryUrl,
  });

  res.json({ message: 'Transcription queued', videoId: video._id });
};

// POST /api/videos/admin/re-embed-all — backfill embeddings for all transcripts
exports.reEmbedAll = async (req, res) => {
  const { workspaceId } = req.body;
  if (!workspaceId) return res.status(400).json({ error: 'workspaceId is required' });

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'GEMINI_API_KEY not configured' });
  }

  // Find all transcripts for workspace videos
  const videos = await Video.find({ workspaceId }).select('_id');
  const videoIds = videos.map(v => v._id.toString());

  if (!videoIds.length) return res.json({ message: 'No videos found', queued: 0 });

  // Find transcripts that have segments without embeddings
  const transcripts = await Transcript.find({ videoId: { $in: videoIds }, status: 'COMPLETE' });

  let queued = 0;
  for (const t of transcripts) {
    const unembedded = await TranscriptSegment.countDocuments({
      transcriptId: t._id,
      embedding: { $exists: false },
    });
    if (unembedded > 0) {
      jobQueue.enqueue('embed-video', { transcriptId: t._id.toString() });
      queued++;
    }
  }

  res.json({ message: `Queued ${queued} transcript(s) for re-embedding`, queued });
};




// PATCH /api/videos/:id
exports.updateVideo = async (req, res) => {
  const { title, channelId } = req.body;
  const video = await Video.findByIdAndUpdate(
    req.params.id,
    { ...(title && { title }), ...(channelId !== undefined && { channelId }) },
    { new: true }
  );
  if (!video) return res.status(404).json({ error: 'Video not found' });
  res.json(video);
};

// GET /api/videos/:id/transcript
exports.getTranscript = async (req, res) => {
  const transcript = await Transcript.findOne({ videoId: req.params.id });
  if (!transcript) return res.json({ status: 'PENDING', segments: [] });

  const segments = await TranscriptSegment.find({ transcriptId: transcript._id })
    .sort({ startMs: 1 })
    .select('-embedding'); // never send embedding vectors to client

  res.json({ ...transcript.toObject(), segments });
};

// GET /api/videos/:id/ai
exports.getAiData = async (req, res) => {
  const video = await Video.findById(req.params.id).select('aiTitle summary status');
  if (!video) return res.status(404).json({ error: 'Video not found' });

  const [actionItems, decisions, blockers] = await Promise.all([
    ActionItem.find({ videoId: req.params.id }).populate('assigneeId', 'name avatarUrl').sort({ createdAt: 1 }),
    Decision.find({ videoId: req.params.id }).sort({ createdAt: 1 }),
    Blocker.find({ videoId: req.params.id }).sort({ createdAt: 1 }),
  ]);

  res.json({
    aiTitle: video.aiTitle,
    summary: video.summary,
    actionItems,
    decisions,
    blockers,
  });
};

// POST /api/videos/:id/action-items/:itemId/toggle
exports.toggleActionItem = async (req, res) => {
  const item = await ActionItem.findById(req.params.itemId);
  if (!item) return res.status(404).json({ error: 'Action item not found' });
  item.status = item.status === 'OPEN' ? 'DONE' : 'OPEN';
  await item.save();
  res.json(item);
};
