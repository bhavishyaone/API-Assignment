const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/comment.controller');

router.use(verifyToken);

router.get('/', ctrl.listNotifications);
router.post('/read-all', ctrl.markAllRead);

module.exports = router;
