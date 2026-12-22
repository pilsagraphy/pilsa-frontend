'use client';

import React from 'react';
import { formatKoreanDate } from '@/lib/boardDetail';
import { useMinWidthMd } from '@/lib/useMinWidthMd';
import useAuthStore from '@/stores/useAuthStore';
import AdminUserPopover from '@/components/shared/admin/AdminUserPopover';

import StateChip from './StateChip';
import CategoryBadge from '@/components/shared/board/boardList/CategoryBadge';
import PostScopeTag from '@/components/shared/board/postScope/PostScopeTag';

function Divider({ dark = false }) {
  return <div className={['w-full h-px', dark ? 'bg-line-strong' : 'bg-line'].join(' ')} />;
}

function VLine() {
  return <div className="w-px h-[16px] bg-line" aria-hidden="true" />;
}

// 카테고리명 또는 '중요' 같은 배지
// 배지 모양·색 규칙은 CategoryBadge 한 곳에 있다 ('중요'·'공지'만 채움)
function Badge({ label }) {
  return <CategoryBadge variant="mobile">{label}</CategoryBadge>;
}

// 제목 · 배지 · 등록일 · 작성자 영역
// stateLabel: 게시글 상태(공개 · 블라인드 · 삭제). 관리자 상세만 넘긴다.
//   넘기지 않으면 그리지 않으므로 사용자 상세의 모양은 그대로다.
//   게시판 이름 옆에 붙이면 '게시판이 공개'라는 뜻으로 읽히므로 제목 옆에 둔다.
//   (dev 머지 때 시그니처에서 빠졌는데 본문은 계속 써서 게시글 상세가 통째로 죽었다 — 2026-09-20)
// viewCount: 조회수. 넘기면 등록일 오른쪽에 붙인다 (회원 상세). 관리자 상세는 안 넘겨 모양이 그대로다
// readScope: 글 공개 범위. 재학생 전용 / 동문회 전용 글이면 제목 옆에 표시한다 (전체 공개는 표시 없음)
// authorId: 작성자 user_id (익명 글은 null). 관리자가 보면 작성자 이름이 회원 요약 팝업으로 열린다 (PM 2026-10-10)
export default function BoardInfo({
  badgeLabel,
  title,
  date,
  author,
  stateLabel,
  viewCount,
  readScope,
  authorId = null,
}) {
  const isMdUp = useMinWidthMd();
  const adminLevel = useAuthStore((s) => s.adminLevel);
  const safeTitle = title ?? '';
  const safeAuthor = author ?? '';
  const safeDate = formatKoreanDate(date);
  const authorNode =
    adminLevel >= 1 && authorId != null ? (
      <AdminUserPopover userId={authorId} name={safeAuthor} className="min-w-0 break-all leading-none text-ink-2" />
    ) : (
      <span className="min-w-0 break-all text-ink-2 leading-none">{safeAuthor}</span>
    );

  // 모바일(#183): 등록일·작성자를 한 줄(좌·우)로. 데스크톱은 아래 return 그대로.
  if (!isMdUp) {
    return (
      <section className="w-full">
        <div className="h-px w-full bg-ink-3" />

        <div className="flex min-h-0 items-center py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {badgeLabel && <Badge label={badgeLabel} />}
            <h2 className="min-w-0 flex-1 text-[16px] leading-snug tracking-[-0.36px] text-ink">
              {safeTitle}
            </h2>
            <PostScopeTag readScope={readScope} />
          </div>
        </div>

        <Divider />

        <div className="flex items-center justify-between gap-2 py-3 text-[14px] tracking-[-0.28px]">
          <div className="flex min-w-0 items-center gap-[12px]">
            <span className="shrink-0 text-ink-3 leading-none">등록일</span>
            <VLine />
            <span className="text-ink-2 leading-none">{safeDate}</span>
            {viewCount != null && (
              <>
                <VLine />
                <span className="shrink-0 text-ink-3 leading-none">조회</span>
                <span className="text-ink-2 leading-none">{Number(viewCount).toLocaleString()}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-[12px]">
            <span className="shrink-0 text-ink-3 leading-none">작성자</span>
            <VLine />
            {authorNode}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full">
      <Divider dark />

      <div className="flex min-h-0 items-center py-3 lg:h-[56px] lg:py-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:gap-[12px]">
          {badgeLabel && <Badge label={badgeLabel} />}
          {/* 상태를 붙일 때만 flex-1 을 뺀다. flex-1 이면 제목이 남은 폭을 다 차지해
              상태가 오른쪽 끝으로 밀려 '제목 옆'이 아니게 된다.
              상태가 없는 사용자 상세는 지금까지와 똑같이 flex-1 을 유지한다. */}
          <h2
            className={`min-w-0 text-[16px] leading-snug tracking-[-0.36px] text-ink lg:text-[18px] lg:leading-none ${
              stateLabel ? '' : 'flex-1'
            }`}
          >
            {safeTitle}
          </h2>
          <PostScopeTag readScope={readScope} />
          {stateLabel && <StateChip label={stateLabel} />}
        </div>
      </div>

      <Divider />

      <div className="flex flex-col gap-3 py-3 text-[13px] tracking-[-0.28px] lg:h-[56px] lg:flex-row lg:items-center lg:justify-between lg:gap-0 lg:py-0 lg:text-[14px]">
        <div className="flex flex-wrap items-center gap-2 lg:gap-[12px]">
          <span className="shrink-0 text-ink-3 leading-none">등록일</span>
          <VLine />
          <span className="break-all text-ink-2 leading-none">{safeDate}</span>
          {viewCount != null && (
            <>
              <VLine />
              <span className="shrink-0 text-ink-3 leading-none">조회수</span>
              <VLine />
              <span className="text-ink-2 leading-none">{Number(viewCount).toLocaleString()}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:gap-[12px]">
          <span className="shrink-0 text-ink-3 leading-none">작성자</span>
          <VLine />
          {authorNode}
        </div>
      </div>
    </section>
  );
}
