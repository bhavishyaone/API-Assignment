const router = require('express').Router({ mergeParams: true });
const { verifyToken } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/comment.controller');

router.use(verifyToken);

router.get('/', ctrl.listComments);
router.post('/', ctrl.createComment);
router.delete('/:commentId', ctrl.deleteComment);
router.post('/:commentId/react', ctrl.reactToComment);

module.exports = router;
