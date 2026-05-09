const Channel = require('../models/Channel');
const Video = require('../models/Video');

// GET /api/channels/:channelId
exports.getChannel = async (req, res) => {
  const channel = await Channel.findById(req.params.channelId);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });
  res.json(channel);
};

// GET /api/channels/:channelId/videos
exports.listChannelVideos = async (req, res) => {
  const { cursor, limit = 20 } = req.query;
  const query = { channelId: req.params.channelId };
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
