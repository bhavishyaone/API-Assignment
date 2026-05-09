require('dotenv').config({ path: '../.env' });
require('express-async-errors');

const http = require('http');
const { Server } = require('socket.io');
const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 5000;

// Create HTTP server + Socket.io
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
  },
});

// Attach io to app so controllers can access it via req.app.get('io')
app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join-video', (videoId) => socket.join(`video:${videoId}`));
  socket.on('leave-video', (videoId) => socket.leave(`video:${videoId}`));
  socket.on('join-user', (userId) => socket.join(`user:${userId}`));
});

connectDB().then(() => {
  // Register job workers
  const queue = require('./src/workers/jobQueue');
  const { processVideo } = require('./src/workers/videoProcessor');
  const { transcribeVideo } = require('./src/workers/transcriptionWorker');
  const { analyzeVideo } = require('./src/workers/aiAnalyzer');
  const { embedVideo } = require('./src/workers/embedder');

  queue.on('process-video', processVideo);
  queue.on('transcribe-video', transcribeVideo);
  queue.on('analyze-video', analyzeVideo);
  queue.on('embed-video', embedVideo);

  server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`🔌 Socket.io enabled`);
    if (!process.env.DEEPGRAM_API_KEY) console.warn('⚠️  DEEPGRAM_API_KEY not set');
    if (!process.env.GEMINI_API_KEY) console.warn('⚠️  GEMINI_API_KEY not set');

    // Auto-backfill: enqueue embeddings for any segments created before fix
    if (process.env.GEMINI_API_KEY) {
      setTimeout(async () => {
        try {
          const Transcript = require('./src/models/Transcript');
          const TranscriptSegment = require('./src/models/TranscriptSegment');
          const transcripts = await Transcript.find({ status: 'COMPLETE' }).select('_id');
          let backfilled = 0;
          for (const t of transcripts) {
            const missing = await TranscriptSegment.countDocuments({
              transcriptId: t._id,
              embedding: { $exists: false },
            });
            if (missing > 0) {
              queue.enqueue('embed-video', { transcriptId: t._id.toString() });
              backfilled++;
            }
          }
          if (backfilled > 0) {
            console.log(`🔄 Auto-backfill: queued ${backfilled} transcript(s) for embedding`);
          }
        } catch (e) {
          console.warn('⚠️  Auto-backfill check failed:', e.message);
        }
      }, 3000); // wait 3s after startup
    }
  });

  process.on('SIGTERM', () => server.close(() => process.exit(0)));
});

