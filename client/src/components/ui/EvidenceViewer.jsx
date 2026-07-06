import { useState } from 'react';
import { FileText, Paperclip, X, ZoomIn, AlertCircle } from 'lucide-react';

/**
 * In development, the Vite dev server proxies /uploads/* → http://localhost:5000/uploads/*,
 * so we can use a simple relative path and avoid all CORS issues.
 * In production, VITE_SOCKET_URL is set to the deployed server origin (no /api suffix).
 */
const FILE_SERVER = import.meta.env.VITE_SOCKET_URL
  ? import.meta.env.VITE_SOCKET_URL.replace(/\/+$/, '')  // strip trailing slash
  : '';  // empty string → relative URL, routed through Vite proxy in dev

/** Build a safe URL to a stored upload file, encoding spaces/special chars in the name. */
const uploadUrl = (filename) =>
  `${FILE_SERVER}/uploads/${encodeURIComponent(filename)}`;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];

const isImage = (att) =>
  IMAGE_TYPES.includes(att.mimetype) ||
  /\.(jpe?g|png|webp|gif)$/i.test(att.originalName || att.filename || '');

/**
 * Lightbox overlay — full-resolution image viewer with keyboard/backdrop dismiss.
 */
function Lightbox({ src, name, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview: ${name}`}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center transition-all"
        style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.2)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
        aria-label="Close preview"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Image */}
      <img
        src={src}
        alt={name}
        className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ border: '1px solid rgba(255,255,255,0.08)' }}
      />

      {/* Caption */}
      <p
        className="absolute bottom-5 left-1/2 -translate-x-1/2 text-xs font-medium px-3 py-1.5 rounded-full"
        style={{ background: 'rgba(0,0,0,0.6)', color: '#94a3b8' }}
      >
        {name}
      </p>
    </div>
  );
}

/**
 * EvidenceViewer
 * Renders Supporting Evidence documents for a grievance with image thumbnails
 * (clickable lightbox) and PDF document tiles (opens in new tab).
 *
 * Props:
 *   attachments — array from complaint.attachments (mongoose Attachment subdocuments)
 *   isDark      — boolean theme flag for dark/light surface tokens
 */
export default function EvidenceViewer({ attachments = [], isDark = false }) {
  const [lightbox, setLightbox] = useState(null); // { src, name }

  /* ── No files state ─────────────────────────────────────────── */
  if (!attachments || attachments.length === 0) {
    return (
      <section aria-label="Supporting Evidence">
        <p
          className="text-xs font-semibold uppercase tracking-wider mb-2"
          style={{ color: 'var(--theme-text-muted)' }}
        >
          Supporting Evidence Document(s)
        </p>
        <div
          className="flex items-center gap-3 rounded-xl px-4 py-4 text-sm theme-surface"
          style={{
            border: '1.5px dashed var(--theme-border-soft)',
            background: 'var(--theme-card)',
            color: 'var(--theme-text-muted)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-text-muted)' }} />
          <span>No supporting evidence attached to this grievance.</span>
        </div>
      </section>
    );
  }

  const images = attachments.filter(isImage);
  const docs   = attachments.filter((a) => !isImage(a));

  return (
    <>
      {/* Lightbox portal */}
      {lightbox && (
        <Lightbox
          src={lightbox.src}
          name={lightbox.name}
          onClose={() => setLightbox(null)}
        />
      )}

      <section aria-label="Supporting Evidence">
        <p
          className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center"
          style={{ color: 'var(--theme-text-muted)' }}
        >
          Supporting Evidence Document(s)
          <span
            className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{
              background: 'var(--theme-card)',
              color: 'var(--color-brand-500)',
              border: '1px solid var(--theme-border)'
            }}
          >
            {attachments.length} file{attachments.length > 1 ? 's' : ''}
          </span>
        </p>

        {/* ── Image thumbnails grid ──────────────────────────────── */}
        {images.length > 0 && (
          <div
            className={`grid gap-2 mb-3 ${
              images.length === 1 ? 'grid-cols-1' :
              images.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {images.map((att, i) => {
              const src  = uploadUrl(att.filename);
              const name = att.originalName || att.filename;
              return (
                <button
                  key={i}
                  onClick={() => setLightbox({ src, name })}
                  className="group relative overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  style={{
                    aspectRatio: '4/3',
                    border: '1px solid var(--theme-border)',
                  }}
                  aria-label={`View image: ${name}`}
                  title={name}
                >
                  {/* Thumbnail */}
                  <img
                    src={src}
                    alt={name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />

                  {/* Zoom overlay on hover */}
                  <div
                    className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    style={{ background: 'rgba(0,0,0,0.45)' }}
                  >
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center"
                      style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(4px)' }}
                    >
                      <ZoomIn className="w-4 h-4 text-white" />
                    </div>
                  </div>

                  {/* Filename tag */}
                  <div
                    className="absolute bottom-0 left-0 right-0 px-2 py-1.5 text-[10px] font-medium truncate opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    style={{ background: 'rgba(0,0,0,0.6)', color: '#e2e8f0' }}
                  >
                    {name}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ── PDF / document tiles ───────────────────────────────── */}
        {docs.length > 0 && (
          <div className="space-y-2">
            {docs.map((att, i) => {
              const href = uploadUrl(att.filename);
              const name = att.originalName || att.filename;
              const isPdf = att.mimetype === 'application/pdf' ||
                            /\.pdf$/i.test(name);
              return (
                <a
                  key={i}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl p-3 transition-all group theme-surface"
                  style={{
                    background:  'var(--theme-card)',
                    border:      '1px solid var(--theme-border)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--theme-card-hover)';
                    e.currentTarget.style.borderColor = 'var(--theme-border)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'var(--theme-card)';
                    e.currentTarget.style.borderColor = 'var(--theme-border)';
                  }}
                  title={name}
                >
                  {/* File icon */}
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      background: isPdf ? 'rgba(239,68,68,0.1)' : 'rgba(58,110,232,0.1)',
                    }}
                  >
                    {isPdf
                      ? <FileText className="w-4 h-4" style={{ color: '#f87171' }} />
                      : <Paperclip className="w-4 h-4" style={{ color: 'var(--color-brand-400, #5992ff)' }} />
                    }
                  </div>

                  {/* File info */}
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-xs font-semibold truncate leading-snug"
                      style={{ color: 'var(--theme-text)' }}
                    >
                      {name}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: '#64748b' }}>
                      {isPdf ? 'PDF Document' : 'Attached File'}
                      {att.size ? ` · ${(att.size / 1024).toFixed(1)} KB` : ''}
                    </p>
                  </div>

                  {/* CTA */}
                  <span
                    className="text-xs font-semibold shrink-0 transition-colors"
                    style={{ color: 'var(--color-brand-600, #5992ff)' }}
                  >
                    View Attached {isPdf ? 'PDF' : 'File'} Document →
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
