const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/auth.controller');

// Public routes
router.post('/register', ctrl.register);
router.post('/login', ctrl.login);
router.post('/logout', verifyToken, ctrl.logout);

// Protected routes
router.get('/me', verifyToken, ctrl.me);

module.exports = router;
