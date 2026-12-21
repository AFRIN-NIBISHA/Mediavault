import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffmpeg from 'fluent-ffmpeg';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

const FFMPEG_BIN = ffmpegInstaller.path;

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseDurationToSeconds(str) {
  if (!str) return 0;
  const parts = str.split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

/**
 * Probe video metadata directly using ffmpeg -i stderr (works without ffprobe binary)
 */
export function probeVideo(filePath) {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return resolve({
        duration: 0,
        width: 1280,
        height: 720,
        fps: 30,
        hasAudio: false,
        videoCodec: 'unknown',
        audioCodec: 'none',
        fileSize: 0
      });
    }

    const fileSize = fs.statSync(filePath).size;

    execFile(FFMPEG_BIN, ['-hide_banner', '-i', filePath], { timeout: 15000 }, (_err, _stdout, stderr = '') => {
      const durMatch = stderr.match(/Duration:\s*(\d{2}:\d{2}:\d{2}(?:\.\d+)?)/);
      const duration = durMatch ? Number(parseDurationToSeconds(durMatch[1]).toFixed(2)) : 0;

      const videoMatch = stderr.match(/Stream #\d+:\d+.*Video:\s*([^,\s]+).*?,\s*(\d{2,5})x(\d{2,5})/i);
      const videoCodec = videoMatch ? videoMatch[1] : 'unknown';
      const width = videoMatch ? parseInt(videoMatch[2], 10) : 1280;
      const height = videoMatch ? parseInt(videoMatch[3], 10) : 720;

      const fpsMatch = stderr.match(/(\d+(?:\.\d+)?)\s*fps/i);
      const fps = fpsMatch ? Number(parseFloat(fpsMatch[1]).toFixed(2)) : 30;

      const audioMatch = stderr.match(/Stream #\d+:\d+.*Audio:\s*([^,\s]+)/i);
      const hasAudio = Boolean(audioMatch);
      const audioCodec = audioMatch ? audioMatch[1] : 'none';

      resolve({
        duration,
        width,
        height,
        fps,
        hasAudio,
        videoCodec,
        audioCodec,
        fileSize
      });
    });
  });
}

/**
 * Build chainable atempo filters for speeds outside [0.5, 2.0]
 */
function buildAtempoChain(speed) {
  let s = Math.max(0.25, Math.min(4.0, Number(speed) || 1));
  const chain = [];
  while (s > 2.0) {
    chain.push('atempo=2.0');
    s /= 2.0;
  }
  while (s < 0.5) {
    chain.push('atempo=0.5');
    s /= 0.5;
  }
  if (Math.abs(s - 1.0) > 0.01) {
    chain.push(`atempo=${s.toFixed(3)}`);
  }
  return chain;
}

/**
 * Resolve target output dimensions after rotation/aspect preset
 */
function getAspectDimensions(preset, baseWidth, baseHeight) {
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  switch (preset) {
    case '1080p': {
      const ratio = baseWidth / Math.max(1, baseHeight);
      return ratio >= 1
        ? { w: 1920, h: even(1920 / ratio), mode: 'scale' }
        : { w: even(1920 * ratio), h: 1920, mode: 'scale' };
    }
    case '720p': {
      const ratio = baseWidth / Math.max(1, baseHeight);
      return ratio >= 1
        ? { w: 1280, h: even(1280 / ratio), mode: 'scale' }
        : { w: even(1280 * ratio), h: 1280, mode: 'scale' };
    }
    case '480p': {
      const ratio = baseWidth / Math.max(1, baseHeight);
      return ratio >= 1
        ? { w: 854, h: even(854 / ratio), mode: 'scale' }
        : { w: even(854 * ratio), h: 854, mode: 'scale' };
    }
    case '1:1':
      return { w: 1080, h: 1080, mode: 'pad' };
    case '9:16':
      return { w: 720, h: 1280, mode: 'pad' };
    case '16:9':
      return { w: 1280, h: 720, mode: 'pad' };
    default:
      return { w: even(baseWidth), h: even(baseHeight), mode: 'original' };
  }
}

/**
 * Generate a transparent PNG overlay with styled text via Sharp SVG (works cross-platform & supports Unicode/Tamil)
 */
