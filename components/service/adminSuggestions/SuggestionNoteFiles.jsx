'use client';

import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { toast } from '@/lib/toast';

import { getSuggestionFile } from '@/apis/admin/suggestions';
import { openLightbox } from '@/stores/useLightboxStore';

// 관리자 의견의 첨부 — 관리자 전용 조회 API 라 <img src> 로는 못 연다(헤더 필요). blob 으로 받아 그린다 (게시판 AuthedImage 와 같은 방식).
// 말풍선 밑에 붙는다(내 의견이면 오른쪽 정렬). 같은 파일을 다시 받지 않게 캐시한다. 캐시에 담은 blob 주소는 회수하지 않는다(탭을 닫으면 정리된다).
const blobCache = new Map(); // fileId -> Promise<string>

function loadBlobUrl(fileId) {
  if (!blobCache.has(fileId)) {
    const promise = getSuggestionFile(fileId)
      .then((blob) => URL.createObjectURL(blob))
      .catch((error) => {
        blobCache.delete(fileId);
        throw error;
      });
    blobCache.set(fileId, promise);
  }
  return blobCache.get(fileId);
}

const formatSize = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
};

function NoteImage({ file, images, index }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadBlobUrl(file.fileId)
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [file.fileId]);

  // 크게 보기 — 같은 의견의 이미지들을 한 묶음으로 넘긴다
  const open = async () => {
    try {
      const urls = await Promise.all(images.map((img) => loadBlobUrl(img.fileId)));
      openLightbox(
        urls.map((url, i) => ({ src: url, alt: images[i].fileName })),
        index,
      );
    } catch {
      toast.error('이미지를 열지 못했습니다.');
    }
  };

  if (failed) {
    return (
      <span className="flex h-[96px] w-[96px] items-center justify-center rounded-[6px] border border-line bg-surface text-[11px] text-ink-4">
        불러오지 못함
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      disabled={!src}
      aria-label={`${file.fileName} 크게 보기`}
      className="block h-[120px] w-[120px] overflow-hidden rounded-[6px] border border-line bg-surface-2"
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={file.fileName} className="h-full w-full object-cover" />
      )}
    </button>
  );
}

function NoteFileChip({ file }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const url = await loadBlobUrl(file.fileId);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.fileName ?? '첨부파일';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      toast.error('파일을 받지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="flex max-w-full items-center gap-2 rounded-[6px] border border-line bg-surface px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-60"
    >
      <FileText size={16} strokeWidth={1.8} className="shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{file.fileName}</span>
      <span className="shrink-0 text-[11px] text-ink-4">{formatSize(file.fileSize)}</span>
    </button>
  );
}

export default function SuggestionNoteFiles({ files = [], mine = false }) {
  if (!files.length) return null;
  const images = files.filter((f) => f.isImage);
  const others = files.filter((f) => !f.isImage);
  return (
    <div className={`flex flex-col gap-2 ${mine ? 'items-end' : 'items-start'}`}>
      {images.length > 0 && (
        <div className={`flex flex-wrap gap-2 ${mine ? 'justify-end' : ''}`}>
          {images.map((file, i) => (
            <NoteImage key={file.fileId} file={file} images={images} index={i} />
          ))}
        </div>
      )}
      {others.map((file) => (
        <NoteFileChip key={file.fileId} file={file} />
      ))}
    </div>
  );
}
