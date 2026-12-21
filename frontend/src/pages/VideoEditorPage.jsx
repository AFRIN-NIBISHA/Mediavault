import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Scissors,
  Sliders,
  Volume2,
  VolumeX,
  Type,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Download,
  Upload,
  FolderOpen,
  Layers,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
  Plus,
  RefreshCw,
  Maximize2,
  Play
} from 'lucide-react';
import api from '../services/api';
import { formatBytes } from '../utils/formatters';
import { useToast } from '../context/ToastContext';

const FILTER_PRESETS = [
  { id: 'none', label: 'Original', css: '' },
  { id: 'grayscale', label: 'B&W', css: 'grayscale(100%)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(70%) contrast(105%)' },
  { id: 'cinematic', label: 'Cinematic', css: 'contrast(115%) saturate(90%) hue-rotate(-6deg)' },
  { id: 'vivid', label: 'Vivid', css: 'contrast(110%) saturate(135%)' },
  { id: 'warm', label: 'Warm', css: 'sepia(22%) saturate(115%)' },
  { id: 'cool', label: 'Cool', css: 'hue-rotate(15deg) saturate(105%)' }
];

const ASPECT_OPTIONS = [
  { id: 'original', label: 'Original' },
  { id: '1080p', label: '1080p HD' },
  { id: '720p', label: '720p HD' },
  { id: '480p', label: '480p Compact' },
  { id: '1:1', label: '1:1 Square' },
  { id: '9:16', label: '9:16 Reel / Story' },
  { id: '16:9', label: '16:9 Widescreen' }
];

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const OVERLAY_POSITIONS = [
  { id: 'top', label: 'Top Center' },
  { id: 'center', label: 'Center' },
  { id: 'bottom', label: 'Bottom Center' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'bottom-right', label: 'Bottom Right' }
];

