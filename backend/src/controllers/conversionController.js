import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import * as conversionService from '../services/conversionService.js';
import { saveBufferAsMediaVaultFile } from '../utils/vaultFileSaver.js';
import { query } from '../database/db.js';
import mammoth from 'mammoth';
import XLSX from 'xlsx';
import JSZip from 'jszip';

// Resolve source file from req.file or req.body.fileId
async function resolveInput(req) {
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
      throw new Error('Selected file not found or unauthorized.');
    }
    return {
      filePath: res.rows[0].file_path,
      originalName: res.rows[0].original_name,
      fileId: res.rows[0].id,
      isUploaded: false
    };
  }

  throw new Error('Please select or upload a file for conversion.');
}

/**
 * Universal File Converter
 */
export async function handleUniversalConvert(req, res, next) {
  try {
    const input = await resolveInput(req);
    const {
      targetFormat,
      saveToVault = true,
      options = {}
    } = req.body;

    if (!targetFormat) {
      return res.status(400).json({ success: false, message: 'Please specify targetFormat.' });
    }

    let opts = {};
    try {
      opts = typeof req.body.options === 'string' ? JSON.parse(req.body.options) : (options || {});
    } catch (e) {
      opts = {};
    }

    const toolId = req.body.toolId || opts.toolId || '';
    const ext = path.extname(input.originalName).replace('.', '').toLowerCase();
    const cleanBaseName = path.parse(input.originalName).name;
    const normTarget = targetFormat.toLowerCase().replace('.', '');
    const isSticker = normTarget === 'sticker' ||
                      toolId === 'create-sticker' ||
                      toolId === 'gif-to-sticker' ||
                      (Boolean(opts.asSticker) && toolId !== 'sticker-to-png' && toolId !== 'sticker-to-jpg' && !['png', 'jpg', 'jpeg'].includes(normTarget));

    const outExt = isSticker ? 'webp' : normTarget;
    const outFilename = `${cleanBaseName}${isSticker ? '-sticker' : ''}.${outExt}`;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const tempOutputPath = path.join(uploadDir, `converted-${Date.now()}-${uuidv4()}.${outExt}`);

    let resultMeta = {};

    const isSameFormatUtility = toolId === 'pdf-watermark' || toolId === 'xlsx-dedup' || toolId === 'pdf-compress' || toolId === 'gif-reverse';

    // Friendly message when the uploaded file is already in the target format
    if (ext === normTarget && !isSticker && !isSameFormatUtility && !opts.reverse && !opts.quality && !opts.width && !opts.height) {
      const hint = toolId === 'pptx-to-pdf'
        ? ' Please upload a .PPTX or .PPT file for PowerPoint to PDF.'
        : ' Please upload a different source format or choose another target tool.';
      const err = new Error(`This file is already in .${ext.toUpperCase()} format.${hint}`);
      err.statusCode = 400;
      throw err;
    }

    // 1. PDF conversions
    if (ext === 'pdf') {
      if (toolId === 'pdf-watermark' || (normTarget === 'pdf' && opts.watermarkText)) {
        resultMeta = await conversionService.watermarkPdf(input.filePath, tempOutputPath, opts.watermarkText || 'CONFIDENTIAL');
      } else if (toolId === 'pdf-compress') {
        resultMeta = await conversionService.compressPdf(input.filePath, tempOutputPath);
      } else if (normTarget === 'docx' || normTarget === 'doc') {
        resultMeta = await conversionService.convertPdfToWord(input.filePath, tempOutputPath);
      } else if (normTarget === 'xlsx' || normTarget === 'csv') {
        resultMeta = await conversionService.convertPdfToExcel(input.filePath, tempOutputPath);
      } else if (normTarget === 'txt') {
        resultMeta = await conversionService.convertPdfToTxt(input.filePath, tempOutputPath);
      } else if (normTarget === 'html') {
        resultMeta = await conversionService.convertPdfToHtml(input.filePath, tempOutputPath);
      } else if (['jpg', 'jpeg', 'png', 'webp'].includes(normTarget)) {
        resultMeta = await conversionService.convertImage(input.filePath, normTarget, tempOutputPath, options);
      } else {
        throw new Error(`Unsupported conversion from PDF to ${normTarget}`);
      }
    }
    // 2. Word conversions
    else if (ext === 'docx' || ext === 'doc') {
      if (normTarget === 'pdf') {
        resultMeta = await conversionService.convertWordToPdf(input.filePath, tempOutputPath);
      } else if (normTarget === 'html') {
        resultMeta = await conversionService.convertWordToHtml(input.filePath, tempOutputPath);
      } else if (normTarget === 'txt') {
        resultMeta = await conversionService.convertWordToTxt(input.filePath, tempOutputPath);
      } else if (normTarget === 'xlsx') {
        resultMeta = await conversionService.convertWordToExcel(input.filePath, tempOutputPath);
      } else {
        throw new Error(`Unsupported conversion from Word to ${normTarget}`);
      }
    }
    // 3. Excel conversions
    else if (['xlsx', 'xls', 'csv'].includes(ext)) {
      if (toolId === 'xlsx-dedup' || normTarget === 'xlsx') {
        resultMeta = await conversionService.deduplicateExcel(input.filePath, tempOutputPath);
      } else {
        resultMeta = await conversionService.convertExcel(input.filePath, normTarget, tempOutputPath);
      }
    }
    // 4. PowerPoint conversions
    else if (ext === 'pptx' || ext === 'ppt') {
      resultMeta = await conversionService.convertPowerPoint(input.filePath, normTarget, tempOutputPath);
    }
    // 5. Image conversions & Stickers
    else if (['jpg', 'jpeg', 'png', 'webp', 'avif', 'tiff', 'bmp', 'jfif', 'svg'].includes(ext)) {
      if (isSticker) {
        resultMeta = await conversionService.createSticker(input.filePath, tempOutputPath, opts);
      } else {
        resultMeta = await conversionService.convertImage(input.filePath, normTarget, tempOutputPath, opts);
      }
    }
    // 6. GIF conversions
    else if (ext === 'gif') {
      if (normTarget === 'mp4') {
        resultMeta = await conversionService.convertGifToVideo(input.filePath, tempOutputPath);
      } else if (opts.reverse) {
        resultMeta = await conversionService.reverseGif(input.filePath, tempOutputPath);
      } else if (isSticker) {
        resultMeta = await conversionService.convertGifToSticker(input.filePath, tempOutputPath);
      } else {
        resultMeta = await conversionService.convertImage(input.filePath, normTarget, tempOutputPath, opts);
      }
    }
    // 7. Video conversions
    else if (['mp4', 'mov', 'avi', 'webm', 'mkv'].includes(ext)) {
      if (normTarget === 'gif') {
        resultMeta = await conversionService.convertVideoToGif(input.filePath, tempOutputPath, opts);
      } else if (normTarget === 'mp3' || normTarget === 'wav') {
        resultMeta = await conversionService.extractAudioFromVideo(input.filePath, tempOutputPath);
      } else {
        resultMeta = await conversionService.convertVideo(input.filePath, tempOutputPath, opts);
      }
    }
    // 8. Audio conversions
    else if (['mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a', 'webm'].includes(ext)) {
      if (['txt', 'text', 'docx', 'srt', 'json'].includes(normTarget) || toolId === 'audio-to-text') {
        resultMeta = await conversionService.convertAudioToTranscript(input.filePath, tempOutputPath, opts);
      } else {
        resultMeta = await conversionService.convertAudio(input.filePath, tempOutputPath, opts);
      }
    }
    // 9. Text to Audio (TTS)
    else if (['txt', 'text'].includes(ext) || toolId === 'text-to-audio' || ((['docx', 'doc', 'pdf'].includes(ext)) && normTarget === 'mp3')) {
      resultMeta = await conversionService.convertTextToAudio(input.filePath, tempOutputPath, opts);
    } else {
      throw new Error(`Format .${ext} is currently unsupported for conversion to .${normTarget}`);
    }

    // Support multi-slide PowerPoint image export bundled cleanly into a single ZIP archive
    const actualOutputPath = resultMeta.finalOutputPath || tempOutputPath;
    const effectiveExt = resultMeta.overrideExt || normTarget;
    let effectiveFilename = outFilename;
    if (resultMeta.overrideExt === 'zip' && !outFilename.toLowerCase().endsWith('.zip')) {
      const base = path.parse(input.originalName).name;
      effectiveFilename = `${base}_all_${resultMeta.slideCount || 'slides'}_slides.zip`;
    }

    // Verify output file exists on disk
    if (!fs.existsSync(actualOutputPath)) {
      throw new Error('Output conversion file was not created.');
    }

    const outputBuffer = fs.readFileSync(actualOutputPath);
    let savedFile = null;

    const shouldSaveToVault = saveToVault !== false && saveToVault !== 'false';
    if (shouldSaveToVault) {
      savedFile = await saveBufferAsMediaVaultFile(
        req.user.id,
        outputBuffer,
        effectiveFilename,
        { summary: `Converted ${ext.toUpperCase()} to ${effectiveExt.toUpperCase()}` }
      );
    }

    // Strip bulky base64 slideImages before logging to processing_jobs JSONB
    const { slideImages, ...loggableMeta } = resultMeta;

    // Log in processing_jobs
    await query(
      `INSERT INTO processing_jobs (user_id, job_type, status, progress_percent, output_file_id, output_metadata)
       VALUES ($1, 'universal_convert', 'completed', 100, $2, $3)`,
      [
        req.user.id,
        savedFile ? savedFile.id : null,
        JSON.stringify({ from: ext, to: effectiveExt, ...loggableMeta })
      ]
    );

    const isImgOutput = ['webp', 'png', 'jpg', 'jpeg', 'gif'].includes(effectiveExt);
    const mimeGuess =
      effectiveExt === 'txt' ? 'text/plain;charset=utf-8' :
      effectiveExt === 'csv' ? 'text/csv;charset=utf-8' :
      effectiveExt === 'json' ? 'application/json;charset=utf-8' :
      effectiveExt === 'html' ? 'text/html;charset=utf-8' :
      effectiveExt === 'pdf' ? 'application/pdf' :
      effectiveExt === 'zip' ? 'application/zip' :
      isImgOutput ? `image/${effectiveExt === 'jpg' ? 'jpeg' : effectiveExt}` :
      'application/octet-stream';
    const dataUrlFallback = (!savedFile && outputBuffer.length <= 5 * 1024 * 1024)
      ? `data:${mimeGuess};base64,${outputBuffer.toString('base64')}`
      : null;
    const previewUrl = isImgOutput
      ? `data:image/${effectiveExt === 'jpg' ? 'jpeg' : effectiveExt};base64,${outputBuffer.toString('base64')}`
      : (savedFile ? `/api/files/${savedFile.id}/download` : dataUrlFallback);

    res.json({
      success: true,
      message: slideImages?.length > 1
        ? `Successfully exported all ${slideImages.length} slides as images (bundled in ZIP).`
        : `Successfully converted to ${effectiveExt.toUpperCase()}.`,
      file: savedFile,
      filename: effectiveFilename,
      downloadUrl: savedFile ? `/api/files/${savedFile.id}/download` : dataUrlFallback,
      previewUrl,
      transcript: resultMeta.transcript || null,
      verbatim: resultMeta.verbatim || null,
      segments: resultMeta.segments || null,
      duration: resultMeta.duration || null,
      metadata: resultMeta
    });
  } catch (err) {
    next(err);
  }
}