async function createTextOverlayPng(overlayText, width, height, position = 'bottom', color = '#ffffff', bgOpacity = 0.55) {
  const text = String(overlayText || '').trim();
  const safeW = Math.max(320, Math.min(3840, width || 1280));
  const safeH = Math.max(240, Math.min(2160, height || 720));
  const fontSize = Math.max(22, Math.min(72, Math.round(Math.min(safeW, safeH) * 0.055)));
  const paddingX = Math.round(fontSize * 0.85);
  const paddingY = Math.round(fontSize * 0.4);
  const approxTextW = Math.min(safeW - 80, Math.max(fontSize * 3, Math.round(text.length * fontSize * 0.6)));
  const boxW = Math.min(safeW - 40, approxTextW + paddingX * 2);
  const boxH = fontSize + paddingY * 2;

  let boxX = Math.round((safeW - boxW) / 2);
  let boxY = safeH - boxH - Math.round(safeH * 0.07);

  if (position === 'top') {
    boxY = Math.round(safeH * 0.07);
  } else if (position === 'center') {
    boxY = Math.round((safeH - boxH) / 2);
  } else if (position === 'top-left') {
    boxX = Math.round(safeW * 0.04);
    boxY = Math.round(safeH * 0.06);
  } else if (position === 'bottom-right') {
    boxX = safeW - boxW - Math.round(safeW * 0.04);
    boxY = safeH - boxH - Math.round(safeH * 0.06);
  }

  const textX = boxX + Math.round(boxW / 2);
  const textY = boxY + Math.round(boxH / 2);
  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#ffffff';
  const safeAlpha = Math.max(0, Math.min(1, Number(bgOpacity)));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}">
    ${safeAlpha > 0 ? `<rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="${Math.round(boxH * 0.25)}" fill="rgba(15,23,42,${safeAlpha.toFixed(2)})"/>` : ''}
    <text x="${textX}" y="${textY}" fill="${safeColor}" font-size="${fontSize}" font-weight="700"
      font-family="Segoe UI, Nirmala UI, Arial, sans-serif" text-anchor="middle" dominant-baseline="central">${escapeXml(text)}</text>
  </svg>`;

  const pngPath = path.join(path.resolve(process.cwd(), 'uploads'), `tmp-voverlay-${Date.now()}-${uuidv4()}.png`);
  await sharp(Buffer.from(svg)).png().toFile(pngPath);
  return pngPath;
}

/**
 * Full-featured FFmpeg video editor pipeline
 */
export async function editVideo(inputPath, outputPath, options = {}) {
  const {
    startTime = null,
    endTime = null,
    speed = 1,
    aspect = 'original',
    rotate = 0,
    flipH = false,
    flipV = false,
    filter = 'none',
    brightness = 0,   // -0.5 to 0.5
    contrast = 1,     // 0.5 to 2.0
    saturation = 1,   // 0 to 2.5
    mute = false,
    volume = 1,       // 0 to 2.0
    overlayText = '',
    overlayPosition = 'bottom',
    overlayColor = '#ffffff',
    overlayBgOpacity = 0.55,
    outputFormat = 'mp4',
    quality = 'balanced',
    gifFps = 12
  } = options;

  const meta = await probeVideo(inputPath);
  const normFormat = String(outputFormat || 'mp4').toLowerCase().replace('.', '');

  // Audio-only extraction shortcut
  if (normFormat === 'mp3') {
    await new Promise((resolve, reject) => {
      let cmd = ffmpeg(inputPath).noVideo().audioCodec('libmp3lame').audioBitrate('192k');
      const s = startTime !== null && startTime !== '' ? Number(startTime) : null;
      const e = endTime !== null && endTime !== '' ? Number(endTime) : null;
      if (s !== null && !Number.isNaN(s) && s > 0) cmd = cmd.setStartTime(s);
      if (e !== null && !Number.isNaN(e) && e > (s || 0)) cmd = cmd.setDuration(e - (s || 0));
      cmd
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', (err) => reject(new Error(`Audio extraction failed: ${err.message}`)))
        .run();
    });
    return { format: 'mp3', sourceDuration: meta.duration };
  }

  // Compute post-rotation base dimensions
  const rotDeg = ((parseInt(rotate, 10) || 0) % 360 + 360) % 360;
  const swapped = rotDeg === 90 || rotDeg === 270;
  const baseW = swapped ? meta.height : meta.width;
  const baseH = swapped ? meta.width : meta.height;
  const dim = getAspectDimensions(aspect, baseW, baseH);

  // Build video filter chain
  const vFilters = [];

  if (rotDeg === 90) vFilters.push('transpose=1');
  else if (rotDeg === 180) vFilters.push('transpose=1,transpose=1');
  else if (rotDeg === 270) vFilters.push('transpose=2');

  if (flipH) vFilters.push('hflip');
  if (flipV) vFilters.push('vflip');

  if (dim.mode === 'scale') {
    vFilters.push(`scale=${dim.w}:${dim.h}`);
  } else if (dim.mode === 'pad') {
    vFilters.push(`scale=${dim.w}:${dim.h}:force_original_aspect_ratio=decrease,pad=${dim.w}:${dim.h}:(ow-iw)/2:(oh-ih)/2:black`);
  } else {
    // Ensure even dimensions for H.264 compatibility
    vFilters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  }

  // Color presets & eq
  const b = Math.max(-0.5, Math.min(0.5, Number(brightness) || 0));
  const c = Math.max(0.5, Math.min(2.0, Number(contrast) || 1));
  const sat = Math.max(0, Math.min(2.5, Number(saturation) || 1));

  if (filter === 'grayscale') {
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=0`);
  } else if (filter === 'vintage') {
    vFilters.push('colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131');
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${(c * 1.05).toFixed(2)}:saturation=0.9`);
  } else if (filter === 'cinematic') {
    vFilters.push('colorbalance=rs=-0.05:gs=0.0:bs=0.08:rh=0.08:gh=0.02:bh=-0.05');
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${(c * 1.15).toFixed(2)}:saturation=${(sat * 0.92).toFixed(2)}`);
  } else if (filter === 'vivid') {
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${(c * 1.1).toFixed(2)}:saturation=${Math.min(2.5, sat * 1.35).toFixed(2)}`);
  } else if (filter === 'warm') {
    vFilters.push('colorbalance=rs=0.10:gs=0.03:bs=-0.08');
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${sat.toFixed(2)}`);
  } else if (filter === 'cool') {
    vFilters.push('colorbalance=rs=-0.08:gs=0.02:bs=0.12');
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${sat.toFixed(2)}`);
  } else if (Math.abs(b) > 0.01 || Math.abs(c - 1) > 0.01 || Math.abs(sat - 1) > 0.01) {
    vFilters.push(`eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${sat.toFixed(2)}`);
  }

  const speedNum = Math.max(0.25, Math.min(4.0, Number(speed) || 1));
  if (Math.abs(speedNum - 1.0) > 0.01) {
    vFilters.push(`setpts=${(1 / speedNum).toFixed(4)}*PTS`);
  }

  // Optional GIF formatting
  if (normFormat === 'gif') {
    const safeFps = Math.max(5, Math.min(24, parseInt(gifFps, 10) || 12));
    vFilters.push(`fps=${safeFps}`);
  }

  // Optional text overlay via Sharp SVG PNG
  let overlayPngPath = null;
  if (overlayText && String(overlayText).trim().length > 0) {
    overlayPngPath = await createTextOverlayPng(
      String(overlayText).trim(),
      dim.w,
      dim.h,
      overlayPosition,
      overlayColor,
      overlayBgOpacity
    );
  }

  // Audio filters
  const aFilters = [];
  const shouldKeepAudio = normFormat !== 'gif' && !mute && meta.hasAudio;
  if (shouldKeepAudio) {
    const vol = Math.max(0, Math.min(2.5, Number(volume)));
    if (!Number.isNaN(vol) && Math.abs(vol - 1) > 0.01) {
      aFilters.push(`volume=${vol.toFixed(2)}`);
    }
    aFilters.push(...buildAtempoChain(speedNum));
  }

  const crfMap = { high: 20, balanced: 24, compact: 30 };
  const crf = crfMap[quality] || 24;

  const s = startTime !== null && startTime !== '' ? Number(startTime) : null;
  const e = endTime !== null && endTime !== '' ? Number(endTime) : null;

  try {
    await new Promise((resolve, reject) => {
      let cmd = ffmpeg(inputPath);
      if (s !== null && !Number.isNaN(s) && s > 0) {
        cmd = cmd.setStartTime(s);
      }
      if (e !== null && !Number.isNaN(e) && e > (s || 0)) {
        cmd = cmd.setDuration(e - (s || 0));
      }

      if (overlayPngPath) {
        cmd = cmd.input(overlayPngPath);
        const vChain = vFilters.length > 0 ? vFilters.join(',') : 'null';
        const complex = [
          `[0:v]${vChain}[base]`,
          `[base][1:v]overlay=0:0:shortest=0[vout]`
        ];
        if (shouldKeepAudio && aFilters.length > 0) {
          complex.push(`[0:a]${aFilters.join(',')}[aout]`);
          cmd = cmd.complexFilter(complex).outputOptions(['-map [vout]', '-map [aout]']);
        } else if (shouldKeepAudio) {
          cmd = cmd.complexFilter(complex).outputOptions(['-map [vout]', '-map 0:a?']);
        } else {
          cmd = cmd.complexFilter(complex).outputOptions(['-map [vout]']);
        }
      } else {
        if (vFilters.length > 0) {
          cmd = cmd.videoFilters(vFilters);
        }
        if (shouldKeepAudio && aFilters.length > 0) {
          cmd = cmd.audioFilters(aFilters);
        }
      }

      if (normFormat === 'gif') {
        cmd = cmd.noAudio().format('gif');
      } else if (normFormat === 'webm') {
        cmd = cmd
          .videoCodec('libvpx')
          .outputOptions([`-crf ${crf + 6}`, '-b:v 1M', '-deadline realtime']);
        if (shouldKeepAudio) {
          cmd = cmd.audioCodec('libvorbis');
        } else {
          cmd = cmd.noAudio();
        }
      } else {
        // Default MP4 (H.264 + AAC)
        cmd = cmd
          .videoCodec('libx264')
          .outputOptions([`-crf ${crf}`, '-preset fast', '-pix_fmt yuv420p', '-movflags +faststart']);
        if (shouldKeepAudio) {
          cmd = cmd.audioCodec('aac').audioBitrate('128k');
        } else {
          cmd = cmd.noAudio();
        }
      }

      cmd
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', (err) => reject(new Error(`Video editing failed: ${err.message}`)))
        .run();
    });

    const outMeta = await probeVideo(outputPath);
    return {
      format: normFormat,
      width: outMeta.width,
      height: outMeta.height,
      duration: outMeta.duration,
      hasAudio: outMeta.hasAudio,
      applied: {
        startTime: s,
        endTime: e,
        speed: speedNum,
        aspect,
        rotate: rotDeg,
        flipH,
        flipV,
        filter,
        mute,
        volume,
        overlayText: overlayText ? String(overlayText).trim() : '',
        quality
      }
    };
  } finally {
    if (overlayPngPath && fs.existsSync(overlayPngPath)) {
      try {
        fs.unlinkSync(overlayPngPath);
      } catch {
        // Ignore temp cleanup error
      }
    }
  }
}

/**
 * Merge 2 or more videos sequentially into one normalized 1280x720 MP4
 */
export async function mergeVideos(inputPaths = [], outputPath) {
  if (!Array.isArray(inputPaths) || inputPaths.length < 2) {
    throw new Error('Please select at least 2 videos to merge.');
  }

  const probes = await Promise.all(inputPaths.map(p => probeVideo(p)));
  const allHaveAudio = probes.every(p => p.hasAudio);

  await new Promise((resolve, reject) => {
    let cmd = ffmpeg();
    inputPaths.forEach(p => {
      cmd = cmd.input(p);
    });

    const filterParts = [];
    const concatInputs = [];

    for (let i = 0; i < inputPaths.length; i++) {
      filterParts.push(
        `[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v${i}]`
      );
      if (allHaveAudio) {
        filterParts.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo[a${i}]`);
        concatInputs.push(`[v${i}][a${i}]`);
      } else {
        concatInputs.push(`[v${i}]`);
      }
    }

    if (allHaveAudio) {
      filterParts.push(`${concatInputs.join('')}concat=n=${inputPaths.length}:v=1:a=1[vout][aout]`);
      cmd = cmd
        .complexFilter(filterParts)
        .outputOptions(['-map [vout]', '-map [aout]', '-c:v libx264', '-c:a aac', '-crf 23', '-preset fast', '-pix_fmt yuv420p', '-movflags +faststart']);
    } else {
      filterParts.push(`${concatInputs.join('')}concat=n=${inputPaths.length}:v=1:a=0[vout]`);
      cmd = cmd
        .complexFilter(filterParts)
        .outputOptions(['-map [vout]', '-c:v libx264', '-crf 23', '-preset fast', '-pix_fmt yuv420p', '-movflags +faststart']);
    }

    cmd
      .output(outputPath)
      .on('end', () => resolve())
      .on('error', (err) => reject(new Error(`Video merge failed: ${err.message}`)))
      .run();
  });

  const outMeta = await probeVideo(outputPath);
  return {
    mergedCount: inputPaths.length,
    duration: outMeta.duration,
    width: outMeta.width,
    height: outMeta.height,
    hasAudio: outMeta.hasAudio
  };
}
