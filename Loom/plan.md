# Async Video Platform — MVP Build Plan (MERN Stack)
### "Loom + AI Summaries + Action Item Extraction"
> Engineering roadmap for Antigravity / AI-assisted development. Pure MERN stack. Implementation-first.

---

## How to Use This Document

- Follow phases **in order** — each phase depends on the previous
- Each phase ends with a **Deliverables checklist** — do not proceed until all are complete
- **Common Mistakes** sections are hard-won lessons — read them before starting each phase
- Use this as your primary prompt context when working in Antigravity

---

## Stack Overview

| Layer | Technology | Why |
|---|---|---|
| Frontend | React 18 + Vite | Fast dev server, no SSR complexity |
| Backend API | Express.js + Node.js 20 | Familiar, flexible, vast ecosystem |
| Database | MongoDB Atlas | Flexible schema, built-in vector search |
| ODM | Mongoose | Schema validation, middleware hooks |
| Auth | JWT + bcrypt + Google OAuth | Standard, stateless, no extra infra |
| Storage | AWS S3 (or Cloudflare R2) | Scalable video storage |
| Video Delivery | S3 presigned URLs (direct) | Simple, no CDN needed for MVP |
| Video Processing | FFmpeg (child_process) | Transcoding, HLS, thumbnails |
| Background Jobs | Node.js worker_threads + simple job queue | No Redis needed |
| Transcription | Deepgram Nova-2 / OpenAI Whisper API | REST API call, no infra |
| AI Extraction | OpenAI GPT-4o | Summaries, action items, RAG |
| Embeddings | OpenAI text-embedding-3-small + MongoDB Atlas Vector Search | Semantic search |
| Real-time | Socket.io | Comments, notifications |
| Email | Nodemailer + Gmail SMTP (or Resend) | Zero setup for MVP |
| State Management | React Context + useReducer / Zustand | Simple, no Redux |
| Styling | Tailwind CSS | Utility-first, fast UI |

---

## Project Structure (Full)

```
async-video-platform/
├── client/                         # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── api/                    # Axios instances + API functions
│   │   ├── components/             # Reusable UI components
│   │   ├── context/                # Auth context, workspace context
│   │   ├── hooks/                  # Custom React hooks
│   │   ├── pages/                  # Route-level page components
│   │   ├── utils/                  # Helpers, formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                         # Express backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js               # MongoDB connection
│   │   │   ├── s3.js               # AWS S3 client
│   │   │   └── openai.js           # OpenAI client
│   │   ├── models/                 # Mongoose models
│   │   │   ├── User.js
│   │   │   ├── Workspace.js
│   │   │   ├── WorkspaceMember.js
│   │   │   ├── WorkspaceInvite.js
│   │   │   ├── Channel.js
│   │   │   ├── Video.js
│   │   │   ├── Transcript.js
│   │   │   ├── TranscriptSegment.js
│   │   │   ├── ActionItem.js
│   │   │   ├── Decision.js
│   │   │   ├── Blocker.js
│   │   │   ├── Comment.js
│   │   │   ├── Notification.js
│   │   │   └── AiChatSession.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── workspace.routes.js
│   │   │   ├── channel.routes.js
│   │   │   ├── video.routes.js
│   │   │   ├── comment.routes.js
│   │   │   ├── search.routes.js
│   │   │   ├── ai.routes.js
│   │   │   └── notification.routes.js
│   │   ├── controllers/            # Route handler logic
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js
│   │   │   ├── rbac.middleware.js
│   │   │   └── error.middleware.js
│   │   ├── workers/
│   │   │   ├── jobQueue.js         # Simple in-memory job queue
│   │   │   ├── videoProcessor.js   # FFmpeg worker
│   │   │   ├── transcriptionWorker.js
│   │   │   └── aiAnalyzer.js
│   │   ├── lib/
│   │   │   ├── ffmpeg.js
│   │   │   ├── transcription.js
│   │   │   ├── embeddings.js
│   │   │   ├── aiAnalysis.js
│   │   │   └── email.js
│   │   └── app.js                  # Express app setup
│   ├── index.js                    # Entry point
│   └── package.json
│
├── .env
└── .env.example
```

---

## Phase 01 — Project Scaffold & Setup

### Goal
Initialize the MERN project structure: Express backend, React + Vite frontend, MongoDB Atlas connection, environment setup.

### Why This Phase Exists
A clean scaffold with consistent folder conventions prevents structural rewrites later. Getting MongoDB connected and the Express app running is the foundation everything else sits on.

### Features
- Express app with basic middleware (cors, helmet, morgan, express.json)
- MongoDB Atlas connection via Mongoose
- React + Vite frontend initialized
- Tailwind CSS configured
- Shared `.env` with all required variable keys

### Backend Setup

```javascript
// server/src/app.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

module.exports = app;
```

```javascript
// server/src/config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  }
};

module.exports = connectDB;
```

```javascript
// server/index.js
require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
```

### Frontend Setup

```bash
cd client
npm create vite@latest . -- --template react
npm install
npm install axios react-router-dom zustand tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

```javascript
// client/src/api/axios.js
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

// Attach JWT from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('accessToken');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
```

### Dependencies

```json
// server/package.json dependencies
{
  "express": "^4.18.0",
  "mongoose": "^8.0.0",
  "cors": "^2.8.5",
  "helmet": "^7.0.0",
  "morgan": "^1.10.0",
  "dotenv": "^16.0.0",
  "bcryptjs": "^2.4.3",
  "jsonwebtoken": "^9.0.0",
  "multer": "^1.4.5",
  "multer-s3": "^3.0.0",
  "@aws-sdk/client-s3": "^3.0.0",
  "@aws-sdk/s3-request-presigner": "^3.0.0",
  "fluent-ffmpeg": "^2.1.2",
  "openai": "^4.0.0",
  "socket.io": "^4.6.0",
  "nodemailer": "^6.9.0",
  "nanoid": "^3.3.6"
}
```

### Environment Variables

```bash
# .env
PORT=5000
CLIENT_URL=http://localhost:3000

# MongoDB
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/asyncvideo

# Auth
JWT_SECRET=your-secret-min-32-chars
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Storage
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=us-east-1
S3_BUCKET_NAME=asyncvideo-videos

# AI
OPENAI_API_KEY=
DEEPGRAM_API_KEY=

# Email
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your@gmail.com
EMAIL_PASS=app-specific-password
```

### Deliverables
- [ ] `GET /api/health` returns `{ status: "ok", db: "connected" }`
- [ ] MongoDB Atlas connected (check Atlas dashboard for active connection)
- [ ] React + Vite dev server runs on port 3000
- [ ] Tailwind CSS renders correctly on a test component
- [ ] `.env` variables load correctly with `dotenv`

### Common Mistakes
- Not setting `credentials: true` on CORS — cookies and auth headers will be blocked
- Using `express.json()` without a size limit — large payloads will crash the server
- Storing the MongoDB URI in code — always use `.env`

---

## Phase 02 — MongoDB Schema Design

### Goal
Define all Mongoose models with correct schema, indexes, and relationships. This is the data layer for the entire application.

### Why This Phase Exists
MongoDB is schemaless by default — Mongoose brings structure. Getting the models right now, especially indexes and references between collections, prevents slow queries and data integrity issues later.

### Models

```javascript
// server/src/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String },
  googleId: { type: String, unique: true, sparse: true },
  name: { type: String, required: true },
  avatarUrl: { type: String },
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (this.isModified('passwordHash')) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  }
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
```

```javascript
// server/src/models/Workspace.js
const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  logoUrl: String,
  plan: { type: String, enum: ['free', 'pro'], default: 'free' },
  videosUsed: { type: Number, default: 0 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

workspaceSchema.index({ slug: 1 });
```

```javascript
// server/src/models/WorkspaceMember.js
const workspaceMemberSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['OWNER', 'ADMIN', 'MEMBER'], default: 'MEMBER' },
  joinedAt: { type: Date, default: Date.now },
});

workspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
workspaceMemberSchema.index({ workspaceId: 1 });
```

```javascript
// server/src/models/Video.js
const videoSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  channelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Channel' },
  uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: String,
  aiTitle: String,
  summary: String,
  s3Key: { type: String, required: true },
  hlsManifestKey: String,
  thumbnailKey: String,
  duration: Number,       // seconds
  size: Number,           // bytes
  resolution: String,
  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'READY', 'FAILED'],
    default: 'PENDING',
  },
  processingError: String,
}, { timestamps: true });

videoSchema.index({ workspaceId: 1, createdAt: -1 });
videoSchema.index({ uploaderId: 1 });
videoSchema.index({ status: 1 });
```

```javascript
// server/src/models/Transcript.js
const transcriptSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true, unique: true },
  status: { type: String, enum: ['PENDING', 'PROCESSING', 'COMPLETE', 'FAILED'], default: 'PENDING' },
  language: { type: String, default: 'en' },
  fullText: String,     // concatenated for quick access
}, { timestamps: true });
```

```javascript
// server/src/models/TranscriptSegment.js
const transcriptSegmentSchema = new mongoose.Schema({
  transcriptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transcript', required: true },
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  startMs: { type: Number, required: true },
  endMs: { type: Number, required: true },
  text: { type: String, required: true },
  confidence: Number,
  embedding: { type: [Number], default: undefined },   // 1536 dims for Atlas Vector Search
});

transcriptSegmentSchema.index({ transcriptId: 1 });
transcriptSegmentSchema.index({ videoId: 1 });
// Atlas Vector Search index created separately in Atlas UI (see Phase 11)
```

```javascript
// server/src/models/ActionItem.js
const actionItemSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assigneeName: String,    // raw name from transcript before user matching
  description: { type: String, required: true },
  dueDate: Date,
  status: { type: String, enum: ['OPEN', 'DONE'], default: 'OPEN' },
}, { timestamps: true });

actionItemSchema.index({ workspaceId: 1 });
actionItemSchema.index({ assigneeId: 1 });
```

```javascript
// server/src/models/Comment.js
const commentSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null },
  content: { type: String, required: true, maxlength: 5000 },
  timestampMs: Number,    // video timestamp anchor
  reactions: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    emoji: String,
  }],
}, { timestamps: true });

commentSchema.index({ videoId: 1, createdAt: 1 });
```

```javascript
// server/src/models/Notification.js
const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['MENTION', 'COMMENT_REPLY', 'ACTION_ITEM', 'VIDEO_READY'] },
  data: mongoose.Schema.Types.Mixed,
  read: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.index({ userId: 1, read: 1 });
notificationSchema.index({ userId: 1, createdAt: -1 });
```

```javascript
// Other models: Decision.js, Blocker.js, Channel.js, WorkspaceInvite.js, AiChatSession.js
// Pattern is the same — mongoose.Schema with workspaceId + videoId indexes

// Decision
const decisionSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  content: { type: String, required: true },
}, { timestamps: true });

// Blocker
const blockerSchema = new mongoose.Schema({
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  content: { type: String, required: true },
  resolved: { type: Boolean, default: false },
}, { timestamps: true });

// Channel
const channelSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  name: { type: String, required: true },
  isPrivate: { type: Boolean, default: false },
}, { timestamps: true });
channelSchema.index({ workspaceId: 1 });

// WorkspaceInvite
const workspaceInviteSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  email: { type: String, required: true, lowercase: true },
  role: { type: String, enum: ['ADMIN', 'MEMBER'], default: 'MEMBER' },
  expiresAt: { type: Date, required: true },
  usedAt: Date,
}, { timestamps: true });
```

### Deliverables
- [ ] All models importable without errors
- [ ] MongoDB creates collections on first document insert
- [ ] Compound indexes confirmed in Atlas index panel
- [ ] `workspaceId` present on every model that needs workspace scoping
- [ ] Seed script inserts test User + Workspace + WorkspaceMember successfully

### Common Mistakes
- Forgetting `sparse: true` on optional unique fields like `googleId` — without it, two null values cause a unique constraint error
- Not indexing `workspaceId` + `createdAt` on the Video collection — full collection scans at scale
- Storing passwords in plain text — always hash with bcrypt before saving

---

## Phase 03 — Authentication System

### Goal
Full authentication: email/password register/login, Google OAuth, JWT tokens, workspace-scoped RBAC middleware.

### Why This Phase Exists
Everything in the app requires a verified user identity. Getting this right — with proper JWT handling, Google OAuth, and role enforcement — prevents security rewrites later.

### API Routes

```
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/google
GET  /api/auth/google/callback
GET  /api/auth/me
POST /api/auth/logout
```

### Implementation

```javascript
// server/src/controllers/auth.controller.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const WorkspaceMember = require('../models/WorkspaceMember');

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

exports.register = async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name)
    return res.status(400).json({ error: 'All fields required' });

  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const user = await User.create({ email, name, passwordHash: password });
  const token = signToken(user._id);
  res.status(201).json({ token, user: { id: user._id, email: user.email, name: user.name } });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password)))
    return res.status(401).json({ error: 'Invalid credentials' });

  const token = signToken(user._id);
  res.json({ token, user: { id: user._id, email: user.email, name: user.name } });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.user.userId).select('-passwordHash');
  res.json(user);
};
```

```javascript
// server/src/middleware/auth.middleware.js
const jwt = require('jsonwebtoken');

exports.verifyToken = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer '))
    return res.status(401).json({ error: 'No token provided' });

  try {
    const payload = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};
```

```javascript
// server/src/middleware/rbac.middleware.js
const WorkspaceMember = require('../models/WorkspaceMember');

const ROLE_HIERARCHY = { OWNER: 3, ADMIN: 2, MEMBER: 1 };

