const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/video.controller');

router.use(verifyToken);

router.post('/upload-signature', ctrl.getUploadSignature);
router.post('/confirm', ctrl.confirmUpload);
router.get('/', ctrl.listVideos);
router.get('/:id', ctrl.getVideo);
router.patch('/:id', ctrl.updateVideo);
router.delete('/:id', ctrl.deleteVideo);
router.post('/:id/transcribe', ctrl.retryTranscription); // manual retry
router.post('/admin/re-embed-all', ctrl.reEmbedAll);     // backfill embeddings


// Phase 07 + 08
router.get('/:id/transcript', ctrl.getTranscript);
router.get('/:id/ai', ctrl.getAiData);
router.post('/:id/action-items/:itemId/toggle', ctrl.toggleActionItem);

// Comments — delegated to comment routes
router.use('/:videoId/comments', require('./comment.routes'));

module.exports = router;
