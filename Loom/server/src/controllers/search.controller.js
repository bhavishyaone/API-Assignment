const { embeddingModel } = require('../config/gemini');
const TranscriptSegment = require('../models/TranscriptSegment');
const Video = require('../models/Video');

// GET /api/search?q=&workspaceId=
exports.search = async (req, res) => {
  const { q, workspaceId } = req.query;
  if (!q?.trim() || !workspaceId) {
    return res.status(400).json({ error: 'q and workspaceId are required' });
  }

  if (!process.env.GEMINI_API_KEY) {
    // Fallback: basic text search on fullText field
    const transcripts = await require('../models/Transcript')
      .find({ fullText: { $regex: q, $options: 'i' } })
      .populate({ path: 'videoId', match: { workspaceId } })
      .limit(10);

    const results = transcripts
      .filter((t) => t.videoId)
      .map((t) => ({
        text: t.fullText?.slice(0, 200),
        videoId: t.videoId._id,
        video: { title: t.videoId.title, aiTitle: t.videoId.aiTitle },
        startMs: 0,
      }));
    return res.json(results);
  }

  // 1. Embed the query with Gemini
  const embeddingResult = await embeddingModel.embedContent(q.trim());
  const queryVector = embeddingResult.embedding.values;

  // 2. Get workspace video IDs for scoping (security: users only see their workspace)
  const workspaceVideos = await Video.find({ workspaceId }).select('_id');
  const videoIds = workspaceVideos.map((v) => v._id);

  if (!videoIds.length) return res.json([]);

  // 3. Atlas Vector Search — requires index named "vector_index" on transcriptsegments collection
  // Create it in MongoDB Atlas UI → Search → Create Search Index (see README)
  const results = await TranscriptSegment.aggregate([
    {
      $vectorSearch: {
        index: 'vector_index',
        path: 'embedding',
        queryVector,
        numCandidates: 100,
        limit: 10,
        filter: { videoId: { $in: videoIds } },
      },
    },
    {
      $lookup: {
        from: 'videos',
        localField: 'videoId',
        foreignField: '_id',
        as: 'video',
      },
    },
    { $unwind: '$video' },
    {
      $project: {
        text: 1,
        startMs: 1,
        videoId: 1,
        'video.aiTitle': 1,
        'video.title': 1,
        'video.thumbnailUrl': 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);

  res.json(results);
};
