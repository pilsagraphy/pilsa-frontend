'use client';

import { useId } from 'react';

import { POST_SCOPE_HINTS, POST_SCOPE_LABELS } from '@/constants/postScope';
import { cn } from '@/lib/utils';

// 글쓰기·수정 폼의 '공개 범위' 선택.
//
// 드롭다운이 아니라 한 줄 선택 버튼(세그먼트)으로 둔다 — 선택지가 2~3개뿐이라
// 펼쳐야 보이는 드롭다운보다 한눈에 보이고, 한 번의 터치로 끝난다.
// 모바일에서는 화면 폭을 선택지 수만큼 똑같이 나눠 가져 폭이 들쭉날쭉하지 않고,
// 넓은 화면에서는 칸마다 고정 폭을 줘 버튼이 화면 끝까지 늘어지지 않는다.
//
// options: 고를 수 있는 범위 값 배열 (constants/postScope 의 getSelectablePostScopes)
// remember: 이번 선택이 다음 글쓰기의 기본값이 되는 화면(글쓰기)에서만 켠다. 수정 화면은 그 글에만 적용된다.
export default function PostScopeField({
  value,
  onChange,
  options = [],
  disabled = false,
  remember = false,
}) {
  const labelId = useId();
  const hintId = useId();

  if (options.length < 2) return null; // 고를 것이 없으면 그리지 않는다

  return (
    <div className="flex w-full flex-col gap-[8px] md:gap-[12px]">
      <span
        id={labelId}
        className="text-[14px] tracking-[-0.28px] text-ink-2 md:text-[16px] md:leading-[1.6] md:tracking-[-0.32px] md:text-ink"
      >
        공개 범위
      </span>

      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        className="grid w-full overflow-hidden rounded-[4px] border border-line-strong bg-surface md:w-fit"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((scope, index) => {
          const selected = scope === value;
          return (
            <button
              key={scope}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(scope)}
              className={cn(
                // 모바일 44px: 손가락으로 누르는 최소 크기. 데스크톱은 다른 입력 칸(52px)과 높이를 맞춘다.
                'h-[44px] min-w-0 truncate px-[8px] text-[14px] tracking-[-0.28px] transition-colors md:h-[52px] md:w-[148px] md:text-[16px] md:tracking-[-0.32px]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60',
                index > 0 && 'border-l border-line-strong',
                selected
                  ? 'bg-inverse font-medium text-inverse-fg'
                  : 'bg-surface text-ink-2 hover:bg-surface-2'
              )}
            >
              {POST_SCOPE_LABELS[scope] ?? scope}
            </button>
          );
        })}
      </div>

      <p id={hintId} className="text-[13px] leading-[1.5] tracking-[-0.26px] text-ink-3">
        {POST_SCOPE_HINTS[value] ?? ''}
        {remember ? ' 선택한 범위는 다음 글쓰기에도 유지됩니다.' : ''}
      </p>
    </div>
  );
}
