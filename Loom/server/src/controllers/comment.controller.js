const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const User = require('../models/User');

// GET /api/videos/:videoId/comments
exports.listComments = async (req, res) => {
  const { videoId } = req.params;
  const comments = await Comment.find({ videoId, parentId: null })
    .populate('authorId', 'name avatarUrl')
    .sort({ createdAt: 1 });

  // Attach replies
  const withReplies = await Promise.all(
    comments.map(async (c) => {
      const replies = await Comment.find({ parentId: c._id })
        .populate('authorId', 'name avatarUrl')
        .sort({ createdAt: 1 });
      return { ...c.toObject(), replies };
    })
  );
  res.json(withReplies);
};

// POST /api/videos/:videoId/comments
exports.createComment = async (req, res) => {
  const { videoId } = req.params;
  const { content, timestampMs, parentId } = req.body;

  if (!content?.trim()) return res.status(400).json({ error: 'content is required' });

  const comment = await Comment.create({
    videoId,
    authorId: req.user.userId,
    content: content.trim().slice(0, 5000),
    timestampMs: timestampMs ?? null,
    parentId: parentId ?? null,
  });

  await comment.populate('authorId', 'name avatarUrl');

  // Parse @mentions → create notifications
  const mentions = content.match(/@(\w+)/g) ?? [];
  for (const mention of mentions) {
    const name = mention.slice(1);
    const mentioned = await User.findOne({ name: new RegExp(`^${name}$`, 'i') });
    if (mentioned && mentioned._id.toString() !== req.user.userId) {
      await Notification.create({
        userId: mentioned._id,
        type: 'MENTION',
        data: { videoId, commentId: comment._id, mentionedBy: req.user.userId },
      });
      // Emit real-time notification via Socket.io
      const io = req.app.get('io');
      io?.to(`user:${mentioned._id}`).emit('notification', { type: 'MENTION', videoId });
    }
  }

  // Broadcast comment to all video viewers
  const io = req.app.get('io');
  io?.to(`video:${videoId}`).emit('new-comment', comment);

  res.status(201).json(comment);
};

// DELETE /api/videos/:videoId/comments/:commentId
exports.deleteComment = async (req, res) => {
  const comment = await Comment.findOne({
    _id: req.params.commentId,
    authorId: req.user.userId,
  });
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  await comment.deleteOne();
  res.json({ message: 'Comment deleted' });
};

// POST /api/videos/:videoId/comments/:commentId/react
exports.reactToComment = async (req, res) => {
  const { emoji } = req.body;
  if (!emoji) return res.status(400).json({ error: 'emoji is required' });

  const comment = await Comment.findById(req.params.commentId);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  const existing = comment.reactions.findIndex(
    (r) => r.userId.toString() === req.user.userId && r.emoji === emoji
  );

  if (existing >= 0) {
    comment.reactions.splice(existing, 1); // toggle off
  } else {
    comment.reactions.push({ userId: req.user.userId, emoji });
  }

  await comment.save();

  const io = req.app.get('io');
  io?.to(`video:${comment.videoId}`).emit('reaction-updated', {
    commentId: comment._id,
    reactions: comment.reactions,
  });

  res.json(comment);
};

// GET /api/notifications
exports.listNotifications = async (req, res) => {
  const notifications = await Notification.find({ userId: req.user.userId })
    .sort({ createdAt: -1 })
    .limit(30);
  res.json(notifications);
};

// POST /api/notifications/read-all
exports.markAllRead = async (req, res) => {
  await Notification.updateMany({ userId: req.user.userId, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read' });
};
