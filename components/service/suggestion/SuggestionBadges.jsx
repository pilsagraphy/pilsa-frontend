import CategoryBadge from '@/components/shared/board/boardList/CategoryBadge';
import {
  suggestionCategoryLabel,
  suggestionStatusBadge,
  suggestionStatusLabel,
} from '@/constants/suggestion';

// 건의사항 목록·상세가 같이 쓰는 표시 — 상태 배지 · 분류 (PM 2026-12-09).
// 재학생/동문회 태그는 두지 않는다 — 회원은 자기 글만, 관리자는 자기 신분 쪽만 보니 의미가 없다 (쓸 때만 고른다)
// 모양은 게시판 배지(CategoryBadge · StateChip)와 같은 둥근 알약. size: 'sm' = 목록 · 'md' = 상세(게시판 상세 배지 크기)
// 상태는 태그들과 자리를 나눈다 — 목록은 따로 칸, 상세는 등록일 줄 (PM "진행 상황이랑 태그 위치를 다르게")

const PILL = {
  sm: 'rounded-full px-2 py-0.5 text-[12px] leading-[1.4]',
  md: 'h-[27px] rounded-full px-3 text-[14px] leading-none',
};

export function SuggestionStatusBadge({ status, size = 'sm', className = '' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap border tracking-[-0.02em] ${PILL[size] ?? PILL.sm} ${suggestionStatusBadge(status)} ${className}`}
    >
      {suggestionStatusLabel(status)}
    </span>
  );
}

// 분류 — 게시판 카테고리 배지 그대로
export function SuggestionCategoryTag({ category, size = 'sm' }) {
  return <CategoryBadge variant={size === 'md' ? 'mobile' : 'default'}>{suggestionCategoryLabel(category)}</CategoryBadge>;
}

// 'YYYY.MM.DD' (시간까지 원하면 withTime)
export function formatSuggestionDate(value, withTime = false) {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
  return withTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
}
