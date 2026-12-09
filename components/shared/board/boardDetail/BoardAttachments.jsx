'use client';

import React, { useState } from 'react';
import { getFile } from '@/apis/file';
import { getErrorMessage } from '@/apis/auth';
import { useMinWidthMd } from '@/lib/useMinWidthMd';
import { alertDialog } from '@/stores/useDialogStore';

function Divider() {
  return <div className="w-full h-px bg-line" />;
}

// 첨부파일 목록 (없으면 렌더하지 않는다)
//
// 첨부 정적 서빙은 폐지됐다 — fileUrl 은 Authorization 이 필요한 API 주소라서
// <a href> 나 <img src> 에 그대로 넣으면 열리지 않는다.
// 그래서 클릭 시 fetch(+토큰) → blob 으로 받아 내려준다.
// fetchFile: 파일을 받아 오는 함수 — 기본은 게시판 파일(getFile). 건의사항은 getSuggestionFile 을 넘긴다 (PM 2026-12-09)
export default function BoardAttachments({ attachments = [], fetchFile = getFile }) {
  const [downloadingId, setDownloadingId] = useState(null);
  const isMdUp = useMinWidthMd();

  const list = Array.isArray(attachments) ? attachments : [];
  if (list.length === 0) return null;

  const handleDownload = async (file) => {
    const fileId = file?.attachmentId;
    if (!fileId || downloadingId != null) return;

    try {
      setDownloadingId(fileId);

      const blob = await fetchFile(fileId);

      // blob URL 은 쓰고 나서 바로 회수한다 (안 하면 탭이 살아 있는 동안 메모리에 남는다)
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file?.originName ?? '첨부파일';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      alertDialog(getErrorMessage(error, '파일을 내려받지 못했습니다.'));
    } finally {
      setDownloadingId(null);
    }
  };

  // 모바일(#183): '첨부파일 | 값' 한 줄(등록일·작성자 메타와 동일 스타일). 데스크톱은 아래 return 그대로.
  if (!isMdUp) {
    return (
      <section className="w-full">
        <Divider />

        <div className="flex items-center gap-[12px] py-3 text-[14px] tracking-[-0.28px]">
          <span className="shrink-0 text-ink-3 leading-none">첨부파일</span>
          <span className="h-[16px] w-px shrink-0 bg-line" aria-hidden="true" />

          <div className="flex min-w-0 flex-col gap-1">
            {list.map((file) => {
              const fileName = file?.originName ?? '첨부파일';
              const fileId = file?.attachmentId;
              const isDownloading = downloadingId === fileId;

              return (
                <button
                  key={fileId ?? fileName}
                  type="button"
                  onClick={() => handleDownload(file)}
                  disabled={downloadingId != null}
                  className="flex items-center gap-1 break-all text-left leading-none text-ink-2 hover:underline disabled:opacity-60"
                >
                  {fileName}
                  {isDownloading && <span className="text-ink-3">(받는 중...)</span>}
                </button>
              );
            })}
          </div>
        </div>

        <Divider />
      </section>
    );
  }

  return (
    <section className="flex w-full flex-col gap-4 lg:gap-[20px]">
      <Divider />

      <div className="flex flex-col gap-2 text-[15px] tracking-[-0.32px] lg:flex-row lg:items-start lg:gap-6 lg:text-[16px]">
        <span className="shrink-0 text-ink-3">첨부파일</span>

        <div className="flex min-w-0 flex-col items-start gap-2 lg:gap-[8px]">
          {list.map((file) => {
            const fileName = file?.originName ?? '첨부파일';
            const fileId = file?.attachmentId;
            const isDownloading = downloadingId === fileId;

            return (
              <button
                key={fileId ?? fileName}
                type="button"
                onClick={() => handleDownload(file)}
                disabled={downloadingId != null}
                className="flex items-center gap-1 break-all text-left text-ink-2 hover:underline disabled:opacity-60"
              >
                {fileName}
                {isDownloading && <span className="text-ink-3">(받는 중...)</span>}
              </button>
            );
          })}
        </div>
      </div>

      <Divider />
    </section>
  );
}
