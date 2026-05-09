const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/channel.controller');

router.use(verifyToken);

router.get('/:channelId', ctrl.getChannel);
router.get('/:channelId/videos', ctrl.listChannelVideos);

module.exports = router;
