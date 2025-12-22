import express from 'express';
import { createGame, joinGame, getGame, getMyActiveGame } from '../controllers/gameController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/', protect, createGame);
router.post('/join', protect, joinGame);
router.get('/my/active', protect, getMyActiveGame);
router.get('/:id', protect, getGame);

export default router;
