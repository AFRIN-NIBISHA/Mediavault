import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  FolderLock,
  Download,
  Lock,
  AlertCircle,
  Copy,
  Check,
  Code2,
  Eye,
  Archive,
  Volume2
} from 'lucide-react';
import api from '../services/api';
import { formatBytes, getFileIcon } from '../utils/formatters';

export function PublicSharedViewPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [richPreview, setRichPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [htmlMode, setHtmlMode] = useState('visual');

  const fetchSharedFile = async (pwd = null) => {
    setLoading(true);
    setErrorMsg('');
    setRichPreview(null);
    if (!pwd) {
      setData(null);
      setRequiresPassword(false);
      setPassword('');
      setCopied(false);
      setHtmlMode('visual');
    }
    try {
      const res = await api.get(`/shares/public/${token}`, {
        params: pwd ? { password: pwd } : undefined
      });

      if (res.data.success) {
        if (res.data.requiresPassword) {
          setRequiresPassword(true);
          setData(res.data);
        } else {
          setRequiresPassword(false);
          setData(res.data);
          const f = res.data.file;
          const ext = (f?.extension || '').toLowerCase();
          const skipServerPreview = f?.fileCategory === 'photos' || f?.fileCategory === 'pdfs' || ext === 'pdf' ||
            ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'bmp', 'mp4', 'webm', 'mov', 'mkv', 'avi', 'mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext);
          if (!skipServerPreview) {
            setPreviewLoading(true);
            api.get(`/shares/public/${token}/preview`, { params: pwd ? { password: pwd } : undefined })
              .then((pr) => setRichPreview(pr.data?.preview || null))
              .catch(() => setRichPreview(null))
              .finally(() => setPreviewLoading(false));
          }
        }
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'This shared link is invalid, expired, or deactivated.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSharedFile();
  }, [token]);

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    fetchSharedFile(password);
  };

  const handleCopyText = () => {
    if (!richPreview?.text) return;
    navigator.clipboard.writeText(richPreview.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const file = data?.file;
  const canDownload = file?.accessType === 'download';
  const ext = (file?.extension || (file?.originalName || '').split('.').pop() || '').toLowerCase();
  const pwdQuery = password ? `&password=${encodeURIComponent(password)}` : '';
  const downloadHref = `/api/shares/public/${token}/download${password ? `?password=${encodeURIComponent(password)}` : ''}`;
  const inlineHref = `/api/shares/public/${token}/download?inline=1${pwdQuery}`;
  const pdfInlineHref = canDownload ? inlineHref : `${inlineHref}#toolbar=0&navpanes=0`;

  const isImage = file?.fileCategory === 'photos' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'bmp'].includes(ext);
  const isPdf = file?.fileCategory === 'pdfs' || ext === 'pdf';
  const isVideo = file?.fileCategory === 'videos' || ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext);
  const isAudio = file?.fileCategory === 'audio' || ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext);

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-surface-950 flex flex-col justify-between">
      {/* Header */}
      <header className="h-16 px-6 bg-white/80 dark:bg-surface-900/80 backdrop-blur-md border-b border-surface-200 dark:border-surface-800 flex items-center justify-between">
        <Link to="/" className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-violet-400 flex items-center justify-center text-white shadow-md">
            <FolderLock className="w-5 h-5" />
          </div>
          <span className="font-bold text-base tracking-tight text-surface-900 dark:text-white">
            MediaVault Shared File
          </span>
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 flex flex-col items-center justify-center">
        {loading ? (
          <div className="text-center space-y-3">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-surface-500">Retrieving encrypted asset...</p>
          </div>
        ) : errorMsg ? (
          <div className="p-8 rounded-3xl bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 shadow-premium text-center max-w-md w-full space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">Link Unavailable</h2>
            <p className="text-xs text-surface-500">{errorMsg}</p>
            <Link
              to="/"
              className="inline-block px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold shadow-sm"
            >
              Return to MediaVault
            </Link>
          </div>
        ) : requiresPassword ? (
          // Password prompt
          <div className="p-8 rounded-3xl bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 shadow-premium max-w-md w-full space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">
                Password Protected File
              </h2>
              <p className="text-xs text-surface-500 mt-1">
                "{data?.fileName}" was shared securely by {data?.sharedBy}.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-surface-500 mb-1.5">
                  Access Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800 text-sm focus:outline-none focus:border-brand-500"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl shadow-sm transition-all"
              >
                Unlock Asset
              </button>
            </form>
          </div>
        ) : file ? (
          // File preview & download presentation
          <div className="w-full rounded-3xl bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 shadow-premium overflow-hidden space-y-6">
            <div className="p-6 border-b border-surface-200 dark:border-surface-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3 truncate">
                {getFileIcon(file.fileCategory, file.extension, 'w-8 h-8 flex-shrink-0')}
                <div className="truncate">
                  <h2 className="text-base font-bold text-surface-900 dark:text-surface-100 truncate">
                    {file.originalName}
                  </h2>
                  <p className="text-xs text-surface-400">
                    {formatBytes(file.fileSize)} • Shared by {file.sharedBy}
                  </p>
                </div>
              </div>

              {canDownload ? (
                <a
                  href={downloadHref}
                  className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-md flex items-center justify-center gap-2 transition-all transform active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>Download File</span>
                </a>
              ) : (
                <span className="px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-200 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0">
                  <Eye className="w-4 h-4" />
                  <span>View Only</span>
                </span>
              )}
            </div>

            {/* Visual stage preview */}
            <div className="p-6 pt-0">
              <div
                onContextMenu={(e) => { if (!canDownload) e.preventDefault(); }}
                className={`min-h-[340px] max-h-[540px] rounded-2xl bg-surface-100 dark:bg-surface-950 border border-surface-200 dark:border-surface-800 flex items-center justify-center overflow-hidden ${!canDownload ? 'select-none' : ''}`}
              >
                {isImage && (
                  <img
                    src={inlineHref}
                    alt={file.originalName}
                    draggable={canDownload}
                    onContextMenu={(e) => { if (!canDownload) e.preventDefault(); }}
                    className={`max-h-[520px] max-w-full object-contain rounded-xl p-2 ${!canDownload ? 'select-none' : ''}`}
                  />
                )}
                {isPdf && (
                  <iframe
                    src={pdfInlineHref}
                    title={file.originalName}
                    className="w-full h-[520px] border-none bg-white"
                  />
                )}
                {isVideo && (
                  <video
                    controls
                    controlsList={canDownload ? undefined : 'nodownload'}
                    disablePictureInPicture={!canDownload}
                    src={inlineHref}
                    className="w-full max-h-[500px] bg-black rounded-xl"
                  />
                )}
                {isAudio && (
                  <div className="w-full max-w-lg p-8 text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
                      <Volume2 className="w-8 h-8" />
                    </div>
                    <p className="text-sm font-bold text-surface-900 dark:text-surface-100 truncate">{file.originalName}</p>
                    <audio controls controlsList={canDownload ? undefined : 'nodownload'} src={inlineHref} className="w-full" />
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && previewLoading && (
                  <div className="text-center space-y-2 py-12">
                    <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-surface-500">Loading document preview...</p>
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && richPreview?.kind === 'text' && (
                  <div className="w-full h-full flex flex-col self-stretch bg-white dark:bg-surface-900">
                    <div className="px-4 py-2.5 border-b border-surface-200 dark:border-surface-800 flex items-center justify-between gap-2 bg-surface-50 dark:bg-surface-900/80">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-surface-500">
                        Text Preview • {(richPreview.text || '').trim() ? (richPreview.text || '').trim().split(/\s+/).length : 0} words • {(richPreview.text || '').length} chars
                      </span>
                      {canDownload && (
                        <button
                          type="button"
                          onClick={handleCopyText}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/40 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copied!' : 'Copy Text'}
                        </button>
                      )}
                    </div>
                    <pre className="flex-1 p-5 text-xs sm:text-sm font-mono text-surface-800 dark:text-surface-100 whitespace-pre-wrap break-words overflow-y-auto max-h-[460px] leading-relaxed">
                      {richPreview.text || '(Empty file)'}
                    </pre>
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && richPreview?.kind === 'html' && (
                  <div className="w-full flex flex-col self-stretch bg-white dark:bg-surface-900">
                    <div className="px-4 py-2 border-b border-surface-200 dark:border-surface-800 flex items-center justify-between bg-surface-50 dark:bg-surface-900/80">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-surface-500">HTML Document Preview</span>
                      <div className="flex items-center gap-1 bg-surface-200/70 dark:bg-surface-800 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setHtmlMode('visual')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${htmlMode === 'visual' ? 'bg-white dark:bg-surface-700 text-purple-700 dark:text-purple-200 shadow-sm' : 'text-surface-500'}`}
                        >
                          <Eye className="w-3 h-3" /> Rendered
                        </button>
                        <button
                          type="button"
                          onClick={() => setHtmlMode('source')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${htmlMode === 'source' ? 'bg-white dark:bg-surface-700 text-purple-700 dark:text-purple-200 shadow-sm' : 'text-surface-500'}`}
                        >
                          <Code2 className="w-3 h-3" /> Source
                        </button>
                      </div>
                    </div>
                    {htmlMode === 'visual' ? (
                      <iframe sandbox="" srcDoc={richPreview.text} title={file.originalName} className="w-full h-[460px] bg-white border-none" />
                    ) : (
                      <pre className="p-4 text-xs font-mono text-surface-800 dark:text-surface-100 whitespace-pre-wrap overflow-y-auto max-h-[460px]">{richPreview.text}</pre>
                    )}
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && richPreview?.kind === 'table' && (
                  <div className="w-full self-stretch bg-white dark:bg-surface-900 overflow-auto max-h-[480px]">
                    <div className="px-4 py-2 border-b border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900/80 text-[11px] font-semibold uppercase tracking-wider text-surface-500">
                      {richPreview.sheetName} • Showing {richPreview.rows.length} of {richPreview.totalLines} rows
                    </div>
                    <table className="w-full text-left border-collapse text-xs">
                      <tbody>
                        {richPreview.rows.map((row, ri) => (
                          <tr key={ri} className={ri === 0 ? 'bg-purple-50 dark:bg-purple-950/50 font-bold text-purple-900 dark:text-purple-100' : ri % 2 === 0 ? 'bg-surface-50/70 dark:bg-surface-800/40' : ''}>
                            {(Array.isArray(row) ? row : [row]).map((cell, ci) => (
                              <td key={ci} className="px-3 py-2 border-b border-surface-200 dark:border-surface-800 text-surface-800 dark:text-surface-200 whitespace-nowrap">
                                {String(cell ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && richPreview?.kind === 'slides' && (
                  <div className="w-full self-stretch p-4 space-y-2.5 overflow-y-auto max-h-[480px]">
                    {richPreview.slides.map((s) => (
                      <div key={s.index} className="p-3.5 rounded-xl bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800">
                        <p className="text-[11px] font-bold text-purple-600 uppercase">Slide {s.index}</p>
                        <p className="text-sm font-bold text-surface-900 dark:text-surface-100 mt-0.5">{s.title}</p>
                        {s.snippet && <p className="text-xs text-surface-500 mt-1">{s.snippet}</p>}
                      </div>
                    ))}
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && richPreview?.kind === 'archive' && (
                  <div className="w-full self-stretch bg-white dark:bg-surface-900 overflow-y-auto max-h-[480px]">
                    <div className="px-4 py-2.5 border-b border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900/80 text-[11px] font-semibold uppercase tracking-wider text-surface-500 flex items-center gap-1.5">
                      <Archive className="w-3.5 h-3.5 text-purple-600" />
                      Archive Contents ({richPreview.entries.length} files)
                    </div>
                    <ul className="divide-y divide-surface-200 dark:divide-surface-800 text-xs">
                      {richPreview.entries.map((entry, idx) => (
                        <li key={idx} className="px-4 py-2.5 flex items-center justify-between gap-4 text-surface-800 dark:text-surface-200">
                          <span className="font-mono truncate">{entry.name}</span>
                          {entry.size != null && <span className="text-surface-400 shrink-0">{formatBytes(entry.size)}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {!isImage && !isPdf && !isVideo && !isAudio && !previewLoading && !richPreview && (
                  <div className="text-center p-8 space-y-3">
                    <div className="w-16 h-16 rounded-2xl bg-white dark:bg-surface-900 flex items-center justify-center mx-auto shadow-subtle">
                      {getFileIcon(file.fileCategory, file.extension, 'w-8 h-8')}
                    </div>
                    <p className="text-xs text-surface-500 font-medium">
                      {canDownload
                        ? 'Direct online preview unavailable for this format. Use Download File above to open it.'
                        : 'Direct online preview unavailable for this format. Downloading is disabled on View Only links.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-xs text-surface-400 border-t border-surface-200 dark:border-surface-800">
        MediaVault Secure Asset Sharing Architecture • Verified via Cryptographic Token
      </footer>
    </div>
  );
}

