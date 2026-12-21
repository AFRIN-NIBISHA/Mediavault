import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle, uploadMultiple } from '../middleware/upload.js';
import {
  listUserVideos,
  handleProbeVideo,
  handleEditVideo,
  handleMergeVideos
} from '../controllers/videoController.js';

const router = express.Router();

router.use(authenticate);

router.get('/list', listUserVideos);
router.post('/probe', uploadSingle, handleProbeVideo);
router.post('/edit', uploadSingle, handleEditVideo);
router.post('/merge', uploadMultiple, handleMergeVideos);

export default router;
