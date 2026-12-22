'use client';

import { cn } from '@/lib/utils';

// 활동 사진 연도 바로가기 (PM 2026-12-22 "오른쪽에 연도를 세로로, 누르면 그 연도로").
// years: 사진이 있는 연도(최신이 앞). activeYear: 지금 보고 있는 연도. busy: 누른 연도의 학기를 받아 오는 중.
// 학기 구간 묶음(relative)의 첫 자식으로 둔다.
//
// PC(1024px~)에만 있다 — 사진 오른쪽 세로 레일. 묶음 높이만큼의 빈 기둥 안에서 헤더(160px) 아래에 붙어 따라 내려온다.
// 1340px 미만은 오른쪽 빈 칸이 없어 묶음이 내준 자리(pr 46px) 안에, 그 이상은 본문 밖 빈 칸에 선다.
// 폰·태블릿에는 두지 않는다(PM 2026-12-22 "모바일·태블릿에서는 없애자") — 학기 드롭다운으로 옮겨 다닌다.
export default function GalleryYearRail({ years = [], activeYear, busy = false, onJump }) {
  if (years.length < 2) return null;

  return (
    <nav
      aria-label="연도 바로가기"
      className="pointer-events-none absolute inset-y-0 -right-3 z-[15] hidden w-[50px] desktop:block min-[1340px]:left-[calc(100%+40px)] min-[1340px]:right-auto min-[1340px]:w-[42px]"
    >
      {/* 연도가 늘어 화면보다 길어지면 레일 안에서 민다 */}
      <ol className="pointer-events-auto sticky top-[184px] flex max-h-[calc(100dvh-208px)] flex-col overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {years.map((year) => {
          const active = year === activeYear;
          return (
            <li key={year}>
              <button
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => onJump(year)}
                className={cn(
                  'flex h-[32px] w-full items-center text-[12px] tabular-nums leading-none tracking-[-0.02em] outline-none transition-colors focus-visible:underline',
                  // 왼쪽 선이 레일의 줄 — 보고 있는 연도만 굵고 진하다(굵기 1px 차이는 안쪽 여백으로 맞춰 글자가 안 밀린다)
                  active
                    ? 'border-l-2 border-ink pl-[7px] font-semibold text-ink min-[1340px]:pl-[10px]'
                    : 'border-l border-line pl-[8px] text-ink-3 hover:text-ink min-[1340px]:pl-[11px]',
                  active && busy && 'animate-pulse'
                )}
              >
                {year}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
