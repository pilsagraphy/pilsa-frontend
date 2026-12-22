'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

// 활동 사진 연도 바로가기 (PM 2026-12-22 "오른쪽에 연도를 세로로, 누르면 그 연도로").
// years: 사진이 있는 연도(최신이 앞). activeYear: 지금 보고 있는 연도. busy: 누른 연도의 학기를 받아 오는 중.
// 학기 구간 묶음(relative)의 첫 자식으로 둔다.
//
//  - 태블릿 이상(768px~): 사진 오른쪽 세로 레일. 묶음 높이만큼의 빈 기둥 안에서 헤더(160px) 아래에 붙어 따라 내려온다.
//    1340px 미만은 오른쪽 빈 칸이 없어 묶음이 내준 자리(pr 46px) 안에, 그 이상은 본문 밖 빈 칸에 선다.
//  - 폰: 평소엔 아무것도 없고 사진이 폭을 다 쓴다. 스크롤하는 동안에만 오른쪽 끝에 지금 지나가는 연도가 하나 떴다가 멈추면 사라진다
//    (PM "아이폰처럼 스크롤을 내리면 그때 하나씩"). 그 연도를 누른 채 위아래로 끌면 손가락 높이에 맞춰 연도가 바뀌고 손을 떼면 그 해로 간다
//    (PM "꾹 누르고 이동하면 빠른 이동"). 끌지 않고 누르기만 하면 연도 목록이 펼쳐진다.
export default function GalleryYearRail({ years = [], activeYear, busy = false, onJump }) {
  if (years.length < 2) return null;

  return (
    <>
      <PhoneYearBubble years={years} activeYear={activeYear} busy={busy} onJump={onJump} />
      <nav
        aria-label="연도 바로가기"
        className="pointer-events-none absolute inset-y-0 -right-3 z-[15] hidden w-[50px] tablet:block min-[1340px]:left-[calc(100%+40px)] min-[1340px]:right-auto min-[1340px]:w-[42px]"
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
                    // 줄 높이는 손가락으로 누르는 태블릿에서 44px, 마우스로 누르는 1024px 이상은 32px
                    'flex h-[44px] w-full items-center text-[12px] tabular-nums leading-none tracking-[-0.02em] outline-none transition-colors focus-visible:underline desktop:h-[32px]',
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
    </>
  );
}

