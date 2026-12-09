'use client';

import { Vote } from 'lucide-react';

import { normalizePoll } from '@/lib/poll';

// 글쓰기·수정 화면에 붙은 투표 미리보기 (PM 2026-12-09). 투표는 툴바의 투표 버튼으로 만든다.
// locked: 이미 누군가 투표한 글을 고치는 중 — 투표 내용은 더 고치거나 뺄 수 없다 (서버도 409 로 막는다)
export default function PollDraftCard({ poll, locked = false, disabled = false, onEdit, onRemove }) {
  if (!poll) return null;
  const p = normalizePoll(poll);
  const options = p.options;

  return (
    <div className="flex w-full flex-col gap-[10px] rounded-[4px] border border-line-strong bg-surface px-[14px] py-[12px]">
      <div className="flex items-start gap-[8px]">
        <Vote size={18} strokeWidth={2} aria-hidden className="mt-[2px] shrink-0 text-ink-2" />
        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className="text-[12px] tracking-[-0.24px] text-ink-3">
            투표 · {p.allowMultiple ? '여러 개 고르기' : '하나만 고르기'} · {p.isAnonymous ? '익명' : '공개'}
            {p.allowAddOption ? ' · 선택지 추가 허용' : ''}
          </span>
          <span className="break-words text-[15px] leading-snug tracking-[-0.3px] text-ink">{p.question}</span>
        </div>
        {!locked && (
          <div className="flex shrink-0 items-center gap-[10px]">
            <button
              type="button"
              onClick={onEdit}
              disabled={disabled}
              className="text-[14px] tracking-[-0.28px] text-ink-3 underline transition-colors hover:text-ink disabled:opacity-40"
            >
              수정
            </button>
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              className="text-[14px] tracking-[-0.28px] text-ink-3 underline transition-colors hover:text-ink disabled:opacity-40"
            >
              빼기
            </button>
          </div>
        )}
      </div>

      <ol className="flex flex-col gap-[4px] pl-[26px]">
        {options.map((label, i) => (
          <li key={i} className="break-words text-[14px] tracking-[-0.28px] text-ink-2">
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {locked && <p className="pl-[26px] text-[12px] tracking-[-0.24px] text-ink-3">투표가 시작돼 고칠 수 없어요.</p>}
    </div>
  );
}