exports.requireWorkspaceRole = (minRole) => async (req, res, next) => {
  const workspaceId = req.params.workspaceId || req.body.workspaceId;
  const membership = await WorkspaceMember.findOne({
    workspaceId,
    userId: req.user.userId,
  });

  if (!membership)
    return res.status(403).json({ error: 'Not a member of this workspace' });

  if (ROLE_HIERARCHY[membership.role] < ROLE_HIERARCHY[minRole])
    return res.status(403).json({ error: 'Insufficient permissions' });

  req.membership = membership;
  next();
};
```

### Google OAuth (Passport.js)

```javascript
// server/src/config/passport.js
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: `${process.env.SERVER_URL}/api/auth/google/callback`,
}, async (accessToken, refreshToken, profile, done) => {
  let user = await User.findOne({ googleId: profile.id });
  if (!user) {
    user = await User.create({
      googleId: profile.id,
      email: profile.emails[0].value,
      name: profile.displayName,
      avatarUrl: profile.photos[0]?.value,
    });
  }
  done(null, user);
}));
```

### Frontend Auth Context

```javascript
// client/src/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      api.get('/auth/me')
        .then(res => setUser(res.data))
        .catch(() => localStorage.removeItem('accessToken'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessToken', data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

### Deliverables
- [ ] Register creates user + returns JWT
- [ ] Login verifies password + returns JWT
- [ ] `GET /api/auth/me` returns user data with valid token, 401 without
- [ ] Google OAuth redirects and creates user on first login
- [ ] RBAC middleware blocks MEMBER from ADMIN-only routes
- [ ] Frontend login/register pages work end-to-end

### Common Mistakes
- Storing JWT in `localStorage` is fine for MVP — for production consider `httpOnly` cookies
- Not hashing passwords — `bcryptjs` must hash before any `.save()` call
- Forgetting to call `next()` in middleware on success — request hangs silently
- Not validating `workspaceId` existence in RBAC — always confirm the workspace exists

---

## Phase 04 — Video Upload & Storage

### Goal
Enable video upload via presigned S3 URLs (browser uploads directly to S3), create the Video record, and trigger the processing pipeline.

### Why This Phase Exists
Never stream video files through your Express server. Express will OOM, your bandwidth costs explode, and it blocks all other requests. Presigned URLs push the upload work directly to S3.

### Upload Flow

```
1. Client → POST /api/videos/presigned  →  Server generates S3 presigned PUT URL
2. Client → PUT {presignedUrl} with file  →  S3 directly (Express not involved)
3. Client → POST /api/videos/confirm    →  Server creates Video doc + kicks off processing
```

### Backend

```javascript
// server/src/config/s3.js
const { S3Client } = require('@aws-sdk/client-s3');

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

module.exports = s3;
```

```javascript
// server/src/controllers/video.controller.js
const { PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { nanoid } = require('nanoid');
const s3 = require('../config/s3');
const Video = require('../models/Video');
const jobQueue = require('../workers/jobQueue');

exports.getPresignedUrl = async (req, res) => {
  const { filename, contentType, workspaceId } = req.body;

  const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
  if (!allowed.includes(contentType))
    return res.status(400).json({ error: 'Invalid file type' });

  const key = `raw/${workspaceId}/${nanoid()}-${filename}`;
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 900 }); // 15 min
  res.json({ presignedUrl, key });
};

exports.confirmUpload = async (req, res) => {
  const { key, workspaceId, channelId, title } = req.body;

  const video = await Video.create({
    workspaceId,
    channelId: channelId || null,
    uploaderId: req.user.userId,
    s3Key: key,
    title: title || 'Untitled Video',
    status: 'PENDING',
  });

  // Kick off background processing
  jobQueue.enqueue('process-video', { videoId: video._id.toString(), s3Key: key });

  res.status(201).json(video);
};

exports.getVideo = async (req, res) => {
  const video = await Video.findById(req.params.id)
    .populate('uploaderId', 'name avatarUrl')
    .populate('channelId', 'name');

  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Generate playback URL
  let playbackUrl = null;
  if (video.hlsManifestKey) {
    const command = new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: video.hlsManifestKey });
    playbackUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
  }

  res.json({ ...video.toObject(), playbackUrl });
};

exports.listVideos = async (req, res) => {
  const { workspaceId, channelId, cursor, limit = 20 } = req.query;
  const query = { workspaceId };
  if (channelId) query.channelId = channelId;
  if (cursor) query._id = { $lt: cursor }; // cursor pagination

  const videos = await Video.find(query)
    .sort({ _id: -1 })
    .limit(parseInt(limit) + 1)
    .populate('uploaderId', 'name avatarUrl');

  const hasMore = videos.length > limit;
  const results = hasMore ? videos.slice(0, -1) : videos;
  const nextCursor = hasMore ? results[results.length - 1]._id : null;

  res.json({ videos: results, nextCursor, hasMore });
};
```

### Simple Job Queue (no Redis needed)

```javascript
// server/src/workers/jobQueue.js
const EventEmitter = require('events');

class JobQueue extends EventEmitter {
  constructor() {
    super();
    this.queue = [];
    this.processing = false;
  }

  enqueue(type, data) {
    this.queue.push({ type, data, attempts: 0, id: Date.now() });
    this.process();
  }

  async process() {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;
    const job = this.queue.shift();
    try {
      await this.emit(job.type, job.data);
    } catch (err) {
      console.error(`Job ${job.type} failed:`, err);
      if (job.attempts < 3) {
        job.attempts++;
        this.queue.push(job); // re-queue
      }
    } finally {
      this.processing = false;
      if (this.queue.length > 0) setTimeout(() => this.process(), 100);
    }
  }
}

const queue = new JobQueue();
module.exports = queue;
```

```javascript
// server/index.js — register job handlers at startup
const queue = require('./src/workers/jobQueue');
const { processVideo } = require('./src/workers/videoProcessor');
const { transcribeVideo } = require('./src/workers/transcriptionWorker');
const { analyzeVideo } = require('./src/workers/aiAnalyzer');

queue.on('process-video', processVideo);
queue.on('transcribe-video', transcribeVideo);
queue.on('analyze-video', analyzeVideo);
```

### Frontend Upload Component

```javascript
// client/src/components/VideoUpload.jsx
import { useState } from 'react';
import api from '../api/axios';
import axios from 'axios';

export function VideoUpload({ workspaceId, channelId, onSuccess }) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('idle');

  async function handleUpload(file) {
    setStatus('uploading');

    // 1. Get presigned URL
    const { data: { presignedUrl, key } } = await api.post('/videos/presigned', {
      filename: file.name,
      contentType: file.type,
      workspaceId,
    });

    // 2. Upload directly to S3
    await axios.put(presignedUrl, file, {
      headers: { 'Content-Type': file.type },
      onUploadProgress: (e) => setProgress(Math.round((e.loaded * 100) / e.total)),
    });

    // 3. Confirm
    setStatus('processing');
    const { data: video } = await api.post('/videos/confirm', { key, workspaceId, channelId });
    onSuccess(video);
  }

  return (
    <div>
      <input
        type="file"
        accept="video/*"
        onChange={(e) => handleUpload(e.target.files[0])}
        disabled={status !== 'idle'}
      />
      {status === 'uploading' && <progress value={progress} max={100} />}
      {status === 'processing' && <p>Processing video...</p>}
    </div>
  );
}
```

### S3 CORS Policy (set in AWS Console)
```json
[{
  "AllowedOrigins": ["http://localhost:3000", "https://yourdomain.com"],
  "AllowedMethods": ["PUT"],
  "AllowedHeaders": ["Content-Type"],
  "MaxAgeSeconds": 3000
}]
```

### Deliverables
- [ ] Upload a 100MB video — Express CPU stays low, direct to S3
- [ ] Upload progress shows in UI
- [ ] Video document created in MongoDB with `PENDING` status
- [ ] `process-video` job enqueued after confirm
- [ ] Invalid file types (PDFs, images) rejected with clear error

### Common Mistakes
- Streaming upload through Express via `multer` — works for small files, OOM for large ones
- Not setting the S3 CORS policy — browser will get a CORS error on the direct PUT
- Using `multer-s3` for video — it buffers the entire file in memory first

---

## Phase 05 — Video Processing Pipeline

### Goal
Background worker processes uploaded videos: transcode to H.264/AAC, generate HLS manifest for adaptive streaming, extract thumbnail, update status.

### Why This Phase Exists
HLS enables adaptive quality streaming — the video quality adjusts based on network speed. Consistent transcoding also ensures the AI pipeline gets clean audio.

### Worker Flow

```
Job: process-video
  1. Download source from S3 to /tmp/{videoId}/source.mp4
  2. FFmpeg: transcode → 720p + 480p + 360p renditions
  3. FFmpeg: generate HLS manifest + .ts segments
  4. Sharp: extract thumbnail at 5s mark
  5. Upload all output files to S3 (processed/{videoId}/)
  6. Update Video: status=READY, hlsManifestKey, thumbnailKey, duration
  7. Clean up /tmp/{videoId}/
  8. Enqueue transcribe-video job
```

### FFmpeg Worker

```javascript
// server/src/workers/videoProcessor.js
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs-extra');
const { GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const s3 = require('../config/s3');
const Video = require('../models/Video');
const jobQueue = require('./jobQueue');

async function downloadFromS3(s3Key, destPath) {
  const command = new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: s3Key });
  const response = await s3.send(command);
  const writeStream = fs.createWriteStream(destPath);
  return new Promise((resolve, reject) => {
    response.Body.pipe(writeStream).on('finish', resolve).on('error', reject);
  });
}

async function uploadToS3(localPath, s3Key, contentType) {
  const fileBuffer = fs.readFileSync(localPath);
  await s3.send(new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: s3Key,
    Body: fileBuffer,
    ContentType: contentType,
  }));
}

async function transcodeToHLS(inputPath, outputDir) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions([
        '-codec: copy',
        '-start_number 0',
        '-hls_time 6',
        '-hls_list_size 0',
        '-hls_segment_filename', path.join(outputDir, 'segment%03d.ts'),
        '-f hls',
      ])
      .output(path.join(outputDir, 'playlist.m3u8'))
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

async function extractThumbnail(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .seekInput(5)
      .frames(1)
      .output(outputPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

async function getVideoDuration(inputPath) {
  return new Promise((resolve) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      resolve(err ? 0 : Math.round(metadata.format.duration));
    });
  });
}

exports.processVideo = async ({ videoId, s3Key }) => {
  const tmpDir = path.join('/tmp', videoId);
  await fs.ensureDir(tmpDir);

  try {
    await Video.findByIdAndUpdate(videoId, { status: 'PROCESSING' });

    const sourcePath = path.join(tmpDir, 'source.mp4');
    const hlsDir = path.join(tmpDir, 'hls');
    const thumbPath = path.join(tmpDir, 'thumbnail.jpg');
    await fs.ensureDir(hlsDir);

    // 1. Download
    await downloadFromS3(s3Key, sourcePath);

    // 2. Transcode to HLS
    await transcodeToHLS(sourcePath, hlsDir);

    // 3. Thumbnail
    await extractThumbnail(sourcePath, thumbPath);

    // 4. Get duration
    const duration = await getVideoDuration(sourcePath);

    // 5. Upload HLS files to S3
    const hlsFiles = fs.readdirSync(hlsDir);
    for (const file of hlsFiles) {
      const isManifest = file.endsWith('.m3u8');
      await uploadToS3(
        path.join(hlsDir, file),
        `processed/${videoId}/${file}`,
        isManifest ? 'application/vnd.apple.mpegurl' : 'video/mp2t'
      );
    }

    // 6. Upload thumbnail
    await uploadToS3(thumbPath, `processed/${videoId}/thumbnail.jpg`, 'image/jpeg');

    // 7. Update Video record
    await Video.findByIdAndUpdate(videoId, {
      status: 'READY',
      hlsManifestKey: `processed/${videoId}/playlist.m3u8`,
      thumbnailKey: `processed/${videoId}/thumbnail.jpg`,
      duration,
    });

    // 8. Queue transcription
    jobQueue.enqueue('transcribe-video', { videoId, s3Key: `processed/${videoId}/source.mp4` });

  } catch (err) {
    console.error('Video processing failed:', err);
    await Video.findByIdAndUpdate(videoId, { status: 'FAILED', processingError: err.message });
  } finally {
    await fs.remove(tmpDir);
  }
};
```

### Deliverables
- [ ] Upload a video — it appears as READY with thumbnail within 2 minutes
- [ ] HLS manifest and segments uploaded to S3 under `processed/{videoId}/`
- [ ] `Video.duration` populated correctly
- [ ] FAILED status set on FFmpeg error
- [ ] `/tmp` cleaned up after every job (success and failure)

### Common Mistakes
- Running FFmpeg synchronously in an Express route — blocks the entire server
- Not cleaning up `/tmp` — disk fills up after 50+ videos
- Uploading all HLS segments one-by-one synchronously — use `Promise.all` for parallel uploads

---

## Phase 06 — Video Player & Workspace UI

### Goal
Build the core product UI: HLS video player, workspace dashboard, channel sidebar, video grid with thumbnail and metadata.

### Why This Phase Exists
This is the visible product. Everything AI, comments, and collaboration layers on top of this shell.

### React Router Setup

```javascript
// client/src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/workspace/:workspaceId" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
        <Route path="/video/:videoId" element={<ProtectedRoute><VideoPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
```

### HLS Video Player Component

```javascript
// client/src/components/VideoPlayer.jsx
import { useEffect, useRef } from 'react';
import Hls from 'hls.js';

export function VideoPlayer({ manifestUrl, onTimeUpdate }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  useEffect(() => {
    if (!videoRef.current || !manifestUrl) return;

    if (Hls.isSupported()) {
      hlsRef.current = new Hls();
      hlsRef.current.loadSource(manifestUrl);
      hlsRef.current.attachMedia(videoRef.current);
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      videoRef.current.src = manifestUrl;
    }

    return () => hlsRef.current?.destroy();
  }, [manifestUrl]);

  return (
    <video
      ref={videoRef}
      controls
      className="w-full rounded-lg bg-black aspect-video"
      onTimeUpdate={(e) => onTimeUpdate?.(Math.floor(e.target.currentTime * 1000))}
    />
  );
}
```

### Workspace Dashboard Page

```javascript
// client/src/pages/WorkspacePage.jsx
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import { VideoGrid } from '../components/VideoGrid';
import { ChannelSidebar } from '../components/ChannelSidebar';
import { VideoUpload } from '../components/VideoUpload';

export default function WorkspacePage() {
  const { workspaceId } = useParams();
  const [videos, setVideos] = useState([]);
  const [channels, setChannels] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState(null);

  useEffect(() => {
    api.get(`/channels?workspaceId=${workspaceId}`).then(r => setChannels(r.data));
    loadVideos();
  }, [workspaceId, selectedChannel]);

  async function loadVideos(cursor = null) {
    const params = new URLSearchParams({ workspaceId, limit: 20 });
    if (selectedChannel) params.set('channelId', selectedChannel);
    if (cursor) params.set('cursor', cursor);
    const { data } = await api.get(`/videos?${params}`);
    setVideos(prev => cursor ? [...prev, ...data.videos] : data.videos);
  }

  return (
    <div className="flex h-screen">
      <ChannelSidebar channels={channels} selected={selectedChannel} onSelect={setSelectedChannel} />
      <main className="flex-1 overflow-y-auto p-6">
        <VideoUpload workspaceId={workspaceId} channelId={selectedChannel}
          onSuccess={(v) => setVideos(prev => [v, ...prev])} />
        <VideoGrid videos={videos} />
      </main>
    </div>
  );
}
```

### Deliverables
- [ ] Workspace dashboard loads and shows real videos from MongoDB
- [ ] Video plays with HLS adaptive quality via HLS.js
- [ ] Channel sidebar shows all channels and filters the video grid
- [ ] Cursor pagination loads more videos on scroll
- [ ] Video page shows player + metadata + status

### Common Mistakes
- Importing `hls.js` without installing it first: `npm install hls.js`
- Using direct S3 URLs for playback — they expire and have no adaptive quality
- Loading all videos in one request without pagination

---

## Phase 07 — Transcription Pipeline

### Goal
After video processing, automatically transcribe audio using Deepgram. Store time-stamped segments. Display interactive transcript synced to video playback.

### Why This Phase Exists
Transcription is the foundation of all AI features. Every AI output in the product derives from the transcript text.

### Transcription Worker

```javascript
// server/src/workers/transcriptionWorker.js
const { createClient } = require('@deepgram/sdk');
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const { execSync } = require('child_process');
const fs = require('fs-extra');
const path = require('path');
const s3 = require('../config/s3');
const Video = require('../models/Video');
const Transcript = require('../models/Transcript');
const TranscriptSegment = require('../models/TranscriptSegment');
const jobQueue = require('./jobQueue');

const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

exports.transcribeVideo = async ({ videoId }) => {
  const tmpDir = path.join('/tmp', `trans_${videoId}`);
  await fs.ensureDir(tmpDir);

  try {
    // Get video s3Key
    const video = await Video.findById(videoId);
    const audioPath = path.join(tmpDir, 'audio.wav');

    // Download video from S3
    const sourcePath = path.join(tmpDir, 'source.mp4');
    const command = new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: video.s3Key });
    const response = await s3.send(command);
    const ws = fs.createWriteStream(sourcePath);
    await new Promise((resolve, reject) => response.Body.pipe(ws).on('finish', resolve).on('error', reject));

    // Extract audio
    execSync(`ffmpeg -i "${sourcePath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 "${audioPath}" -y`);

    // Transcribe with Deepgram
    const audioBuffer = fs.readFileSync(audioPath);
    const { result } = await deepgram.listen.prerecorded.transcribeFile(audioBuffer, {
      model: 'nova-2',
      punctuate: true,
      diarize: true,
      utterances: true,
    });

    const utterances = result?.results?.utterances ?? [];

    // Create Transcript record
    const transcript = await Transcript.create({
      videoId,
      status: 'COMPLETE',
      fullText: utterances.map(u => u.transcript).join(' '),
    });

    // Bulk insert segments
    const segments = utterances.map(u => ({
      transcriptId: transcript._id,
      videoId,
      startMs: Math.round(u.start * 1000),
      endMs: Math.round(u.end * 1000),
      text: u.transcript,
      confidence: u.confidence,
    }));

    await TranscriptSegment.insertMany(segments);

    // Queue AI analysis
    jobQueue.enqueue('analyze-video', { videoId, transcriptId: transcript._id.toString() });

  } catch (err) {
    console.error('Transcription failed:', err);
    await Transcript.findOneAndUpdate({ videoId }, { status: 'FAILED' }, { upsert: true });
  } finally {
    await fs.remove(tmpDir);
  }
};
```

### Interactive Transcript Component

```javascript
// client/src/components/Transcript.jsx
export function Transcript({ segments, currentTimeMs, onSeek }) {
  const activeIdx = segments.findLastIndex(s => currentTimeMs >= s.startMs);

  return (
    <div className="h-full overflow-y-auto space-y-1 p-2">
      {segments.map((seg, i) => (
        <button
          key={seg._id}
          onClick={() => onSeek(seg.startMs / 1000)}
          className={`w-full text-left px-3 py-2 rounded text-sm transition-colors
            ${i === activeIdx ? 'bg-blue-100 text-blue-900' : 'hover:bg-gray-100'}`}
        >
          <span className="text-xs text-gray-400 mr-2 font-mono">
            {formatMs(seg.startMs)}
          </span>
          {seg.text}
        </button>
      ))}
    </div>
  );
}

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
}
```

### Deliverables
- [ ] Video transcribed automatically after becoming READY
- [ ] Segments stored in MongoDB with millisecond timestamps
- [ ] Transcript displays in video sidebar with formatted timestamps
- [ ] Clicking segment seeks video to that timestamp
- [ ] Transcript scrolls to follow video playback position

### Common Mistakes
- Not extracting audio separately — sending full video to Deepgram wastes bandwidth and costs more
- Storing the transcript as one string blob — makes click-to-seek impossible
- Not handling `utterances: []` (empty response for silent videos) — crashes on `.map()`

---

## Phase 08 — AI Summary & Extraction

### Goal
After transcription: generate AI summary, extract action items (with assignees and deadlines), decisions, and blockers. Store all as structured MongoDB documents.

### Why This Phase Exists
This is the core value proposition. The AI output must be structured (validated JSON), not freeform text, so it can be stored, queried, and acted on.

### AI Analyzer Worker

```javascript
// server/src/workers/aiAnalyzer.js
const OpenAI = require('openai');
const TranscriptSegment = require('../models/TranscriptSegment');
const Video = require('../models/Video');
const ActionItem = require('../models/ActionItem');
const Decision = require('../models/Decision');
const Blocker = require('../models/Blocker');
const jobQueue = require('./jobQueue');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are an AI assistant that analyzes meeting transcripts.
Extract structured information and return ONLY valid JSON — no preamble, no markdown.`;

function buildPrompt(transcriptText) {
  return `Analyze this transcript and extract:

