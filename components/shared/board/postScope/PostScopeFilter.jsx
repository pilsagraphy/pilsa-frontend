'use client';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { POST_SCOPE_FILTER_ALL, POST_SCOPE_LABELS } from '@/constants/postScope';
import { cn } from '@/lib/utils';

// 게시글 목록의 '공개 범위' 필터.
// value: 'all' 또는 범위 값(MEMBER/STUDENT/ALUMNI). scopes: 내가 볼 수 있는 범위 배열.
//
// 화면 크기에 따라 모양이 다르다.
//  - 데스크톱(variant="select"): 옆의 정렬·카테고리와 같은 크기의 드롭다운.
//  - 모바일(variant="chips"): 한 줄 칩. 모바일 컨트롤 줄에는 이미 정렬·카테고리·검색이 있어
//    드롭다운을 하나 더 끼우면 검색창이 60px 아래로 줄어든다. 선택지도 3~4개뿐이라
//    펼치지 않고 바로 누르는 칩이 더 빠르다.
export default function PostScopeFilter({ value, onValueChange, scopes = [], variant = 'select' }) {
  if (scopes.length < 2) return null;

  if (variant === 'chips') {
    const items = [{ value: POST_SCOPE_FILTER_ALL, label: '전체' }].concat(
      scopes.map((scope) => ({ value: scope, label: POST_SCOPE_LABELS[scope] ?? scope }))
    );

    return (
      // 칩이 화면보다 길어지면(관리자는 4개) 줄바꿈 대신 옆으로 민다.
      // -mx-4 px-4: 스크롤 영역을 화면 끝까지 넓혀, 잘린 칩이 여백에서 끊겨 보이지 않게 한다.
      <div
        role="radiogroup"
        aria-label="공개 범위"
        className="-mx-4 flex gap-[8px] overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onValueChange(item.value)}
              className={cn(
                // 보이는 높이는 옆 컨트롤과 같은 34px, 누르는 영역은 위아래로 5px 씩 넓혀 44px
                'relative flex h-[34px] shrink-0 items-center rounded-full px-[14px] text-[13px] leading-none tracking-[-0.02em] transition-colors',
                "after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-['']",
                selected
                  ? 'bg-inverse font-medium text-inverse-fg'
                  : 'border border-line-strong bg-surface text-ink-2'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label="공개 범위"
        className="h-12 w-full min-w-0 shrink-0 text-[15px] leading-[1.6] tracking-[-0.02em] text-ink sm:w-[120px] lg:h-[52px] lg:w-[135px] lg:text-[16px] [&>span]:text-ink"
      >
        {/* 옆의 카테고리도 기본값이 '전체'라, 고르기 전에는 이 칸이 무엇인지 이름을 보여준다 */}
        <span className="truncate">
          {value === POST_SCOPE_FILTER_ALL ? '공개 범위' : (POST_SCOPE_LABELS[value] ?? '공개 범위')}
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={POST_SCOPE_FILTER_ALL}>전체</SelectItem>
          {scopes.map((scope) => (
            <SelectItem key={scope} value={scope}>
              {POST_SCOPE_LABELS[scope] ?? scope}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
