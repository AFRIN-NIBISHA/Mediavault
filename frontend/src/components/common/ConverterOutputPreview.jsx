import React, { useEffect, useState } from 'react';
import {
  Eye,
  Copy,
  Check,
  ExternalLink,
  FileText,
  FileSpreadsheet,
  Presentation,
  Archive,
  Film,
  Music,
  Code2,
  Loader2
} from 'lucide-react';
import api from '../../services/api';
import { formatBytes } from '../../utils/formatters';

function getExt(filename = '') {
  const parts = String(filename || '').split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

function decodeDataUrlText(dataUrl = '') {
  try {
    const [, rest] = dataUrl.split(',');
    if (!rest) return '';
    if (dataUrl.includes(';base64,')) {
      const bin = atob(rest);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    }
    return decodeURIComponent(rest);
  } catch {
    return '';
  }
}

export function ConverterOutputPreview({ result, selectedTool }) {
  const [loading, setLoading] = useState(false);
  const [richPreview, setRichPreview] = useState(null); // { kind, text?, rows?, slides?, entries? }
  const [htmlMode, setHtmlMode] = useState('visual'); // 'visual' | 'code'
  const [copied, setCopied] = useState(false);

  const ext = getExt(result?.filename);
  const slideImages = Array.isArray(result?.metadata?.slideImages) ? result.metadata.slideImages : [];
  const hasMultiSlideImages = slideImages.length > 0;
  const inlineUrl = result?.fileId
    ? `/api/files/${result.fileId}/preview`
    : (result?.previewUrl || result?.downloadUrl);

  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'svg'].includes(ext);
  const isPdf = ext === 'pdf';
  const isVideo = ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext);
  const isAudio = ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'].includes(ext);
  const isHtml = ['html', 'htm'].includes(ext);
  const isText = ['txt', 'json', 'srt', 'md', 'xml', 'log', 'csv', 'tsv'].includes(ext);
  const isRichDoc = ['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'zip'].includes(ext);

  useEffect(() => {
    let cancelled = false;
    setRichPreview(null);
    setHtmlMode('visual');
    setCopied(false);

    async function loadPreview() {
      // Inline text / HTML / CSV preview
      if (isText || isHtml) {
        setLoading(true);
        try {
          let raw = '';
          const src = result?.previewUrl || result?.downloadUrl || '';
          if (src.startsWith('data:')) {
            raw = decodeDataUrlText(src);
          } else if (inlineUrl) {
            const res = await fetch(inlineUrl);
            if (res.ok) raw = await res.text();
          }
          if (cancelled || !raw) return;

          if (ext === 'csv' || ext === 'tsv') {
            const delim = ext === 'tsv' ? '\t' : ',';
            const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 40);
            const rows = lines.map((line) => line.split(delim).map((cell) => cell.replace(/^"|"$/g, '').trim()));
            setRichPreview({ kind: 'table', rows, totalLines: raw.split(/\r?\n/).filter(Boolean).length, text: raw });
          } else if (ext === 'json') {
            try {
              const formatted = JSON.stringify(JSON.parse(raw), null, 2);
              setRichPreview({ kind: 'text', text: formatted });
            } catch {
              setRichPreview({ kind: 'text', text: raw });
            }
          } else if (isHtml) {
            setRichPreview({ kind: 'html', text: raw });
          } else {
            setRichPreview({ kind: 'text', text: raw });
          }
        } catch {
          // Graceful silent fail — download button still works
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      // Office / ZIP rich server-side preview via /api/converter/preview/:fileId
      if (isRichDoc && result?.fileId) {
        setLoading(true);
        try {
          const res = await api.get(`/converter/preview/${result.fileId}`);
          if (!cancelled && res.data?.success) {
            setRichPreview(res.data.preview);
          }
        } catch {
          // Graceful fallback card
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
    }

    loadPreview();
    return () => { cancelled = true; };
  }, [result?.filename, result?.fileId, result?.previewUrl, result?.downloadUrl, ext, inlineUrl, isText, isHtml, isRichDoc]);

  const handleCopy = () => {
    const textToCopy = richPreview?.text || '';
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!result) return null;

  return (
    <div className="space-y-2.5">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-surface-500">
          <Eye className="w-3.5 h-3.5 text-purple-600" />
          Live Output Preview ({ext ? ext.toUpperCase() : 'FILE'})
        </span>

        <div className="flex items-center gap-2">
          {isHtml && richPreview?.text && (
            <div className="inline-flex rounded-lg bg-surface-200/70 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setHtmlMode('visual')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${htmlMode === 'visual' ? 'bg-white text-purple-700 shadow-sm' : 'text-surface-600'}`}
              >
                Visual
              </button>
              <button
                type="button"
                onClick={() => setHtmlMode('code')}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${htmlMode === 'code' ? 'bg-white text-purple-700 shadow-sm' : 'text-surface-600'}`}
              >
                Source
              </button>
            </div>
          )}
          {richPreview?.text && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-100 hover:bg-purple-50 text-surface-700 hover:text-purple-700 text-[10px] font-bold border border-surface-200 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
          {inlineUrl && (isPdf || isImage || isVideo) && (
            <a
              href={inlineUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-100 hover:bg-purple-50 text-surface-700 hover:text-purple-700 text-[10px] font-bold border border-surface-200"
            >
              <ExternalLink className="w-3 h-3" />
              Open Fullscreen
            </a>
          )}
        </div>
      </div>

      {/* 0. Multi-Slide PowerPoint Image Gallery (ALL slides with individual Download buttons!) */}
      {hasMultiSlideImages && (
        <div className="rounded-2xl border border-purple-200 overflow-hidden bg-white">
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-purple-200 flex items-center justify-between text-[11px] font-bold text-purple-900">
            <span className="inline-flex items-center gap-1.5">
              <Presentation className="w-3.5 h-3.5 text-purple-600" />
              Exported Slide Images ({slideImages.length} / {slideImages.length} Slides)
            </span>
            <span className="text-[10px] font-semibold text-purple-700">
              Download individually or all as ZIP below
            </span>
          </div>
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[520px] overflow-y-auto bg-surface-50">
            {slideImages.map((slide) => (
              <div
                key={slide.index}
                className="rounded-xl overflow-hidden bg-white border border-surface-200 shadow-sm flex flex-col"
              >
                <div className="bg-surface-900 flex items-center justify-center p-1">
                  <img
                    src={slide.dataUrl}
                    alt={`Slide ${slide.index}`}
                    className="w-full h-36 object-contain rounded"
                  />
                </div>
                <div className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold text-surface-900 truncate">Slide {slide.index}</p>
                    <p className="text-[10px] text-surface-400">{formatBytes(slide.size || 0)}</p>
                  </div>
                  <a
                    href={slide.dataUrl}
                    download={slide.filename || `slide_${slide.index}.png`}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-bold transition-colors"
                  >
                    Download
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. Images / GIF / Stickers */}
      {!hasMultiSlideImages && isImage && inlineUrl && (
        <div className="flex flex-col items-center justify-center p-4 bg-surface-50 rounded-2xl border border-surface-200">
          <div className="p-4 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:12px_12px] rounded-2xl border border-surface-200 shadow-sm flex items-center justify-center min-w-[180px] min-h-[180px]">
            <img
              src={result.previewUrl || inlineUrl}
              alt="Converted Output Preview"
              className="max-h-72 max-w-full object-contain rounded-xl drop-shadow-lg"
            />
          </div>
          <span className="text-[11px] font-semibold text-surface-500 mt-2.5">
            {selectedTool?.studio === 'sticker' ? '512×512 Transparent WebP Sticker Preview' : 'Image Preview'}
          </span>
        </div>
      )}

      {/* 2. PDF Inline Document Viewer */}
      {isPdf && inlineUrl && (
        <div className="rounded-2xl border border-surface-200 overflow-hidden bg-surface-900 shadow-inner">
          <iframe
            title="PDF Output Preview"
            src={`${inlineUrl}#toolbar=1&navpanes=0`}
            className="w-full h-[460px] bg-white"
          />
        </div>
      )}

      {/* 3. Video Player */}
      {isVideo && inlineUrl && (
        <div className="rounded-2xl border border-surface-200 overflow-hidden bg-black p-2">
          <div className="flex items-center gap-2 text-xs text-surface-300 px-2 pb-2 font-semibold">
            <Film className="w-4 h-4 text-purple-400" />
            <span className="truncate">{result.filename}</span>
          </div>
          <video controls src={inlineUrl} className="w-full max-h-[380px] rounded-xl bg-black" />
        </div>
      )}

      {/* 4. Audio Player */}
      {isAudio && inlineUrl && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
            <Music className="w-4 h-4 text-purple-600" />
            <span className="truncate">{result.filename}</span>
          </div>
          <audio controls src={inlineUrl} className="w-full h-10" />
        </div>
      )}

      {/* Loading indicator for text/office previews */}
      {loading && (
        <div className="flex items-center justify-center gap-2 p-6 rounded-2xl bg-surface-50 border border-surface-200 text-xs font-semibold text-surface-500">
          <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
          Loading live preview...
        </div>
      )}

      {/* 5. HTML Preview (Sandboxed Visual or Source Code) */}
      {!loading && isHtml && richPreview?.text && (
        htmlMode === 'visual' ? (
          <div className="rounded-2xl border border-surface-200 overflow-hidden bg-white shadow-inner">
            <iframe
              title="HTML Output Preview"
              sandbox=""
              srcDoc={richPreview.text}
              className="w-full h-[380px] bg-white"
            />
          </div>
        ) : (
          <pre className="p-4 rounded-2xl bg-surface-900 text-emerald-300 text-[11px] font-mono overflow-auto max-h-72 border border-surface-700 whitespace-pre-wrap">
            {richPreview.text.slice(0, 15000)}
          </pre>
        )
      )}

      {/* 6. CSV / Spreadsheet Table Preview */}
      {!loading && richPreview?.kind === 'table' && richPreview.rows?.length > 0 && (
        <div className="rounded-2xl border border-surface-200 overflow-hidden bg-white">
          <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between text-[11px] font-bold text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {richPreview.sheetName ? `Sheet: ${richPreview.sheetName}` : 'Spreadsheet Preview'}
            </span>
            <span>Showing {richPreview.rows.length}{richPreview.totalLines ? ` / ${richPreview.totalLines}` : ''} rows</span>
          </div>
          <div className="overflow-auto max-h-72">
            <table className="w-full text-[11px] text-left border-collapse">
              <tbody>
                {richPreview.rows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx === 0 ? 'bg-surface-100 font-bold text-surface-800 sticky top-0' : 'border-t border-surface-100 hover:bg-purple-50/40'}>
                    {row.slice(0, 12).map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-1.5 border-r border-surface-100 whitespace-nowrap max-w-[200px] truncate">
                        {String(cell ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Plain Text / JSON / SRT / DOCX Text Preview */}
      {!loading && richPreview?.kind === 'text' && richPreview.text && (
        <div className="rounded-2xl border border-surface-200 overflow-hidden bg-white">
          <div className="px-3 py-2 bg-surface-100 border-b border-surface-200 flex items-center justify-between text-[11px] font-bold text-surface-700">
            <span className="inline-flex items-center gap-1.5">
              {ext === 'json' || ext === 'xml' ? <Code2 className="w-3.5 h-3.5 text-purple-600" /> : <FileText className="w-3.5 h-3.5 text-purple-600" />}
              {ext.toUpperCase()} Content Preview
            </span>
            <span className="text-surface-500 font-medium">{richPreview.text.length.toLocaleString()} chars</span>
          </div>
          <pre className="p-4 text-xs font-mono text-surface-800 bg-surface-50/60 overflow-auto max-h-72 whitespace-pre-wrap leading-relaxed">
            {richPreview.text.slice(0, 15000)}
          </pre>
        </div>
      )}

      {/* 8. PowerPoint Slides Outline Preview */}
      {!loading && richPreview?.kind === 'slides' && (
        <div className="rounded-2xl border border-surface-200 overflow-hidden bg-white">
          <div className="px-3 py-2 bg-orange-50 border-b border-orange-200 flex items-center justify-between text-[11px] font-bold text-orange-800">
            <span className="inline-flex items-center gap-1.5">
              <Presentation className="w-3.5 h-3.5" />
              Presentation Preview
            </span>
            <span>{richPreview.slides.length} Slides</span>
          </div>
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto bg-surface-50">
            {richPreview.slides.map((s) => (
              <div key={s.index} className="p-3 rounded-xl bg-white border border-surface-200 shadow-sm space-y-1">
                <p className="text-[10px] font-extrabold uppercase text-purple-600">Slide {s.index}</p>
                <p className="text-xs font-bold text-surface-900 line-clamp-2">{s.title}</p>
                {s.snippet && <p className="text-[11px] text-surface-500 line-clamp-2">{s.snippet}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. ZIP Archive Contents Preview */}
      {!loading && richPreview?.kind === 'archive' && (
        <div className="rounded-2xl border border-amber-200 overflow-hidden bg-white">
          <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-[11px] font-bold text-amber-800">
            <span className="inline-flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5" />
              Archive Contents Preview
            </span>
            <span>{richPreview.entries.length} Files</span>
          </div>
          <div className="divide-y divide-surface-100 max-h-60 overflow-y-auto">
            {richPreview.entries.map((entry, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="truncate font-medium text-surface-800">{entry.name}</span>
                {entry.size != null && <span className="text-[11px] text-surface-400 shrink-0 ml-2">{formatBytes(entry.size)}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