/**
 * OCR Text Extraction (Image to Text / Scanned Document OCR)
 */
export async function handleOcr(req, res, next) {
  try {
    const input = await resolveInput(req);
    const { language = 'eng', saveToVault = true } = req.body;

    const ocrResult = await conversionService.runOcr(input.filePath, language);
    const cleanBase = path.parse(input.originalName || 'image').name;
    const outFilename = `${cleanBase}-extracted-text.txt`;
    const outputBuffer = Buffer.from(ocrResult.text || '', 'utf-8');

    let savedFile = null;
    const shouldSaveToVault = saveToVault !== false && saveToVault !== 'false';
    if (shouldSaveToVault && ocrResult.text) {
      savedFile = await saveBufferAsMediaVaultFile(
        req.user.id,
        outputBuffer,
        outFilename,
        { summary: `Extracted text (${ocrResult.wordCount || 0} words • ${ocrResult.confidence || 0}% confidence)` }
      );
    }

    const downloadFallback = `data:text/plain;charset=utf-8,${encodeURIComponent(ocrResult.text || '')}`;

    res.json({
      success: true,
      message: ocrResult.text
        ? 'Text extracted from image successfully.'
        : 'No readable text was detected in this image.',
      text: ocrResult.text,
      confidence: ocrResult.confidence,
      lines: ocrResult.lines,
      wordCount: ocrResult.wordCount,
      charCount: ocrResult.charCount,
      language: ocrResult.language,
      source: ocrResult.source,
      filename: outFilename,
      file: savedFile,
      size: outputBuffer.length,
      downloadUrl: savedFile ? `/api/files/${savedFile.id}/download` : downloadFallback
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Audio to Transcript / Text
 */
export async function handleAudioToText(req, res, next) {
  try {
    const input = await resolveInput(req);
    const {
      language = 'eng',
      targetFormat = 'txt',
      includeTimestamps = true,
      clientTranscript = null,
      saveToVault = true
    } = req.body;

    const normTarget = (targetFormat || 'txt').toLowerCase().replace('.', '');
    const cleanBase = path.parse(input.originalName).name;
    const outFilename = `${cleanBase}-transcript.${normTarget}`;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const tempOutputPath = path.join(uploadDir, `transcript-${Date.now()}-${uuidv4()}.${normTarget}`);

    const resultMeta = await conversionService.convertAudioToTranscript(
      input.filePath,
      tempOutputPath,
      { language, includeTimestamps, clientTranscript }
    );

    const outputBuffer = fs.readFileSync(tempOutputPath);
    let savedFile = null;

    const shouldSaveToVault = saveToVault !== false && saveToVault !== 'false';
    if (shouldSaveToVault) {
      savedFile = await saveBufferAsMediaVaultFile(
        req.user.id,
        outputBuffer,
        outFilename,
        { summary: `Audio Transcript (${resultMeta.duration || 'Full'})` }
      );
    }

    res.json({
      success: true,
      message: 'Audio transcribed successfully.',
      file: savedFile,
      filename: outFilename,
      downloadUrl: savedFile ? `/api/files/${savedFile.id}/download` : null,
      transcript: resultMeta.transcript,
      verbatim: resultMeta.verbatim || resultMeta.transcript,
      segments: resultMeta.segments,
      duration: resultMeta.duration,
      provider: resultMeta.provider,
      metadata: resultMeta
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Text to Audio (TTS)
 */
export async function handleTextToAudio(req, res, next) {
  try {
    let text = req.body.text || '';
    let originalName = 'spoken-narration.mp3';
    let inputPath = null;

    if (req.file && req.file.path) {
      inputPath = req.file.path;
      originalName = `${path.parse(req.file.originalname).name}-narration.mp3`;
    } else if (req.body.fileId) {
      const dbRes = await query(
        'SELECT * FROM files WHERE id = $1 AND user_id = $2 AND is_trashed = false',
        [req.body.fileId, req.user.id]
      );
      if (dbRes.rows.length > 0) {
        inputPath = dbRes.rows[0].file_path;
        originalName = `${path.parse(dbRes.rows[0].original_name).name}-narration.mp3`;
      }
    }

    const {
      language = 'en',
      speed = 'relaxed',
      saveToVault = true
    } = req.body;

    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const outFilename = originalName.endsWith('.mp3') ? originalName : `${originalName}.mp3`;
    const tempOutputPath = path.join(uploadDir, `tts-${Date.now()}-${uuidv4()}.mp3`);

    const resultMeta = await conversionService.convertTextToAudio(
      inputPath || text,
      tempOutputPath,
      { language, speed }
    );

    const outputBuffer = fs.readFileSync(tempOutputPath);
    let savedFile = null;

    const shouldSaveToVault = saveToVault !== false && saveToVault !== 'false';
    if (shouldSaveToVault) {
      savedFile = await saveBufferAsMediaVaultFile(
        req.user.id,
        outputBuffer,
        outFilename,
        { summary: `Text to Audio Narration (${resultMeta.language || language})` }
      );
    }

    res.json({
      success: true,
      message: 'Text converted to spoken audio successfully.',
      file: savedFile,
      filename: outFilename,
      downloadUrl: savedFile ? `/api/files/${savedFile.id}/download` : null,
      previewUrl: savedFile ? `/api/files/${savedFile.id}/download` : null,
      size: outputBuffer.length,
      metadata: resultMeta
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Universal Compression
 */
export async function handleCompression(req, res, next) {
  try {
    const input = await resolveInput(req);
    const ext = path.extname(input.originalName).replace('.', '').toLowerCase();
    const isAudioInput = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'].includes(ext);
    const outExt = isAudioInput ? 'mp3' : ext;
    const cleanBase = path.parse(input.originalName).name;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const outPath = path.join(uploadDir, `comp-${Date.now()}-${uuidv4()}.${outExt}`);

    let compResult = {};
    if (ext === 'pdf') {
      compResult = await conversionService.compressPdf(input.filePath, outPath);
    } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      compResult = await conversionService.convertImage(input.filePath, ext, outPath, { quality: 70 });
    } else if (['mp4', 'mov', 'webm'].includes(ext)) {
      compResult = await conversionService.convertVideo(input.filePath, outPath, { crf: 28 });
    } else if (isAudioInput) {
      compResult = await conversionService.convertAudio(input.filePath, outPath, { bitrate: '128k' });
    } else {
      throw new Error(`Compression not supported for .${ext}`);
    }

    const outputBuffer = fs.readFileSync(outPath);
    const savedFile = await saveBufferAsMediaVaultFile(
      req.user.id,
      outputBuffer,
      `compressed-${cleanBase}.${outExt}`,
      { summary: `Compressed ${ext.toUpperCase()}` }
    );

    res.json({
      success: true,
      message: 'File compressed successfully.',
      file: savedFile,
      downloadUrl: `/api/files/${savedFile.id}/download`,
      ...compResult
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Tools Catalog for Instant Global Search
 */
export async function getToolsCatalog(req, res) {
  const tools = [
    // PDF Studio
    { id: 'pdf-to-word', studio: 'pdf', title: 'PDF to Word', desc: 'Convert PDF documents to editable Microsoft Word DOCX', from: 'pdf', to: 'docx' },
    { id: 'pdf-to-excel', studio: 'pdf', title: 'PDF to Excel', desc: 'Extract tabular data from PDF into XLSX spreadsheets', from: 'pdf', to: 'xlsx' },
    { id: 'pdf-to-txt', studio: 'pdf', title: 'PDF to Text', desc: 'Extract plaintext content from PDF files', from: 'pdf', to: 'txt' },
    { id: 'pdf-to-html', studio: 'pdf', title: 'PDF to HTML', desc: 'Convert PDF pages into semantic HTML webpages', from: 'pdf', to: 'html' },
    { id: 'pdf-compress', studio: 'pdf', title: 'PDF Compression', desc: 'Reduce PDF file size while retaining document clarity', from: 'pdf', to: 'pdf' },
    { id: 'pdf-watermark', studio: 'pdf', title: 'PDF Watermark', desc: 'Stamp custom confidentiality watermark on all pages', from: 'pdf', to: 'pdf' },

    // Word Studio
    { id: 'word-to-pdf', studio: 'word', title: 'Word to PDF', desc: 'Convert DOCX documents to standardized PDF format', from: 'docx', to: 'pdf' },
    { id: 'word-to-html', studio: 'word', title: 'Word to HTML', desc: 'Convert Word documents to clean web HTML', from: 'docx', to: 'html' },
    { id: 'word-to-txt', studio: 'word', title: 'Word to TXT', desc: 'Extract clean raw text from Word documents', from: 'docx', to: 'txt' },
    { id: 'word-to-excel', studio: 'word', title: 'Word to Excel', desc: 'Extract tables from Word document into Excel workbook', from: 'docx', to: 'xlsx' },

    // Excel Studio
    { id: 'excel-to-pdf', studio: 'excel', title: 'Excel to PDF', desc: 'Render spreadsheet tables into landscape PDF pages', from: 'xlsx', to: 'pdf' },
    { id: 'excel-to-csv', studio: 'excel', title: 'Excel to CSV', desc: 'Export spreadsheets as comma-separated values', from: 'xlsx', to: 'csv' },
    { id: 'excel-to-json', studio: 'excel', title: 'Excel to JSON', desc: 'Convert spreadsheet records into JSON format', from: 'xlsx', to: 'json' },
    { id: 'excel-to-xml', studio: 'excel', title: 'Excel to XML', desc: 'Export spreadsheet rows as structured XML schema', from: 'xlsx', to: 'xml' },
    { id: 'excel-to-html', studio: 'excel', title: 'Excel to HTML', desc: 'Generate responsive HTML table from spreadsheet', from: 'xlsx', to: 'html' },
    { id: 'excel-dedup', studio: 'excel', title: 'Remove Duplicate Rows', desc: 'Clean duplicate rows from any Excel spreadsheet', from: 'xlsx', to: 'xlsx' },

    // PowerPoint Studio
    { id: 'ppt-to-pdf', studio: 'powerpoint', title: 'PowerPoint to PDF', desc: 'Convert presentation slides into high-res PDF presentation', from: 'pptx', to: 'pdf' },
    { id: 'ppt-to-img', studio: 'powerpoint', title: 'PowerPoint to Image', desc: 'Extract and render presentation slide thumbnails as PNG', from: 'pptx', to: 'png' },

    // Image Studio
    { id: 'img-webp', studio: 'image', title: 'Image to WebP', desc: 'Next-gen web compression for JPG and PNG', from: 'jpg', to: 'webp' },
    { id: 'img-png', studio: 'image', title: 'Image to PNG', desc: 'Convert any image format to lossless PNG', from: 'webp', to: 'png' },
    { id: 'img-avif', studio: 'image', title: 'Image to AVIF', desc: 'Ultra high-efficiency AVIF compression', from: 'png', to: 'avif' },

    // GIF Studio
    { id: 'video-to-gif', studio: 'gif', title: 'Video to GIF', desc: 'Convert video clips into animated GIFs with custom FPS', from: 'mp4', to: 'gif' },
    { id: 'gif-to-video', studio: 'gif', title: 'GIF to MP4', desc: 'Convert animated GIF to smooth H.264 video', from: 'gif', to: 'mp4' },
    { id: 'gif-reverse', studio: 'gif', title: 'Reverse GIF', desc: 'Play animated GIF frames in reverse sequence', from: 'gif', to: 'gif' },

    // Sticker Studio
    { id: 'img-to-sticker', studio: 'sticker', title: 'Image to Sticker', desc: 'Create 512x512 transparent WebP sticker for WhatsApp/Telegram', from: 'png', to: 'webp' },

    // Audio Studio
    { id: 'audio-mp3', studio: 'audio', title: 'Audio to MP3', desc: 'Convert WAV, AAC, OGG, or FLAC to MP3', from: 'wav', to: 'mp3' },
    { id: 'audio-wav', studio: 'audio', title: 'Audio to WAV', desc: 'Convert audio to uncompressed studio WAV', from: 'mp3', to: 'wav' },
    { id: 'audio-compress', studio: 'audio', title: 'Compress Audio', desc: 'Optimize bitrate (128k/64k) to reduce audio file size', from: 'mp3', to: 'mp3' },
    { id: 'audio-to-text', studio: 'audio', title: 'Audio to Transcript / Text', desc: 'Transcribe speech in audio to readable text, timestamps, subtitles & Word documents', from: 'audio', to: 'txt' },
    { id: 'text-to-audio', studio: 'audio', title: 'Text to Audio (TTS)', desc: 'Convert written text, document or script to natural spoken MP3 voice', from: 'text', to: 'mp3' },

    // Video Studio
    { id: 'video-mp4', studio: 'video', title: 'Video to MP4', desc: 'Convert MOV, AVI, or WebM to universal MP4', from: 'mov', to: 'mp4' },
    { id: 'video-audio', studio: 'video', title: 'Extract Audio from Video', desc: 'Extract MP3 audio track from any video', from: 'mp4', to: 'mp3' },
    { id: 'video-compress', studio: 'video', title: 'Video Compression', desc: 'Reduce video file size using H.264 CRF encoding', from: 'mp4', to: 'mp4' },

    // Archive Studio
    { id: 'create-zip', studio: 'archive', title: 'Create ZIP Archive', desc: 'Bundle multiple files into compressed ZIP', from: '*', to: 'zip' },
    { id: 'extract-zip', studio: 'archive', title: 'Extract ZIP Archive', desc: 'Unpack ZIP contents into individual files', from: 'zip', to: '*' },

    // AI Studio
    { id: 'img-to-txt', studio: 'image', title: 'Image to Text (OCR)', desc: 'Extract editable text from photos, screenshots, and receipts', from: 'png', to: 'txt' },
    { id: 'ai-ocr', studio: 'ai', title: 'AI Image / PDF to Text (OCR)', desc: 'Extract text from scanned documents, screenshots, and photos', from: 'png', to: 'txt' }
  ];

  res.json({ success: true, count: tools.length, tools });
}

/**
 * Create ZIP Archive from multiple files
 */
export async function handleCreateArchive(req, res, next) {
  try {
    let filePaths = [];
    if (req.files && req.files.length > 0) {
      filePaths = req.files.map(f => f.path);
    } else if (req.body.fileIds) {
      const ids = Array.isArray(req.body.fileIds) ? req.body.fileIds : JSON.parse(req.body.fileIds);
      const rows = await query('SELECT file_path FROM files WHERE id = ANY($1) AND user_id = $2', [ids, req.user.id]);
      filePaths = rows.rows.map(r => r.file_path);
    }

    if (filePaths.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide at least one file to create an archive.' });
    }

    const archiveName = req.body.archiveName ? (req.body.archiveName.endsWith('.zip') ? req.body.archiveName : `${req.body.archiveName}.zip`) : `Archive-${Date.now()}.zip`;
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const outPath = path.join(uploadDir, `archive-${Date.now()}-${uuidv4()}.zip`);

    const archiveResult = await conversionService.createArchive(filePaths, outPath, 'zip');
    const buffer = fs.readFileSync(outPath);
    const savedFile = await saveBufferAsMediaVaultFile(
      req.user.id,
      buffer,
      archiveName,
      { summary: `ZIP Archive created with ${filePaths.length} files.` }
    );

    res.json({
      success: true,
      message: 'ZIP Archive created successfully.',
      file: savedFile,
      downloadUrl: `/api/files/${savedFile.id}/download`,
      fileCount: filePaths.length,
      size: archiveResult.totalBytes
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Extract ZIP Archive
 */
export async function handleExtractArchive(req, res, next) {
  try {
    const input = await resolveInput(req);
    const uploadDir = path.resolve(process.cwd(), 'uploads');
    const extractDir = path.join(uploadDir, `extracted-${Date.now()}-${uuidv4()}`);

    const extractResult = await conversionService.extractArchive(input.filePath, extractDir);

    // Save extracted files to user vault
    const savedFiles = [];
    for (const item of extractResult.extractedFiles) {
      const p = path.join(extractDir, item.filename);
      if (fs.existsSync(p)) {
        const buf = fs.readFileSync(p);
        const sf = await saveBufferAsMediaVaultFile(
          req.user.id,
          buf,
          item.filename,
          { summary: `Extracted from ${input.originalName}` }
        );
        savedFiles.push(sf);
      }
    }

    res.json({
      success: true,
      message: `Extracted ${savedFiles.length} files successfully.`,
      extractedFiles: savedFiles
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Rich server-side content preview for Office documents (DOCX, XLSX, PPTX) and ZIP archives
 */
export async function handleContentPreview(req, res, next) {
  try {
    const fileId = parseInt(req.params.fileId, 10);
    if (Number.isNaN(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }
    const fRes = await query(
      'SELECT id, original_name, file_path, extension FROM files WHERE id = $1 AND user_id = $2',
      [fileId, req.user.id]
    );
    if (fRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }
    const file = fRes.rows[0];
    if (!fs.existsSync(file.file_path)) {
      return res.status(404).json({ success: false, message: 'File missing on disk.' });
    }

    const ext = (file.extension || path.extname(file.original_name).replace('.', '')).toLowerCase();

    if (ext === 'docx' || ext === 'doc') {
      const result = await mammoth.extractRawText({ path: file.file_path });
      return res.json({
        success: true,
        preview: { kind: 'text', text: (result.value || '').slice(0, 15000) }
      });
    }

    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      const wb = XLSX.readFile(file.file_path);
      const sheetName = wb.SheetNames[0];
      const rows = sheetName
        ? XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' })
        : [];
      return res.json({
        success: true,
        preview: {
          kind: 'table',
          sheetName,
          rows: rows.slice(0, 40),
          totalLines: rows.length
        }
      });
    }

    if (ext === 'pptx') {
      const zip = await JSZip.loadAsync(fs.readFileSync(file.file_path));
      const slideNames = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => parseInt(a.match(/slide(\d+)\.xml/i)[1], 10) - parseInt(b.match(/slide(\d+)\.xml/i)[1], 10));

      const slides = [];
      for (let i = 0; i < Math.min(slideNames.length, 30); i++) {
        const xml = await zip.file(slideNames[i]).async('text');
        const runs = [...xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)]
          .map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim())
          .filter(Boolean);
        slides.push({
          index: i + 1,
          title: runs[0] || `Slide ${i + 1}`,
          snippet: runs.slice(1).join(' • ').slice(0, 180)
        });
      }
      return res.json({ success: true, preview: { kind: 'slides', slides } });
    }

    if (ext === 'zip') {
      const zip = await JSZip.loadAsync(fs.readFileSync(file.file_path));
      const entries = Object.values(zip.files)
        .filter((entry) => !entry.dir)
        .slice(0, 80)
        .map((entry) => ({
          name: entry.name,
          size: entry._data?.uncompressedSize ?? null
        }));
      return res.json({ success: true, preview: { kind: 'archive', entries } });
    }

    return res.json({ success: true, preview: null });
  } catch (err) {
    return next(err);
  }
}