Transcript:
${transcriptText}

Return ONLY a JSON object with this exact structure:
{
  "title": "concise title max 8 words",
  "summary": "3-sentence summary",
  "keyPoints": ["point 1", "point 2"],
  "actionItems": [
    { "description": "what to do", "assignee": "person name or null", "dueDate": "ISO date or null" }
  ],
  "decisions": ["decision 1"],
  "blockers": ["blocker 1"]
}`;
}

exports.analyzeVideo = async ({ videoId, transcriptId }) => {
  try {
    const segments = await TranscriptSegment.find({ transcriptId }).sort({ startMs: 1 });
    const transcriptText = segments.map(s => s.text).join(' ');

    // Chunk if too long (GPT-4o ~128k tokens, ~90k words safe limit)
    const wordCount = transcriptText.split(' ').length;
    let analysisText = transcriptText;
    if (wordCount > 60000) {
      // Take first 60k words for very long videos
      analysisText = transcriptText.split(' ').slice(0, 60000).join(' ');
    }

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildPrompt(analysisText) },
      ],
    });

    const result = JSON.parse(response.choices[0].message.content);

    // Validate structure
    if (!result.title || !result.summary) throw new Error('Invalid AI response structure');

    const video = await Video.findById(videoId);

    // Persist
    await Video.findByIdAndUpdate(videoId, {
      aiTitle: result.title,
      summary: result.summary,
    });

    if (result.actionItems?.length) {
      await ActionItem.insertMany(result.actionItems.map(a => ({
        videoId,
        workspaceId: video.workspaceId,
        assigneeName: a.assignee,
        description: a.description,
        dueDate: a.dueDate ? new Date(a.dueDate) : null,
      })));
    }

    if (result.decisions?.length) {
      await Decision.insertMany(result.decisions.map(d => ({
        videoId, workspaceId: video.workspaceId, content: d,
      })));
    }

    if (result.blockers?.length) {
      await Blocker.insertMany(result.blockers.map(b => ({
        videoId, workspaceId: video.workspaceId, content: b,
      })));
    }

    // Queue embeddings
    jobQueue.enqueue('embed-video', { videoId, transcriptId });

  } catch (err) {
    console.error('AI analysis failed:', err);
  }
};
```

