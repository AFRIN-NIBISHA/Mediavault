import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../database/db.js';
import { saveBufferAsMediaVaultFile } from '../utils/vaultFileSaver.js';
import * as videoService from '../services/videoService.js';

async function resolveVideoInput(req) {
  if (req.file && req.file.path) {
    return {
      filePath: req.file.path,
      originalName: req.file.originalname,
      isUploaded: true
    };
  }

  const fileId = req.body.fileId || req.query.fileId;
  if (fileId) {
    const res = await query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2 AND is_trashed = false',
      [fileId, req.user.id]
    );
    if (res.rows.length === 0) {
      throw new Error('Selected video file not found or unauthorized.');
    }
    return {
      filePath: res.rows[0].file_path,
      originalName: res.rows[0].original_name,
      fileId: res.rows[0].id,
      isUploaded: false
    };
  }

  throw new Error('Please upload or select a video file.');
}

export async function listUserVideos(req, res, next) {
  try {
    const result = await query(
      `SELECT id, original_name, file_size, extension, mime_type, created_at
       FROM files
       WHERE user_id = $1 AND is_trashed = false AND (file_category = 'videos' OR extension IN ('mp4', 'mov', 'avi', 'webm', 'mkv'))
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, videos: result.rows });
  } catch (err) {
    next(err);
  }
}

export async function handleProbeVideo(req, res, next) {
  try {
    const input = await resolveVideoInput(req);
    const metadata = await videoService.probeVideo(input.filePath);
    res.json({
      success: true,
      filename: input.originalName,
      metadata
    });
  } catch (err) {
    next(err);
  }
}

export async function handleEditVideo(req, res, next) {
  try {
    const input = await resolveVideoInput(req);
    let opts = {};
    if (req.body.options) {
      opts = typeof req.body.options === 'string' ? JSON.parse(req.body.options) : req.body.options;
    }

    const outFormat = String(opts.outputFormat || 'mp4').toLowerCase().replace('.', '');
    const allowedFormats = ['mp4', 'webm', 'gif', 'mp3'];
    const safeFormat = allowedFormats.includes(outFormat) ? outFormat : 'mp4';

    const cleanBase = path.parse(input.originalName).name;
    const outFilename = `${cleanBase}-edited.${safeFormat}`;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const tempOutputPath = path.join(uploadDir, `video-edit-${Date.now()}-${uuidv4()}.${safeFormat}`);

    const resultMeta = await videoService.editVideo(input.filePath, tempOutputPath, {
      ...opts,
      outputFormat: safeFormat
    });

    if (!fs.existsSync(tempOutputPath)) {
      throw new Error('Edited video file was not generated.');
    }

    const outputBuffer = fs.readFileSync(tempOutputPath);
    try {
      fs.unlinkSync(tempOutputPath);
    } catch {
      // Ignore cleanup error
    }

    const savedFile = await saveBufferAsMediaVaultFile(
      req.user.id,
      outputBuffer,
      outFilename,
      { summary: `Video Editor: Exported ${safeFormat.toUpperCase()}` }
    );

    await query(
      `INSERT INTO processing_jobs (user_id, job_type, status, progress_percent, output_file_id, output_metadata)
       VALUES ($1, 'video_edit', 'completed', 100, $2, $3)`,
      [req.user.id, savedFile.id, JSON.stringify(resultMeta)]
    );

    res.json({
      success: true,
      message: `Video edited and exported as ${safeFormat.toUpperCase()} successfully.`,
      file: savedFile,
      filename: outFilename,
      format: safeFormat,
      size: outputBuffer.length,
      downloadUrl: `/api/files/${savedFile.id}/download`,
      previewUrl: `/api/files/${savedFile.id}/download`,
      metadata: resultMeta
    });
  } catch (err) {
    next(err);
  }
}

export async function handleMergeVideos(req, res, next) {
  try {
    const inputPaths = [];

    if (req.files && Array.isArray(req.files)) {
      req.files.forEach(f => inputPaths.push(f.path));
    }

    let fileIds = req.body.fileIds;
    if (typeof fileIds === 'string') {
      try {
        fileIds = JSON.parse(fileIds);
      } catch {
        fileIds = fileIds.split(',').map(s => s.trim()).filter(Boolean);
      }
    }

    if (Array.isArray(fileIds) && fileIds.length > 0) {
      for (const id of fileIds) {
        const dbRes = await query(
          'SELECT file_path FROM files WHERE id = $1 AND user_id = $2 AND is_trashed = false',
          [id, req.user.id]
        );
        if (dbRes.rows.length > 0 && fs.existsSync(dbRes.rows[0].file_path)) {
          inputPaths.push(dbRes.rows[0].file_path);
        }
      }
    }

    if (inputPaths.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please select or upload at least 2 videos to merge.'
      });
    }

    const rawName = (req.body.outputName || `merged-video-${Date.now()}`).replace(/\.[^/.]+$/, '');
    const outFilename = `${rawName}.mp4`;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const tempOutputPath = path.join(uploadDir, `video-merge-${Date.now()}-${uuidv4()}.mp4`);

    const resultMeta = await videoService.mergeVideos(inputPaths, tempOutputPath);

    const outputBuffer = fs.readFileSync(tempOutputPath);
    try {
      fs.unlinkSync(tempOutputPath);
    } catch {
      // Ignore cleanup error
    }

    const savedFile = await saveBufferAsMediaVaultFile(
      req.user.id,
      outputBuffer,
      outFilename,
      { summary: `Video Editor: Merged ${resultMeta.mergedCount} videos` }
    );

    res.json({
      success: true,
      message: `Successfully merged ${resultMeta.mergedCount} videos into one MP4.`,
      file: savedFile,
      filename: outFilename,
      format: 'mp4',
      size: outputBuffer.length,
      downloadUrl: `/api/files/${savedFile.id}/download`,
      previewUrl: `/api/files/${savedFile.id}/download`,
      metadata: resultMeta
    });
  } catch (err) {
    next(err);
  }
}
