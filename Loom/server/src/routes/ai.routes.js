const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { chatModel, embeddingModel } = require('../config/gemini');
const TranscriptSegment = require('../models/TranscriptSegment');
const Video = require('../models/Video');
const AiChatSession = require('../models/AiChatSession');

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// POST /api/ai/chat  (SSE streaming)
router.post('/chat', verifyToken, async (req, res) => {
  const { message, workspaceId, history = [], sessionId } = req.body;

  if (!message?.trim() || !workspaceId) {
    return res.status(400).json({ error: 'message and workspaceId are required' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'GEMINI_API_KEY not configured' });
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    // 1. Get workspace video IDs (workspace isolation)
    const workspaceVideos = await Video.find({ workspaceId }).select('_id');
    const videoIds = workspaceVideos.map((v) => v._id);

    let contextText = '';
    let contextDocs = [];

    if (videoIds.length > 0) {
      // 2. Embed the user query for vector search
      let queryVector = null;
      try {
        const embeddingResult = await embeddingModel.embedContent(message.trim());
        queryVector = embeddingResult.embedding.values;
      } catch (embErr) {
        console.warn('⚠️  Query embedding failed:', embErr.message);
      }

      // 3. Try Atlas Vector Search first, fall back to full-text retrieval
      if (queryVector) {
        try {
          contextDocs = await TranscriptSegment.aggregate([
            {
              $vectorSearch: {
                index: 'vector_index',
                path: 'embedding',
                queryVector,
                numCandidates: 50,
                limit: 5,
                filter: { videoId: { $in: videoIds } },
              },
            },
            { $lookup: { from: 'videos', localField: 'videoId', foreignField: '_id', as: 'video' } },
            { $unwind: '$video' },
            { $project: { text: 1, startMs: 1, videoId: 1, 'video.aiTitle': 1, 'video.title': 1 } },
          ]);
        } catch (vectorErr) {
          console.warn('⚠️  Vector search unavailable:', vectorErr.message);
        }
      }

      // 4. If vector search returned nothing, fall back to full transcript retrieval
      if (contextDocs.length === 0) {
        console.log('📄 Using full transcript fallback for AI context');
        const Transcript = require('../models/Transcript');
        const transcripts = await Transcript.find({
          videoId: { $in: videoIds },
          status: 'COMPLETE',
          fullText: { $exists: true, $ne: null },
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('videoId fullText');

        // Fetch video titles
        const videoDetails = await Video.find({ _id: { $in: transcripts.map(t => t.videoId) } })
          .select('_id title aiTitle');
        const videoMap = Object.fromEntries(videoDetails.map(v => [v._id.toString(), v]));

        contextDocs = transcripts.map(t => ({
          text: t.fullText?.slice(0, 2000) || '',
          startMs: 0,
          videoId: t.videoId,
          video: {
            title: videoMap[t.videoId?.toString()]?.title || 'Video',
            aiTitle: videoMap[t.videoId?.toString()]?.aiTitle || null,
          },
        })).filter(d => d.text.length > 0);
      }

      contextText = contextDocs
        .map((d, i) => `[Source ${i + 1}: "${d.video.aiTitle || d.video.title}" at ${formatMs(d.startMs)}]\n${d.text}`)
        .join('\n\n');
    }


    // 4. Build conversation history (last 6 turns)
    const recentHistory = history.slice(-6).map((m) =>
      `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
    ).join('\n');

    const prompt = `You are an AI knowledge assistant for a team's video library on Loom.
Answer questions ONLY using the provided context from video transcripts. 
Cite sources as [Source N] when referencing them.
If the answer isn't in the context, say so clearly — do not make up information.

${contextDocs.length > 0 ? `Context from video transcripts:\n${contextText}` : 'No video transcripts available yet.'}

${recentHistory ? `Recent conversation:\n${recentHistory}` : ''}

User question: ${message}

Answer:`;

    // 5. Stream response using Gemini
    const streamResult = await chatModel.generateContentStream(prompt);
    let fullText = '';

    for await (const chunk of streamResult.stream) {
      const text = chunk.text();
      if (text) {
        fullText += text;
        send({ text });
      }
    }

    // 6. Send citations & done signal
    send({ citations: contextDocs, done: true });
    res.end();

    // 7. Persist session (optional)
    if (sessionId) {
      await AiChatSession.findByIdAndUpdate(
        sessionId,
        {
          $push: {
            messages: [
              { role: 'user', content: message },
              { role: 'assistant', content: fullText },
            ],
          },
        },
        { upsert: false }
      );
    }

  } catch (err) {
    console.error('AI chat error:', err.message);
    send({ error: err.message, done: true });
    res.end();
  }
});

// POST /api/ai/sessions — create a new chat session
router.post('/sessions', verifyToken, async (req, res) => {
  const { workspaceId, title } = req.body;
  const session = await AiChatSession.create({
    workspaceId,
    userId: req.user.userId,
    title: title || 'New Chat',
    messages: [],
  });
  res.status(201).json(session);
});

// GET /api/ai/sessions — list user's chat sessions
router.get('/sessions', verifyToken, async (req, res) => {
  const sessions = await AiChatSession.find({
    workspaceId: req.query.workspaceId,
    userId: req.user.userId,
  }).sort({ updatedAt: -1 }).limit(20);
  res.json(sessions);
});

module.exports = router;