### AI Panel Component

```javascript
// client/src/components/AiPanel.jsx
export function AiPanel({ videoId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/videos/${videoId}/ai`).then(r => setData(r.data));
  }, [videoId]);

  if (!data) return <div className="p-4 text-gray-400">Generating AI summary...</div>;

  return (
    <div className="p-4 space-y-4 overflow-y-auto">
      <section>
        <h3 className="font-semibold text-sm text-gray-500 uppercase tracking-wide mb-2">Summary</h3>
        <p className="text-sm text-gray-700">{data.summary}</p>
      </section>

      <section>
        <h3 className="font-semibold text-sm text-gray-500 uppercase tracking-wide mb-2">
          Action Items ({data.actionItems.length})
        </h3>
        {data.actionItems.map(item => (
          <div key={item._id} className="flex items-start gap-2 text-sm py-1">
            <span className="text-blue-500 mt-0.5">→</span>
            <div>
              <span>{item.description}</span>
              {item.assigneeName && <span className="text-gray-400 ml-1">({item.assigneeName})</span>}
            </div>
          </div>
        ))}
      </section>

      <section>
        <h3 className="font-semibold text-sm text-gray-500 uppercase tracking-wide mb-2">Decisions</h3>
        {data.decisions.map(d => (
          <div key={d._id} className="text-sm py-1 flex gap-2">
            <span className="text-green-500">✓</span>{d.content}
          </div>
        ))}
      </section>

      <section>
        <h3 className="font-semibold text-sm text-gray-500 uppercase tracking-wide mb-2">Blockers</h3>
        {data.blockers.map(b => (
          <div key={b._id} className="text-sm py-1 flex gap-2">
            <span className="text-red-500">⚠</span>{b.content}
          </div>
        ))}
      </section>
    </div>
  );
}
```

### Deliverables
- [ ] AI panel shows generated summary after video is transcribed
- [ ] Action items stored in MongoDB with assignee names
- [ ] Decisions and blockers stored as separate documents
- [ ] Video `aiTitle` + `summary` fields populated
- [ ] Malformed JSON from GPT gracefully caught and logged

### Common Mistakes
- Not using `response_format: { type: 'json_object' }` — GPT will sometimes return markdown-wrapped JSON
- Not checking for empty `result.actionItems` before `insertMany` — throws on empty array in older Mongoose
- Sending entire transcript for 3-hour videos — chunk to avoid token limit errors

---

## Phase 09 — Semantic Search & Embeddings

### Goal
Embed transcript segments as vectors using OpenAI. Store in MongoDB. Use MongoDB Atlas Vector Search for semantic similarity queries.

### Why This Phase Exists
Keyword search misses paraphrasing. "Fix the auth bug" won't match "resolve the login issue." Semantic search makes all video knowledge discoverable regardless of exact wording.

### Atlas Vector Search Setup

In MongoDB Atlas UI:
1. Go to your cluster → Search → Create Search Index
2. Choose "JSON editor"
3. Use this definition on the `transcriptsegments` collection:

```json
{
  "mappings": {
    "dynamic": true,
    "fields": {
      "embedding": {
        "dimensions": 1536,
        "similarity": "cosine",
        "type": "knnVector"
      },
      "videoId": { "type": "token" }
    }
  }
}
```

### Embedding Worker

```javascript
// server/src/workers/aiAnalyzer.js — add embed handler
const { embedVideo } = require('./embedder');
queue.on('embed-video', embedVideo);

