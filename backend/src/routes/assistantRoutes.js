import express from 'express';
import {
  handleAssistantChat,
  handleAssistantTts,
  handleAssistantStt,
  getAssistantHistory,
  clearAssistantHistory
} from '../controllers/assistantController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';

const router = express.Router();

router.use(authenticate);

// Persistent AI Copilot Chat & Poster History
router.get('/history', getAssistantHistory);
router.delete('/history', clearAssistantHistory);

// AI Copilot Chat Endpoint: handles message + optional file upload
router.post('/chat', uploadSingle, handleAssistantChat);

// AI Copilot Neural TTS Endpoint: crystal-clear multi-language speech MP3
router.post('/tts', handleAssistantTts);

// AI Copilot Local Whisper STT Endpoint: offline-capable voice input (fixes Electron/Brave)
router.post('/stt', uploadSingle, handleAssistantStt);

export default router;

