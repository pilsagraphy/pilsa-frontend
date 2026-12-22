'use client';

import React, { useEffect, useState } from 'react';
import { getFile } from '@/apis/file';
import { getSuggestionAttachment } from '@/apis/suggestion';
import { extractFileId, extractSuggestionFileId } from '@/lib/markdown';
import { openLightbox } from '@/stores/useLightboxStore';

// 우리 서버 파일(/api/user/files/{id})은 Authorization 헤더가 필요해서
// <img src> 에 주소를 그대로 넣으면 404 가 난다. fetch(+토큰) → blob URL 로 바꿔 표시한다.
//
// 같은 이미지가 본문에 여러 번 나오거나 글을 오갈 때 매번 다시 받지 않도록 캐시를 둔다.
// 캐시에 담은 blob URL 은 회수(revoke)하지 않는다 — 회수하면 캐시가 가리키는 주소가 죽는다.
// (탭을 닫으면 함께 정리된다)
// 게시판 파일과 건의사항 파일(PM 2026-12-09)은 번호가 따로 매겨지므로 키에 종류를 붙인다
const blobUrlCache = new Map(); // 'file:31' | 'suggestion:5' -> Promise<string>

function loadFileUrl(cacheKey, fetchBlob) {
  if (!blobUrlCache.has(cacheKey)) {
    const promise = fetchBlob()
      .then((blob) => URL.createObjectURL(blob))
      .catch((error) => {
        // 실패한 요청은 캐시에 남기지 않는다 (다시 그릴 때 재시도할 수 있도록)
        blobUrlCache.delete(cacheKey);
        throw error;
      });

    blobUrlCache.set(cacheKey, promise);
  }

  return blobUrlCache.get(cacheKey);
}

// 누른 이미지가 든 본문(BoardMarkdown 의 data-lightbox-group)의 이미지를 순서대로 모아 크게 보기를 띄운다.
// 여러 장이면 크게 보기 창의 양옆 화살표·스와이프로 넘긴다 (회보처럼 이미지로만 된 글, PM 2026-12-22).
// 아직 받는 중인 이미지는 자리표시라 빠진다. 본문 밖에서 쓰이면 누른 한 장만
function openBodyLightbox(clicked) {
  const group = clicked.closest('[data-lightbox-group]');
  const imgs = group ? [...group.querySelectorAll('img[data-lightbox-item]')] : [clicked];
  const images = imgs.map((img) => ({ src: img.getAttribute('src'), alt: img.getAttribute('alt') ?? '' }));
  openLightbox(images, Math.max(0, imgs.indexOf(clicked)));
}

// 마크다운 본문의 이미지 한 장.
// 우리 서버 파일이면 blob 으로 받아 보여주고, 외부 주소면 그대로 쓴다.
export default function AuthedImage({ src, alt = '', width, height, ...rest }) {
  const boardFileId = extractFileId(src);
  const suggestionFileId = boardFileId ? null : extractSuggestionFileId(src);
  // 우리 서버 파일이면(게시판 · 건의사항) 이 키로 받아 둔다. 아니면 null — 외부 주소는 그대로 쓴다
  const fileId = boardFileId ? `file:${boardFileId}` : suggestionFileId ? `suggestion:${suggestionFileId}` : null;

  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!fileId) return;

    let isIgnore = false;
    setFailed(false);
    setBlobUrl(null);

    loadFileUrl(fileId, () => (boardFileId ? getFile(boardFileId) : getSuggestionAttachment(suggestionFileId)))
      .then((url) => {
        if (!isIgnore) setBlobUrl(url);
      })
      .catch(() => {
        if (!isIgnore) setFailed(true);
      });

    return () => {
      isIgnore = true;
    };
  }, [fileId, boardFileId, suggestionFileId]);

  if (fileId && failed) {
    return (
      <span className="inline-block rounded-[4px] bg-surface-2 px-3 py-2 text-[14px] text-ink-3">
        이미지를 불러오지 못했습니다{alt ? ` (${alt})` : ''}
      </span>
    );
  }

  // 우리 서버 파일인데 아직 받는 중이면 자리를 잡아 둔다 (본문이 덜컥거리지 않게)
  if (fileId && !blobUrl) {
    return (
      <span
        className="inline-block animate-pulse rounded-[4px] bg-surface-2"
        style={{ width: width ? `${width}px` : '100%', height: height ? `${height}px` : '160px' }}
        aria-label={alt || '이미지 불러오는 중'}
      />
    );
  }

  return (
    // 외부/blob 주소를 그대로 쓰므로 next/image 대신 img 를 쓴다
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={fileId ? blobUrl : src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      // 누르면 크게 보기 (사이트 공용 라이트박스, PM 2026-09-21) — 같은 본문의 다른 이미지도 넘겨 볼 수 있게 함께 싣는다
      data-lightbox-item=""
      onClick={(event) => openBodyLightbox(event.currentTarget)}
      className="h-auto max-w-full cursor-zoom-in rounded-[4px]"
    />
  );
}