// server/src/workers/embedder.js
const OpenAI = require('openai');
const TranscriptSegment = require('../models/TranscriptSegment');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function embedBatch(texts) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
  });
  return response.data.map(d => d.embedding);
}

exports.embedVideo = async ({ transcriptId }) => {
  const segments = await TranscriptSegment.find({ transcriptId, embedding: { $exists: false } });
  if (!segments.length) return;

  // Batch in groups of 100
  const BATCH = 100;
  for (let i = 0; i < segments.length; i += BATCH) {
    const batch = segments.slice(i, i + BATCH);
    const embeddings = await embedBatch(batch.map(s => s.text));
    const bulkOps = batch.map((seg, j) => ({
      updateOne: {
        filter: { _id: seg._id },
        update: { $set: { embedding: embeddings[j] } },
      },
    }));
    await TranscriptSegment.bulkWrite(bulkOps);
  }
};
```

### Search API

```javascript
// server/src/routes/search.routes.js
const OpenAI = require('openai');
const TranscriptSegment = require('../models/TranscriptSegment');
const Video = require('../models/Video');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

router.get('/search', verifyToken, async (req, res) => {
  const { q, workspaceId } = req.query;
  if (!q || !workspaceId) return res.status(400).json({ error: 'q and workspaceId required' });

  // Embed the query
  const embeddingRes = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: q,
  });
  const queryVector = embeddingRes.data[0].embedding;

  // Atlas Vector Search aggregation — CRITICAL: scope to workspace via videoIds
  const workspaceVideos = await Video.find({ workspaceId }).select('_id');
  const videoIds = workspaceVideos.map(v => v._id);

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
        text: 1, startMs: 1, videoId: 1,
        'video.aiTitle': 1, 'video.title': 1, 'video.thumbnailKey': 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);

  res.json(results);
});
```

### Search UI

```javascript
// client/src/components/SearchBar.jsx
import { useState, useCallback } from 'react';
import { debounce } from 'lodash';
import api from '../api/axios';