function formatSeconds(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${rem}`;
}

export function VideoEditorPage() {
  const { addToast } = useToast();
  const [mode, setMode] = useState('edit'); // 'edit' | 'merge'
  const [activeTab, setActiveTab] = useState('trim'); // 'trim' | 'transform' | 'filters' | 'audio' | 'text' | 'export'

  // Source video state
  const [selectedVideo, setSelectedVideo] = useState(null); // { type: 'local'|'vault', file?, fileId?, name, size, previewUrl }
  const [videoDuration, setVideoDuration] = useState(0);
  const [vaultVideos, setVaultVideos] = useState([]);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [loadingVault, setLoadingVault] = useState(false);

  // Edit parameters
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [aspect, setAspect] = useState('original');
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [filter, setFilter] = useState('none');
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  const [mute, setMute] = useState(false);
  const [volume, setVolume] = useState(1);
  const [overlayText, setOverlayText] = useState('');
  const [overlayPosition, setOverlayPosition] = useState('bottom');
  const [overlayColor, setOverlayColor] = useState('#ffffff');
  const [overlayBgOpacity, setOverlayBgOpacity] = useState(0.55);
  const [outputFormat, setOutputFormat] = useState('mp4');
  const [quality, setQuality] = useState('balanced');
  const [gifFps, setGifFps] = useState(12);

  // Processing & result
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [result, setResult] = useState(null);

  // Merge state
  const [mergeItems, setMergeItems] = useState([]); // [{ id, type: 'local'|'vault', file?, fileId?, name, size }]
  const [mergeName, setMergeName] = useState(`merged-video-${new Date().toISOString().slice(0, 10)}`);

  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const mergeInputRef = useRef(null);

  const loadVaultVideos = async () => {
    setLoadingVault(true);
    try {
      const res = await api.get('/video/list');
      if (res.data?.success) {
        setVaultVideos(res.data.videos || []);
      }
    } catch (err) {
      console.error('Failed to fetch videos:', err);
    } finally {
      setLoadingVault(false);
    }
  };

  useEffect(() => {
    loadVaultVideos();
  }, []);

  // Keep HTML5 video playback speed & mute synced with controls
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
      videoRef.current.muted = mute;
      if (!mute) {
        videoRef.current.volume = Math.min(1, Math.max(0, volume));
      }
    }
  }, [speed, mute, volume, selectedVideo]);

  const handleLocalUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (selectedVideo?.type === 'local' && selectedVideo?.previewUrl) {
      URL.revokeObjectURL(selectedVideo.previewUrl);
    }
    const url = URL.createObjectURL(file);
    setSelectedVideo({
      type: 'local',
      file,
      name: file.name,
      size: file.size,
      previewUrl: url
    });
    setStartTime(0);
    setEndTime(0);
    setResult(null);
    setErrorMessage('');
    e.target.value = '';
  };

  const handlePickVaultVideo = (v) => {
    if (mode === 'merge') {
      setMergeItems((prev) => [
        ...prev,
        { id: `vault-${v.id}-${Date.now()}`, type: 'vault', fileId: v.id, name: v.original_name, size: v.file_size }
      ]);
      setShowVaultModal(false);
      return;
    }

    setSelectedVideo({
      type: 'vault',
      fileId: v.id,
      name: v.original_name,
      size: v.file_size,
      previewUrl: `/api/files/${v.id}/download`
    });
    setStartTime(0);
    setEndTime(0);
    setResult(null);
    setErrorMessage('');
    setShowVaultModal(false);
  };

  const handleLoadedMetadata = () => {
    const dur = videoRef.current?.duration || 0;
    const rounded = Number(dur.toFixed(1));
    setVideoDuration(rounded);
    setStartTime(0);
    setEndTime(rounded);
  };

  const handleResetEdits = () => {
    setStartTime(0);
    setEndTime(videoDuration);
    setSpeed(1);
    setAspect('original');
    setRotate(0);
    setFlipH(false);
    setFlipV(false);
    setFilter('none');
    setBrightness(0);
    setContrast(1);
    setSaturation(1);
    setMute(false);
    setVolume(1);
    setOverlayText('');
    setOverlayPosition('bottom');
    setOverlayColor('#ffffff');
    setOverlayBgOpacity(0.55);
    setOutputFormat('mp4');
    setQuality('balanced');
    setErrorMessage('');
  };

  const handleRenderVideo = async () => {
    if (!selectedVideo) {
      setErrorMessage('Please upload or select a video first.');
      return;
    }
    setIsProcessing(true);
    setErrorMessage('');
    setResult(null);

    try {
      const formData = new FormData();
      if (selectedVideo.type === 'local' && selectedVideo.file) {
        formData.append('file', selectedVideo.file);
      } else if (selectedVideo.fileId) {
        formData.append('fileId', selectedVideo.fileId);
      }

      const payload = {
        startTime: startTime > 0 ? startTime : null,
        endTime: endTime > 0 && (videoDuration === 0 || endTime < videoDuration - 0.1) ? endTime : null,
        speed,
        aspect,
        rotate,
        flipH,
        flipV,
        filter,
        brightness,
        contrast,
        saturation,
        mute,
        volume,
        overlayText,
        overlayPosition,
        overlayColor,
        overlayBgOpacity,
        outputFormat,
        quality,
        gifFps
      };

      formData.append('options', JSON.stringify(payload));
      const res = await api.post('/video/edit', formData);
      if (res.data?.success) {
        setResult(res.data);
        addToast(`Video exported as ${outputFormat.toUpperCase()} & saved to MediaVault!`, 'success');
        window.dispatchEvent(new CustomEvent('files-uploaded'));
        loadVaultVideos();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Video editing failed. Please try again.';
      setErrorMessage(msg);
      addToast(msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMergeFilesAdd = (e) => {
    const files = Array.from(e.target.files || []);
    const additions = files.map((f, i) => ({
      id: `local-${Date.now()}-${i}`,
      type: 'local',
      file: f,
      name: f.name,
      size: f.size
    }));
    setMergeItems((prev) => [...prev, ...additions]);
    e.target.value = '';
  };

  const handleMergeSubmit = async () => {
    if (mergeItems.length < 2) {
      setErrorMessage('Please add at least 2 videos to merge.');
      return;
    }
    setIsProcessing(true);
    setErrorMessage('');
    setResult(null);

    try {
      const formData = new FormData();
      const vaultIds = [];
      mergeItems.forEach((item) => {
        if (item.type === 'local' && item.file) {
          formData.append('files', item.file);
        } else if (item.fileId) {
          vaultIds.push(item.fileId);
        }
      });
      if (vaultIds.length > 0) {
        formData.append('fileIds', JSON.stringify(vaultIds));
      }
      formData.append('outputName', mergeName || 'merged-video');

      const res = await api.post('/video/merge', formData);
      if (res.data?.success) {
        setResult(res.data);
        addToast('Videos merged successfully & saved to MediaVault!', 'success');
        window.dispatchEvent(new CustomEvent('files-uploaded'));
        loadVaultVideos();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Video merge failed.';
      setErrorMessage(msg);
      addToast(msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  // Build live CSS preview style matching chosen filters/transform
  const activePresetCss = FILTER_PRESETS.find(f => f.id === filter)?.css || '';
  const liveFilterStyle = [
    activePresetCss,
    `brightness(${(1 + brightness).toFixed(2)})`,
    `contrast(${contrast.toFixed(2)})`,
    `saturate(${saturation.toFixed(2)})`
  ].filter(Boolean).join(' ');

  const liveTransformStyle = [
    rotate ? `rotate(${rotate}deg)` : '',
    flipH ? 'scaleX(-1)' : '',
    flipV ? 'scaleY(-1)' : ''
  ].filter(Boolean).join(' ');

  const overlayPositionClass =
    overlayPosition === 'top' ? 'top-4 left-1/2 -translate-x-1/2' :
    overlayPosition === 'center' ? 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' :
    overlayPosition === 'top-left' ? 'top-4 left-4' :
    overlayPosition === 'bottom-right' ? 'bottom-14 right-4' :
    'bottom-14 left-1/2 -translate-x-1/2';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-700 via-purple-600 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-purple-900/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 blur-3xl pointer-events-none rounded-full" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold border border-white/20">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <span>FFmpeg Local Engine • Zero Cloud Uploads</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <Film className="w-7 h-7" />
              Video Editor Studio
            </h1>
            <p className="text-sm text-purple-100/90 leading-relaxed">
              Trim, adjust speed, resize for Reels/Shorts/YouTube, rotate/flip, color grade, mute/boost audio, stamp Unicode/Tamil text overlays, merge clips, and export MP4, WebM, GIF, or MP3.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/15 p-1.5 rounded-2xl border border-white/20 self-start">
            <button
              onClick={() => { setMode('edit'); setResult(null); setErrorMessage(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'edit' ? 'bg-white text-purple-700 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              ✂️ Edit Video
            </button>
            <button
              onClick={() => { setMode('merge'); setResult(null); setErrorMessage(''); }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'merge' ? 'bg-white text-purple-700 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              🔗 Merge Videos
            </button>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {mode === 'edit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Video Preview Canvas */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-3xl border border-surface-200 shadow-sm p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-surface-900 flex items-center gap-2">
                  <Play className="w-4 h-4 text-purple-600" />
                  Live Preview
                </h2>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleLocalUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Video
                  </button>
                  <button
                    onClick={() => { loadVaultVideos(); setShowVaultModal(true); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-100 hover:bg-surface-200 text-surface-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    From Vault
                  </button>
                </div>
              </div>

              {selectedVideo ? (
                <div className="space-y-3">
                  <div className="relative bg-black rounded-2xl overflow-hidden flex items-center justify-center min-h-[300px] sm:min-h-[360px]">
                    <video
                      ref={videoRef}
                      src={selectedVideo.previewUrl}
                      controls
                      onLoadedMetadata={handleLoadedMetadata}
                      style={{
                        filter: liveFilterStyle,
                        transform: liveTransformStyle
                      }}
                      className="max-h-[420px] w-full object-contain transition-all duration-150"
                    />
                    {overlayText.trim() && (
                      <div
                        className={`pointer-events-none absolute px-3.5 py-1.5 rounded-lg font-bold text-sm sm:text-base whitespace-nowrap max-w-[90%] truncate ${overlayPositionClass}`}
                        style={{
                          color: overlayColor,
                          backgroundColor: `rgba(15, 23, 42, ${overlayBgOpacity})`
                        }}
                      >
                        {overlayText}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-surface-500 px-1">
                    <span className="font-semibold text-surface-800 truncate max-w-[60%]">{selectedVideo.name}</span>
                    <span>
                      {selectedVideo.size ? formatBytes(selectedVideo.size) : ''}
                      {videoDuration > 0 ? ` • ${formatSeconds(videoDuration)}` : ''}
                      {speed !== 1 ? ` • ${speed}×` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-surface-300 hover:border-purple-400 hover:bg-purple-50/40 rounded-2xl min-h-[320px] flex flex-col items-center justify-center text-center p-8 cursor-pointer transition-all"
                >
                  <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center mb-3">
                    <Film className="w-7 h-7" />
                  </div>
                  <p className="font-bold text-sm text-surface-900">Upload a video to start editing</p>
                  <p className="text-xs text-surface-500 mt-1">Supports MP4, MOV, WebM, AVI, MKV • or choose from MediaVault</p>
                </div>
              )}
            </div>

            {/* Rendered Output Card */}
            {result && (
              <div className="bg-white rounded-3xl border border-emerald-200 shadow-md p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Export Complete — Saved to MediaVault</span>
                  </div>
                  <span className="text-xs font-semibold text-surface-500">
                    {result.size ? formatBytes(result.size) : ''}
                  </span>
                </div>

                {result.format === 'mp3' ? (
                  <audio controls src={result.previewUrl} className="w-full h-10" />
                ) : result.format === 'gif' ? (
                  <img src={result.previewUrl} alt="Exported GIF" className="w-full max-h-72 object-contain rounded-xl bg-surface-50" />
                ) : (
                  <video controls src={result.previewUrl} className="w-full max-h-80 rounded-xl bg-black" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-surface-600">
                    <p className="font-bold text-surface-900">{result.filename}</p>
                    {result.metadata?.width && (
                      <p>
                        {result.metadata.width}×{result.metadata.height}
                        {result.metadata.duration ? ` • ${result.metadata.duration}s` : ''}
                      </p>
                    )}
                  </div>
                  <a
                    href={result.downloadUrl}
                    download={result.filename || true}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download {result.format?.toUpperCase()}
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Right: Editing Controls */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-surface-200 shadow-sm p-5 space-y-5">
              {/* Tabs */}
              <div className="flex flex-wrap gap-1.5 bg-surface-100 p-1.5 rounded-2xl">
                {[
                  { id: 'trim', label: 'Trim', icon: Scissors },
                  { id: 'transform', label: 'Ratio', icon: Maximize2 },
                  { id: 'filters', label: 'Filters', icon: Sliders },
                  { id: 'audio', label: 'Audio', icon: Volume2 },
                  { id: 'text', label: 'Text', icon: Type },
                  { id: 'export', label: 'Export', icon: Download }
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={`flex-1 min-w-[68px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        activeTab === t.id
                          ? 'bg-white text-purple-700 shadow-sm'
                          : 'text-surface-600 hover:text-surface-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activeTab === 'trim' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-1">Start (sec)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        max={videoDuration || undefined}
                        value={startTime}
                        onChange={(e) => setStartTime(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl border border-surface-200 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => videoRef.current && setStartTime(Number(videoRef.current.currentTime.toFixed(1)))}
                        className="mt-1.5 text-[11px] font-bold text-purple-600 hover:underline cursor-pointer"
                      >
                        Set from current time
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-1">End (sec)</label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        max={videoDuration || undefined}
                        value={endTime}
                        onChange={(e) => setEndTime(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-xl border border-surface-200 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => videoRef.current && setEndTime(Number(videoRef.current.currentTime.toFixed(1)))}
                        className="mt-1.5 text-[11px] font-bold text-purple-600 hover:underline cursor-pointer"
                      >
                        Set from current time
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-2">Playback Speed ({speed}×)</label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {SPEED_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          onClick={() => setSpeed(sp)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            speed === sp
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-surface-50 text-surface-700 border-surface-200 hover:border-purple-300'
                          }`}
                        >
                          {sp}×
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'transform' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-2">Resolution & Aspect Ratio</label>
                    <div className="grid grid-cols-2 gap-2">
                      {ASPECT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setAspect(opt.id)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                            aspect === opt.id
                              ? 'bg-purple-50 text-purple-700 border-purple-400'
                              : 'bg-surface-50 text-surface-700 border-surface-200 hover:border-purple-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-2">Rotate & Flip</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => setRotate((r) => (r + 90) % 360)}
                        className="flex flex-col items-center gap-1 py-3 rounded-xl border border-surface-200 bg-surface-50 hover:border-purple-300 text-xs font-bold text-surface-700 cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4 text-purple-600" />
                        Rotate ({rotate}°)
                      </button>
                      <button
                        onClick={() => setFlipH(!flipH)}
                        className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          flipH ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-surface-200 bg-surface-50 text-surface-700'
                        }`}
                      >
                        <FlipHorizontal className="w-4 h-4" />
                        Flip H
                      </button>
                      <button
                        onClick={() => setFlipV(!flipV)}
                        className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          flipV ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-surface-200 bg-surface-50 text-surface-700'
                        }`}
                      >
                        <FlipVertical className="w-4 h-4" />
                        Flip V
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'filters' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-4 gap-2">
                    {FILTER_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setFilter(p.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          filter === p.id
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-surface-50 text-surface-700 border-surface-200 hover:border-purple-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs font-bold text-surface-700 mb-1">
                        <span>Brightness</span>
                        <span>{brightness.toFixed(2)}</span>
                      </div>
                      <input type="range" min={-0.5} max={0.5} step={0.05} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-bold text-surface-700 mb-1">
                        <span>Contrast</span>
                        <span>{contrast.toFixed(2)}</span>
                      </div>
                      <input type="range" min={0.5} max={2} step={0.05} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-bold text-surface-700 mb-1">
                        <span>Saturation</span>
                        <span>{saturation.toFixed(2)}</span>
                      </div>
                      <input type="range" min={0} max={2.5} step={0.05} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'audio' && (
                <div className="space-y-4">
                  <button
                    onClick={() => setMute(!mute)}
                    className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl border font-bold text-xs transition-all cursor-pointer ${
                      mute
                        ? 'bg-red-50 text-red-700 border-red-300'
                        : 'bg-surface-50 text-surface-700 border-surface-200 hover:border-purple-300'
                    }`}
                  >
                    {mute ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-purple-600" />}
                    {mute ? 'Audio Muted (Click to Unmute)' : 'Mute Audio Track'}
                  </button>

                  {!mute && (
                    <div>
                      <div className="flex justify-between text-xs font-bold text-surface-700 mb-1">
                        <span>Volume Gain</span>
                        <span>{Math.round(volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-full accent-purple-600"
                      />
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'text' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-1">Overlay / Caption / Watermark Text</label>
                    <input
                      type="text"
                      value={overlayText}
                      onChange={(e) => setOverlayText(e.target.value)}
                      placeholder="e.g. MediaVault Demo 2026 or வணக்கம்!"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-surface-200 text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-1.5">Position</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {OVERLAY_POSITIONS.map((pos) => (
                        <button
                          key={pos.id}
                          onClick={() => setOverlayPosition(pos.id)}
                          className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                            overlayPosition === pos.id
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-surface-50 text-surface-700 border-surface-200'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-1">Text Color</label>
                      <input type="color" value={overlayColor} onChange={(e) => setOverlayColor(e.target.value)} className="w-full h-9 rounded-lg border border-surface-200 cursor-pointer" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-1">Badge Opacity ({Math.round(overlayBgOpacity * 100)}%)</label>
                      <input type="range" min={0} max={1} step={0.05} value={overlayBgOpacity} onChange={(e) => setOverlayBgOpacity(Number(e.target.value))} className="w-full accent-purple-600 mt-2" />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'export' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-surface-700 block mb-2">Output Format</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'mp4', label: 'MP4 (H.264)' },
                        { id: 'webm', label: 'WebM (VP8)' },
                        { id: 'gif', label: 'Animated GIF' },
                        { id: 'mp3', label: 'Audio Only (MP3)' }
                      ].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setOutputFormat(f.id)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                            outputFormat === f.id
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-surface-50 text-surface-700 border-surface-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {outputFormat === 'gif' ? (
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-1">GIF Frame Rate ({gifFps} fps)</label>
                      <input type="range" min={5} max={24} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value))} className="w-full accent-purple-600" />
                    </div>
                  ) : outputFormat !== 'mp3' ? (
                    <div>
                      <label className="text-xs font-bold text-surface-700 block mb-2">Quality Preset</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'high', label: 'High' },
                          { id: 'balanced', label: 'Balanced' },
                          { id: 'compact', label: 'Compact' }
                        ].map((q) => (
                          <button
                            key={q.id}
                            onClick={() => setQuality(q.id)}
                            className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                              quality === q.id
                                ? 'bg-purple-50 text-purple-700 border-purple-500'
                                : 'bg-surface-50 text-surface-700 border-surface-200'
                            }`}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-surface-100">
                <button
                  type="button"
                  onClick={handleResetEdits}
                  className="px-4 py-3 rounded-2xl bg-surface-100 hover:bg-surface-200 text-surface-700 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleRenderVideo}
                  disabled={isProcessing || !selectedVideo}
                  className="flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-lg shadow-purple-600/25 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Rendering {outputFormat.toUpperCase()}...
                    </>
                  ) : (
                    <>
                      <Film className="w-4 h-4" />
                      Export {outputFormat.toUpperCase()}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* MERGE VIDEOS MODE */
        <div className="bg-white rounded-3xl border border-surface-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-surface-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-purple-600" />
                Merge Multiple Videos
              </h2>
              <p className="text-xs text-surface-500">Combine 2 or more clips into one normalized 1280×720 MP4.</p>
            </div>
            <div className="flex items-center gap-2">
              <input ref={mergeInputRef} type="file" multiple accept="video/*" onChange={handleMergeFilesAdd} className="hidden" />
              <button
                onClick={() => mergeInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Local Clips
              </button>
              <button
                onClick={() => { loadVaultVideos(); setShowVaultModal(true); }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-100 hover:bg-surface-200 text-surface-700 text-xs font-bold cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                Add from Vault
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {mergeItems.length === 0 ? (
              <div className="border-2 border-dashed border-surface-200 rounded-2xl p-10 text-center text-xs text-surface-500">
                No videos added yet. Add at least 2 videos to concatenate them in order.
              </div>
            ) : (
              mergeItems.map((item, idx) => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-2xl bg-surface-50 border border-surface-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-purple-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-surface-900 truncate">{item.name}</p>
                      <p className="text-[10px] text-surface-500">{formatBytes(item.size)} • {item.type.toUpperCase()}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setMergeItems((prev) => prev.filter((x) => x.id !== item.id))}
                    className="p-1.5 rounded-lg text-surface-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <input
              type="text"
              value={mergeName}
              onChange={(e) => setMergeName(e.target.value)}
              placeholder="Output filename (without .mp4)"
              className="flex-1 px-4 py-2.5 rounded-xl border border-surface-200 text-xs font-semibold"
            />
            <button
              onClick={handleMergeSubmit}
              disabled={isProcessing || mergeItems.length < 2}
              className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
              Merge {mergeItems.length} Videos
            </button>
          </div>

          {result && (
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Merged Successfully!</span>
                <span>{formatBytes(result.size)}</span>
              </div>
              <video controls src={result.previewUrl} className="w-full max-h-80 rounded-xl bg-black" />
              <a
                href={result.downloadUrl}
                download={result.filename || true}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs"
              >
                <Download className="w-4 h-4" />
                Download {result.filename}
              </a>
            </div>
          )}
        </div>
      )}

      {/* Vault Video Picker Modal */}
      {showVaultModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-surface-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-surface-100 pb-3">
              <h3 className="font-bold text-surface-900 text-sm">Select Video from MediaVault</h3>
              <button onClick={() => setShowVaultModal(false)} className="text-surface-400 hover:text-surface-700 font-bold cursor-pointer">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {loadingVault ? (
                <div className="py-10 text-center text-xs text-surface-400">Loading videos...</div>
              ) : vaultVideos.length === 0 ? (
                <div className="py-10 text-center text-xs text-surface-400">No videos saved in your vault yet.</div>
              ) : (
                vaultVideos.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => handlePickVaultVideo(v)}
                    className="flex items-center justify-between p-3 rounded-xl border border-surface-200 hover:border-purple-300 hover:bg-purple-50/50 cursor-pointer"
                  >
                    <div className="min-w-0 mr-2">
                      <p className="text-xs font-bold text-surface-800 truncate">{v.original_name}</p>
                      <p className="text-[11px] text-surface-400">{formatBytes(v.file_size)} • {v.extension?.toUpperCase()}</p>
                    </div>
                    <span className="text-xs font-bold text-purple-600">Select</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VideoEditorPage;
