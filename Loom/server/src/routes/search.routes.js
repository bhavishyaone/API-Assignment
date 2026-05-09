const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { search } = require('../controllers/search.controller');

router.get('/', verifyToken, search);

module.exports = router;
