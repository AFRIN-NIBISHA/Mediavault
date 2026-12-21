import express from 'express';
import { handleAssistantChat, handleAssistantTts } from '../controllers/assistantController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';

const router = express.Router();

router.use(authenticate);

// AI Copilot Chat Endpoint: handles message + optional file upload
router.post('/chat', uploadSingle, handleAssistantChat);

// AI Copilot Neural TTS Endpoint: crystal-clear multi-language speech MP3
router.post('/tts', handleAssistantTts);

export default router;

