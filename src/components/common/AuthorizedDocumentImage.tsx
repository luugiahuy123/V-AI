import { useEffect, useState } from 'react';
import { Download, ZoomIn, X } from 'lucide-react';
import { multimodalDocumentService } from '@/services/multimodalDocumentService';

interface AuthorizedDocumentImageProps {
  imageAssetId: string;
  alt: string;
  caption?: string | null;
  sectionTitle?: string | null;
  documentTitle?: string | null;
  className?: string;
  compact?: boolean;
}

/**
 * Loads original document image via authenticated API (no JWT in URL), supports Zoom modal & authorized download.
 */
export const AuthorizedDocumentImage = ({
  imageAssetId,
  alt,
  caption,
  sectionTitle,
  documentTitle,
  className = '',
  compact = false,
}: AuthorizedDocumentImageProps) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setFailed(false);

    multimodalDocumentService
      .fetchAuthorizedImageBlob(imageAssetId)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [imageAssetId]);

  const handleDownload = () => {
    if (!objectUrl) return;
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = alt || `vai-image-${imageAssetId.slice(0, 8)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (failed) {
    return (
      <div className="rounded-lg border border-border bg-surface/60 px-3 py-2 text-xs text-content-muted">
        Không thể tải hình ảnh gốc ({alt}) hoặc bạn chưa có quyền truy cập.
      </div>
    );
  }

  if (!objectUrl) {
    return <div className="h-24 w-40 animate-pulse rounded-lg bg-surface-subtle" />;
  }

  return (
    <>
      <figure className={`overflow-hidden rounded-lg border border-border bg-background ${className}`}>
        <div className="relative group flex items-center justify-center bg-surface/40 p-2">
          <img
            src={objectUrl}
            alt={alt}
            className={`${compact ? 'max-h-28' : 'max-h-64'} w-auto cursor-zoom-in rounded object-contain`}
            onClick={() => setZoomed(true)}
          />
          <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
            <button
              type="button"
              onClick={() => setZoomed(true)}
              className="rounded bg-black/65 p-1 text-white hover:bg-black/80"
              title="Phóng to hình ảnh"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded bg-black/65 p-1 text-white hover:bg-black/80"
              title="Tải xuống ảnh gốc"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {(caption || sectionTitle || documentTitle) && (
          <figcaption className="border-t border-border/70 px-2.5 py-1.5 text-[11px] text-content-secondary">
            {caption && <p className="font-medium text-content-primary">{caption}</p>}
            <p className="truncate text-content-muted">
              {[documentTitle, sectionTitle].filter(Boolean).join(' · ')}
            </p>
          </figcaption>
        )}
      </figure>

      {zoomed && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-[90vw] overflow-auto rounded-xl bg-background p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute right-3 top-3 rounded-full bg-surface p-1.5 text-content-primary hover:bg-surface-hover"
              title="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={objectUrl} alt={alt} className="max-h-[78vh] w-auto rounded object-contain" />
            <div className="mt-2 flex items-center justify-between gap-4 text-xs text-content-secondary">
              <span>{caption || sectionTitle || alt}</span>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <Download className="h-3.5 w-3.5" /> Tải ảnh gốc
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