const HIDE_AFTER_MS = 1500; // 스크롤이 멈추고 이만큼 지나면 사라진다
const BUBBLE_PX = 36;
const ROW_PX = 44;
const DRAG_SLOP_PX = 8; // 이보다 움직여야 끌기로 본다 (GalleryTile 의 꾹 누르기와 같은 기준)

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 폰 전용 — 화면 오른쪽 끝에 고정으로 뜬다. 세로 구간을 연도 수만큼 똑같이 나눠, 보고 있는 연도의 칸에 선다(맨 위가 가장 최근 해).
// 지난 학기는 내려가면서 불러와 페이지 길이가 계속 늘기 때문에 스크롤 비율로는 자리를 잡을 수 없다. 끌 때도 같은 칸으로 연도를 고른다.
function PhoneYearBubble({ years, activeYear, busy, onJump }) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(0); // 연도 표시의 위쪽 좌표(px)
  const [scrubYear, setScrubYear] = useState(null); // 끄는 동안 손가락이 가리키는 연도
  const rootRef = useRef(null);
  const trackRef = useRef(null); // 연도 표시가 오가는 세로 구간 — 위는 12px, 아래는 하단 탭 바 위 12px
  const timerRef = useRef(null);
  const dragRef = useRef(null); // { startY, moved, year }
  const draggedRef = useRef(false); // 끌고 난 뒤 따라오는 click 은 목록을 펼치지 않게

  const hideLater = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setVisible(false), HIDE_AFTER_MS);
  };

  // 보고 있는 연도의 칸 가운데로 — 끄는 동안은 손가락을 따라가므로 건너뛴다
  useEffect(() => {
    if (dragRef.current?.moved) return;
    const track = trackRef.current?.getBoundingClientRect();
    const index = years.indexOf(activeYear);
    if (!track || index < 0) return;
    setTop(clamp(track.top + ((index + 0.5) / years.length) * track.height - BUBBLE_PX / 2, track.top, track.bottom - BUBBLE_PX));
  }, [years, activeYear, visible]);

  useEffect(() => {
    const onScroll = () => {
      setVisible(true);
      hideLater();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 목록을 펼친 채 바깥을 누르면 접는다
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        hideLater();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onPointerDown = (e) => {
    // 손가락이 연도 표시 밖으로 나가도 계속 따라오게 붙잡는다. 못 붙잡아도 끌기 자체는 되므로 넘어간다
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    dragRef.current = { startY: e.clientY, moved: false, year: null };
    clearTimeout(timerRef.current); // 누르고 있는 동안은 사라지지 않는다
  };
  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientY - drag.startY) <= DRAG_SLOP_PX) return;
    drag.moved = true;
    const track = trackRef.current?.getBoundingClientRect();
    if (!track) return;
    // 구간을 연도 수만큼 똑같이 나눈다 — 맨 위가 가장 최근 해
    const index = clamp(Math.floor(((e.clientY - track.top) / track.height) * years.length), 0, years.length - 1);
    if (years[index] !== drag.year) {
      drag.year = years[index];
      setScrubYear(drag.year);
      navigator.vibrate?.(5);
    }
    setTop(clamp(e.clientY - BUBBLE_PX / 2, track.top, track.bottom - BUBBLE_PX));
  };
  const endDrag = (jump) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setScrubYear(null);
    hideLater();
    if (!drag?.moved) return;
    draggedRef.current = true;
    if (jump && drag.year) onJump(drag.year);
  };

  if (!activeYear) return null;

  const listHeight = years.length * ROW_PX + 8;

  return (
    <>
      <div ref={trackRef} aria-hidden className="pointer-events-none fixed bottom-[calc(var(--bottom-bar,0px)+12px)] right-0 top-[calc(env(safe-area-inset-top,0px)+12px)] w-0 tablet:hidden" />
      <nav
        ref={rootRef}
        aria-label="연도 바로가기"
        // 펼친 목록은 화면 아래로 안 나가게 탭 바 위에서 멈춘다
        style={{ top: open ? `min(${top}px, calc(100dvh - var(--bottom-bar, 0px) - ${listHeight + 12}px))` : `${top}px` }}
        className={cn('fixed right-2 z-[15] duration-200 tablet:hidden', scrubYear ? 'transition-opacity' : 'transition-[top,opacity]', visible || open ? 'opacity-100' : 'pointer-events-none opacity-0')}
      >
        {open ? (
          <ol className="flex max-h-[calc(100dvh-var(--bottom-bar,0px)-24px)] flex-col overflow-y-auto rounded-[12px] border border-line bg-elevated py-1 shadow-[0_8px_30px_rgba(0,0,0,0.18)]">
            {years.map((year) => {
              const active = year === activeYear;
              return (
                <li key={year}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => {
                      setOpen(false);
                      hideLater();
                      onJump(year);
                    }}
                    className={cn('flex h-[44px] w-full items-center px-5 text-[14px] tabular-nums leading-none tracking-[-0.02em]', active ? 'font-semibold text-ink' : 'text-ink-3')}
                  >
                    {year}
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <button
            type="button"
            aria-expanded={false}
            tabIndex={visible ? 0 : -1}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => endDrag(true)}
            onPointerCancel={() => endDrag(false)}
            onClick={() => {
              if (draggedRef.current) {
                draggedRef.current = false;
                return;
              }
              setOpen(true);
            }}
            className={cn(
              // 보이는 높이 36px, 누르는 영역은 사방으로 4px 씩 넓혀 44px. touch-none: 끄는 동안 페이지가 같이 밀리지 않게
              'relative flex h-[36px] touch-none select-none items-center rounded-full bg-inverse px-[14px] text-[13px] font-medium tabular-nums leading-none tracking-[-0.02em] text-inverse-fg shadow-[0_4px_16px_rgba(0,0,0,0.22)]',
              "after:absolute after:-inset-1 after:content-['']",
              scrubYear && 'scale-110',
              busy && 'animate-pulse'
            )}
          >
            {scrubYear ?? activeYear}
          </button>
        )}
      </nav>
    </>
  );
}