export function SearchBar({ workspaceId }) {
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);

  const search = useCallback(debounce(async (q) => {
    if (!q.trim()) return setResults([]);
    const { data } = await api.get(`/search?q=${encodeURIComponent(q)}&workspaceId=${workspaceId}`);
    setResults(data);
    setOpen(true);
  }, 400), [workspaceId]);

  return (
    <div className="relative">
      <input
        type="text"
        placeholder="Search videos..."
        onChange={(e) => search(e.target.value)}
        className="w-full border rounded-lg px-4 py-2 text-sm"
      />
      {open && results.length > 0 && (
        <div className="absolute top-full mt-1 w-full bg-white border rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
          {results.map(r => (
            <a key={r._id} href={`/video/${r.videoId}?t=${r.startMs}`}
              className="flex gap-3 p-3 hover:bg-gray-50 border-b last:border-0">
              <div>
                <p className="text-sm font-medium">{r.video.aiTitle || r.video.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{r.text}</p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
```

### Deliverables
- [ ] Atlas Vector Search index created and active (green status in Atlas UI)
- [ ] Segment embeddings stored as `number[]` on TranscriptSegment documents
- [ ] Search "Q3 planning" returns relevant videos even with different wording
- [ ] Results show matching transcript quote + video title
- [ ] Cross-workspace isolation verified — filter by workspace video IDs

### Common Mistakes
- Not creating the Atlas Vector Search index — `$vectorSearch` throws a silent error
- Not filtering by `workspaceId` — users see results from other workspaces (critical security bug)
- Using `embedding: { $exists: false }` filter in the embedding worker — ensures re-runs are safe

---

## Phase 10 — Async Collaboration (Comments, Reactions, Notifications)

### Goal
Timestamp-anchored comments on videos, threaded replies, emoji reactions, @mentions, real-time updates via Socket.io, in-app notifications.

### Why This Phase Exists
This is what makes it an async communication platform, not just a video host. Timestamped comments anchored to the video are the core async workflow.

### Backend Routes

```javascript
// server/src/routes/comment.routes.js
router.post('/videos/:videoId/comments', verifyToken, async (req, res) => {
  const { content, timestampMs, parentId } = req.body;

  const comment = await Comment.create({
    videoId: req.params.videoId,
    authorId: req.user.userId,
    content: content.trim().slice(0, 5000),
    timestampMs: timestampMs ?? null,
    parentId: parentId ?? null,
  });

  await comment.populate('authorId', 'name avatarUrl');

  // Parse @mentions and create notifications
  const mentions = content.match(/@(\w+)/g) ?? [];
  for (const mention of mentions) {
    const username = mention.slice(1);
    const mentioned = await User.findOne({ name: new RegExp(username, 'i') });
    if (mentioned) {
      await Notification.create({
        userId: mentioned._id,
        type: 'MENTION',
        data: { videoId: req.params.videoId, commentId: comment._id, mentionedBy: req.user.userId },
      });
      // Emit via Socket.io
      io.to(`user:${mentioned._id}`).emit('notification', { type: 'MENTION' });
    }
  }

  // Broadcast to all viewers of this video
  io.to(`video:${req.params.videoId}`).emit('new-comment', comment);

  res.status(201).json(comment);
});

router.post('/comments/:id/reactions', verifyToken, async (req, res) => {
  const { emoji } = req.body;
  const comment = await Comment.findById(req.params.id);

  const existing = comment.reactions.find(
    r => r.userId.toString() === req.user.userId && r.emoji === emoji
  );

  if (existing) {
    // Toggle off
    comment.reactions = comment.reactions.filter(r => !(r.userId.toString() === req.user.userId && r.emoji === emoji));
  } else {
    comment.reactions.push({ userId: req.user.userId, emoji });
  }

  await comment.save();
  io.to(`video:${comment.videoId}`).emit('reaction-updated', { commentId: comment._id, reactions: comment.reactions });
  res.json(comment);
});
```

### Socket.io Setup

```javascript
// server/index.js
const { Server } = require('socket.io');
const http = require('http');

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL, credentials: true } });

// Attach io to app for use in route handlers
app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join-video', (videoId) => socket.join(`video:${videoId}`));
  socket.on('leave-video', (videoId) => socket.leave(`video:${videoId}`));
  socket.on('join-user', (userId) => socket.join(`user:${userId}`));
});

server.listen(PORT, () => console.log(`Server on port ${PORT}`));
```

### Comment Thread Component

```javascript
// client/src/components/CommentThread.jsx
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export function CommentThread({ videoId }) {
  const [comments, setComments] = useState([]);
  const [input, setInput] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    api.get(`/videos/${videoId}/comments`).then(r => setComments(r.data));

    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', ''));
    socket.emit('join-video', videoId);
    socket.on('new-comment', (c) => setComments(prev => [c, ...prev]));
    return () => socket.disconnect();
  }, [videoId]);

  async function submit(e) {
    e.preventDefault();
    if (!input.trim()) return;
    await api.post(`/videos/${videoId}/comments`, { content: input });
    setInput('');
  }

  return (
    <div className="flex flex-col h-full">
      <form onSubmit={submit} className="p-3 border-b flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Add a comment... @mention teammates"
          className="flex-1 border rounded px-3 py-1.5 text-sm"
        />
        <button type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded text-sm">Send</button>
      </form>
      <div className="flex-1 overflow-y-auto">
        {comments.map(c => (
          <div key={c._id} className="p-3 border-b">
            <div className="flex gap-2 items-center mb-1">
              <span className="font-medium text-sm">{c.authorId.name}</span>
              {c.timestampMs != null && (
                <span className="text-xs text-blue-500 font-mono">{formatMs(c.timestampMs)}</span>
              )}
            </div>
            <p className="text-sm text-gray-700">{c.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Deliverables
- [ ] Post a comment — appears in real-time for all video viewers
- [ ] Comment at specific timestamp shows time anchor and appears on video timeline
- [ ] @mention creates notification for mentioned user
- [ ] Emoji reaction toggles correctly + broadcasts to all viewers
- [ ] Notification bell shows unread count

### Common Mistakes
- Accessing `io` inside a controller without attaching it to `app` — pass it via `app.set('io', io)` or middleware
- Not joining the Socket.io room before broadcasting — events are silently dropped
- Sending emails synchronously in the comment route — adds 500ms+ latency to every comment

---

## Phase 11 — Screen & Webcam Recording

### Goal
In-browser recording using browser-native APIs: screen-only, webcam-only, or screen + webcam picture-in-picture overlay. Preview, then upload via the same presigned URL pipeline.

### Why This Phase Exists
This is the Loom-equivalent input — the primary way users create videos. All recording happens client-side, zero server load during recording.

### Recorder Component

```javascript
// client/src/components/Recorder.jsx
import { useState, useRef } from 'react';
import api from '../api/axios';
import axios from 'axios';

// State machine: idle → countdown → recording → preview → uploading → done
export function Recorder({ workspaceId, channelId, onSuccess }) {
  const [phase, setPhase] = useState('idle');
  const [countdown, setCountdown] = useState(3);
  const [duration, setDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const blobRef = useRef(null);
  const canvasRef = useRef(null);
  const timerRef = useRef(null);

  async function startRecording(mode) {
    // mode: 'screen' | 'webcam' | 'both'
    let stream;

    if (mode === 'screen') {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
    } else if (mode === 'webcam') {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    } else {
      // Both: composite screen + webcam PiP
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
      const webcamStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
      stream = compositeStreams(screenStream, webcamStream);
    }

    // Countdown
    setPhase('countdown');
    for (let i = 3; i > 0; i--) {
      setCountdown(i);
      await sleep(1000);
    }

    setPhase('recording');
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType: getSupportedMimeType() });
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      blobRef.current = blob;
      setPreviewUrl(URL.createObjectURL(blob));
      setPhase('preview');
    };
    recorder.start(1000);
    mediaRecorderRef.current = recorder;

    // Duration counter
    timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
  }

  function stopRecording() {
    clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop());
  }

  async function uploadRecording() {
    setPhase('uploading');
    const ext = blobRef.current.type.includes('webm') ? 'webm' : 'mp4';
    const file = new File([blobRef.current], `recording.${ext}`, { type: blobRef.current.type });

    const { data: { presignedUrl, key } } = await api.post('/videos/presigned', {
      filename: file.name, contentType: file.type, workspaceId,
    });

    await axios.put(presignedUrl, file, { headers: { 'Content-Type': file.type } });

    const { data: video } = await api.post('/videos/confirm', {
      key, workspaceId, channelId, title: `Recording ${new Date().toLocaleDateString()}`,
    });
    onSuccess(video);
    setPhase('done');
  }

  function getSupportedMimeType() {
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    return types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  }

  function compositeStreams(screenStream, webcamStream) {
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext('2d');
    const screenVideo = Object.assign(document.createElement('video'), { srcObject: screenStream, autoplay: true, muted: true });
    const webcamVideo = Object.assign(document.createElement('video'), { srcObject: webcamStream, autoplay: true, muted: true });
    function draw() { ctx.drawImage(screenVideo, 0, 0, 1280, 720); ctx.drawImage(webcamVideo, 1280-256-12, 720-192-12, 256, 192); requestAnimationFrame(draw); }
    screenVideo.onplay = draw;
    const canvasStream = canvas.captureStream(30);
    screenStream.getAudioTracks().forEach(t => canvasStream.addTrack(t));
    return canvasStream;
  }

  // UI rendering by phase
  if (phase === 'idle') return (
    <div className="flex gap-2">
      <button onClick={() => startRecording('screen')} className="px-4 py-2 bg-blue-600 text-white rounded text-sm">Record Screen</button>
      <button onClick={() => startRecording('webcam')} className="px-4 py-2 bg-gray-700 text-white rounded text-sm">Record Webcam</button>
      <button onClick={() => startRecording('both')} className="px-4 py-2 bg-purple-600 text-white rounded text-sm">Screen + Cam</button>
    </div>
  );

  if (phase === 'countdown') return <div className="text-6xl font-bold text-center text-blue-600">{countdown}</div>;

  if (phase === 'recording') return (
    <div className="flex items-center gap-4">
      <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
      <span className="font-mono text-red-600">{formatSeconds(duration)}</span>
      <button onClick={stopRecording} className="px-4 py-2 bg-red-600 text-white rounded text-sm">Stop</button>
    </div>
  );

  if (phase === 'preview') return (
    <div className="space-y-3">
      <video src={previewUrl} controls className="w-full rounded bg-black" />
      <div className="flex gap-2">
        <button onClick={uploadRecording} className="px-4 py-2 bg-blue-600 text-white rounded text-sm">Upload</button>
        <button onClick={() => { setPhase('idle'); setDuration(0); URL.revokeObjectURL(previewUrl); }} className="px-4 py-2 border rounded text-sm">Discard</button>
      </div>
    </div>
  );

  if (phase === 'uploading') return <p className="text-sm text-gray-500">Uploading...</p>;
  if (phase === 'done') return <p className="text-sm text-green-600">✓ Uploaded and processing</p>;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const formatSeconds = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
```

### Deliverables
- [ ] Screen recording works in Chrome, Firefox, Edge
- [ ] Webcam PiP correctly overlays on screen recording
- [ ] Preview plays before upload
- [ ] Upload goes to S3 and triggers AI pipeline
- [ ] Recording duration shows while recording

### Common Mistakes
- Not stopping all media tracks on stop — camera LED stays on after recording ends
- Keeping all chunks in a JS array for long recordings — use IndexedDB for recordings > 15 minutes
- Assuming `video/webm` is always supported — detect and use `getSupportedMimeType()` check

---

## Phase 12 — Workspace Management & Team

### Goal
Workspace settings, email invites, member management, role changes, channel management.

### Why This Phase Exists
Without team management you cannot onboard multiple users to the same workspace. This is required before any real team usage.

### Backend Routes

```javascript
// Workspace CRUD
GET    /api/workspaces/:id
PUT    /api/workspaces/:id          // requireWorkspaceRole('ADMIN')
DELETE /api/workspaces/:id          // requireWorkspaceRole('OWNER')

// Members
GET    /api/workspaces/:id/members
PUT    /api/workspaces/:id/members/:userId    // change role (OWNER only)
DELETE /api/workspaces/:id/members/:userId    // remove member

// Invites
POST   /api/workspaces/:id/invite
POST   /api/invites/:token/accept

// Channels
POST   /api/workspaces/:id/channels
PUT    /api/channels/:id
DELETE /api/channels/:id
```

### Invite Flow

```javascript
// server/src/controllers/workspace.controller.js
const { nanoid } = require('nanoid');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});

exports.inviteMember = async (req, res) => {
  const { email, role = 'MEMBER' } = req.body;
  const { workspaceId } = req.params;

  const token = nanoid(32);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

  await WorkspaceInvite.create({ token, workspaceId, email, role, expiresAt });

  const workspace = await Workspace.findById(workspaceId);
  const inviteUrl = `${process.env.CLIENT_URL}/invite/${token}`;

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: `You've been invited to ${workspace.name}`,
    html: `<p>Join <strong>${workspace.name}</strong> on AsyncVideo.</p>
           <a href="${inviteUrl}">Accept Invite</a>
           <p>This link expires in 48 hours.</p>`,
  });

  res.json({ success: true });
};

exports.acceptInvite = async (req, res) => {
  const invite = await WorkspaceInvite.findOne({
    token: req.params.token,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!invite) return res.status(410).json({ error: 'Invite expired or already used' });

  // Create membership
  await WorkspaceMember.findOneAndUpdate(
    { workspaceId: invite.workspaceId, userId: req.user.userId },
    { role: invite.role },
    { upsert: true, new: true }
  );

  // Mark used
  await WorkspaceInvite.findByIdAndUpdate(invite._id, { usedAt: new Date() });

  res.json({ workspaceId: invite.workspaceId });
};
```

### Deliverables
- [ ] Invite user by email — they receive the invite link
- [ ] Accept invite creates WorkspaceMember with correct role
- [ ] Expired invites return 410 Gone
- [ ] Role change takes effect on next API request
- [ ] Private channels not returned to non-members in channel list

### Common Mistakes
- Not marking invites as used — old links remain valid forever
- Allowing members to change their own role
- Not checking invite expiry — invites from 6 months ago should not work

---

## Phase 13 — AI Knowledge Assistant (RAG Chat)

### Goal
Workspace-scoped AI chat: users ask questions, the system retrieves relevant video segments via Atlas Vector Search, and GPT-4o streams an answer with citations back to specific videos.

### Why This Phase Exists
This is the knowledge layer — turning recorded video into queryable institutional memory. Every video recorded makes the assistant smarter.

### Streaming Chat Endpoint

```javascript
// server/src/routes/ai.routes.js
router.post('/ai/chat', verifyToken, async (req, res) => {
  const { message, workspaceId, history = [] } = req.body;

  // 1. Embed query
  const embeddingRes = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: message,
  });
  const queryVector = embeddingRes.data[0].embedding;

  // 2. Workspace-scoped retrieval
  const workspaceVideos = await Video.find({ workspaceId }).select('_id');
  const videoIds = workspaceVideos.map(v => v._id);

  const contextDocs = await TranscriptSegment.aggregate([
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

  const contextText = contextDocs.map((d, i) =>
    `[Source ${i+1}: "${d.video.aiTitle || d.video.title}" at ${formatMs(d.startMs)}]\n${d.text}`
  ).join('\n\n');

  // 3. Stream response
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const stream = await openai.chat.completions.create({
    model: 'gpt-4o',
    stream: true,
    messages: [
      {
        role: 'system',
        content: `You are a knowledge assistant for the team's video library.
Answer questions ONLY using the provided context. Cite sources as [Source N].
If the answer isn't in the context, say so clearly.`,
      },
      ...history.slice(-6), // last 3 turns
      { role: 'user', content: `Context:\n${contextText}\n\nQuestion: ${message}` },
    ],
  });

  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content ?? '';
    if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
  }

  // Send citations
  res.write(`data: ${JSON.stringify({ citations: contextDocs, done: true })}\n\n`);
  res.end();
});
```

### Frontend Chat Component

```javascript
// client/src/components/AiChat.jsx
import { useState, useRef } from 'react';

export function AiChat({ workspaceId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    const userMsg = { role: 'user', content: input };
    const history = messages.map(m => ({ role: m.role, content: m.text }));
    setMessages(prev => [...prev, { role: 'user', text: input }]);
    setInput('');
    setStreaming(true);

    let assistantText = '';
    const assistantIdx = messages.length + 1;
    setMessages(prev => [...prev, { role: 'assistant', text: '', citations: [] }]);

    const response = await fetch(`${import.meta.env.VITE_API_URL}/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
      },
      body: JSON.stringify({ message: input, workspaceId, history }),
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = decoder.decode(value).split('\n').filter(l => l.startsWith('data: '));
      for (const line of lines) {
        const data = JSON.parse(line.replace('data: ', ''));
        if (data.text) {
          assistantText += data.text;
          setMessages(prev => prev.map((m, i) =>
            i === assistantIdx ? { ...m, text: assistantText } : m
          ));
        }
        if (data.citations) {
          setMessages(prev => prev.map((m, i) =>
            i === assistantIdx ? { ...m, citations: data.citations } : m
          ));
        }
      }
    }
    setStreaming(false);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-xs rounded-lg px-3 py-2 text-sm ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
              <p>{m.text}</p>
              {m.citations?.length > 0 && (
                <div className="mt-2 space-y-1">
                  {m.citations.map((c, j) => (
                    <a key={j} href={`/video/${c.videoId}?t=${c.startMs}`}
                      className="block text-xs text-blue-400 underline">
                      Source {j+1}: {c.video.aiTitle}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {streaming && <div className="text-xs text-gray-400 animate-pulse">Thinking...</div>}
      </div>
      <form onSubmit={sendMessage} className="p-3 border-t flex gap-2">
        <input value={input} onChange={e => setInput(e.target.value)}
          placeholder="Ask about your team's videos..."
          className="flex-1 border rounded px-3 py-2 text-sm" />
        <button type="submit" disabled={streaming}
          className="px-4 py-2 bg-blue-600 text-white rounded text-sm disabled:opacity-50">
          Ask
        </button>
      </form>
    </div>
  );
}
```

### Deliverables
- [ ] Ask "What did we decide about X?" — streamed answer within 3 seconds
- [ ] Citations link to correct video at correct timestamp
- [ ] Follow-up questions use conversation history (last 3 turns)
- [ ] Cross-workspace leakage impossible (test by querying with different workspace IDs)
- [ ] Empty context handled — "I don't have information about that"

### Common Mistakes
- Not scoping the vector search to the workspace's videoIds — critical security issue
- Not streaming — users will abandon if waiting more than 3 seconds
- Sending the full message history to GPT — costs tokens fast, cap at last 6 messages

---

## Appendix A — Environment Variables Reference

```bash
# App
PORT=5000
CLIENT_URL=http://localhost:3000

# MongoDB
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/asyncvideo?retryWrites=true&w=majority

# Auth
JWT_SECRET=your-random-secret-minimum-32-characters
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
SERVER_URL=http://localhost:5000

# AWS S3
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=us-east-1
S3_BUCKET_NAME=asyncvideo-videos

# AI
OPENAI_API_KEY=
DEEPGRAM_API_KEY=

# Email
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your@gmail.com
EMAIL_PASS=your-gmail-app-password
```

---

## Appendix B — API Routes Reference

```
AUTH
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/google
GET    /api/auth/google/callback
GET    /api/auth/me

WORKSPACES
POST   /api/workspaces
GET    /api/workspaces/:id
PUT    /api/workspaces/:id
GET    /api/workspaces/:id/members
PUT    /api/workspaces/:id/members/:userId
DELETE /api/workspaces/:id/members/:userId
POST   /api/workspaces/:id/invite
POST   /api/invites/:token/accept

CHANNELS
GET    /api/channels?workspaceId=
POST   /api/workspaces/:id/channels
PUT    /api/channels/:id
DELETE /api/channels/:id

VIDEOS
POST   /api/videos/presigned
POST   /api/videos/confirm
GET    /api/videos?workspaceId=&channelId=&cursor=&limit=
GET    /api/videos/:id
GET    /api/videos/:id/ai
DELETE /api/videos/:id

COMMENTS
GET    /api/videos/:id/comments
POST   /api/videos/:id/comments
PUT    /api/comments/:id
DELETE /api/comments/:id
POST   /api/comments/:id/reactions

SEARCH
GET    /api/search?q=&workspaceId=

AI CHAT
POST   /api/ai/chat              (SSE streaming)

NOTIFICATIONS
GET    /api/notifications
PUT    /api/notifications/:id/read
PUT    /api/notifications/read-all
```

---

## Appendix C — Phase Order & Dependencies

```
Phase 01  Project Scaffold
    └── Phase 02  MongoDB Schema Design
            └── Phase 03  Authentication
                    └── Phase 04  Video Upload & Storage
                            └── Phase 05  Video Processing (FFmpeg)
                                    └── Phase 06  Video Player & Workspace UI
                                            └── Phase 07  Transcription Pipeline
                                                    └── Phase 08  AI Summary & Extraction
                                                            └── Phase 09  Semantic Search & Embeddings
                                                                    └── Phase 13  AI RAG Chat
                                    ├── Phase 10  Async Collaboration (Comments)
                                    ├── Phase 11  Screen & Webcam Recording
                                    └── Phase 12  Workspace Management & Team
```

---

## Appendix D — npm Packages Reference

```bash
# Server
npm install express mongoose cors helmet morgan dotenv
npm install bcryptjs jsonwebtoken passport passport-google-oauth20
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
npm install fluent-ffmpeg fs-extra
npm install openai @deepgram/sdk
npm install socket.io nodemailer nanoid

# Client
npm install axios react-router-dom zustand
npm install hls.js
npm install socket.io-client
npm install tailwindcss postcss autoprefixer
npm install lodash   # for debounce in search
```

---

*MERN Stack — MongoDB · Express · React · Node.js. No Next.js. No Redis. No Docker required.*
