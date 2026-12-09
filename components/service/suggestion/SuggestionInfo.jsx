import { SuggestionCategoryTag } from './SuggestionBadges';

function VLine() {
  return <div className="h-[16px] w-px bg-line" aria-hidden="true" />;
}

// 글 정보 줄의 '이름 | 값' 한 칸 — 게시판 BoardInfo 의 등록일 · 작성자 칸과 같은 모양
export function SuggestionMeta({ label, children }) {
  return (
    <div className="flex min-w-0 items-center gap-2 lg:gap-[12px]">
      <span className="shrink-0 leading-none text-ink-3">{label}</span>
      <VLine />
      {children}
    </div>
  );
}

// 건의 글 정보 — 게시판 상세의 BoardInfo 와 같은 구분선 · 줄 높이 · 글자.
// 윗줄: 분류 태그 + 제목 + (오른쪽 끝) 진행 상태 배지 / 아랫줄: left · right 칸 (등록일 · 작성자 등).
// 진행 상태는 제목줄 오른쪽에 둔다 — 아랫줄에 두면 좁은 폭에서 혼자 셋째 줄로 떨어졌다 (PM 2026-12-09)
export default function SuggestionInfo({ category, title, status, left, right }) {
  return (
    <section className="w-full">
      <div className="h-px w-full bg-line-strong" />
      <div className="flex min-h-0 items-center py-3 lg:min-h-[56px] lg:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-[12px]">
          <SuggestionCategoryTag category={category} size="md" />
          <h2 className="min-w-0 flex-1 break-words text-[16px] leading-snug tracking-[-0.36px] text-ink lg:text-[18px]">
            {title}
          </h2>
        </div>
        {status && <div className="ml-auto shrink-0 pl-3">{status}</div>}
      </div>
      <div className="h-px w-full bg-line" />
      <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px] tracking-[-0.28px] lg:h-[56px] lg:py-0 lg:text-[14px]">
        {left}
        {right}
      </div>
    </section>
  );
}
