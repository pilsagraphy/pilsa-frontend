'use client';

import { useEffect, useState } from 'react';

// 학기 드롭다운 — 한 페이지에 학기를 이어 붙인 화면(활동 사진·방명록)에서 쓴다 (PM 2026-10-10 밤).
// 지금 보고 있는 학기(화면 위쪽에 걸린 구간)를 값으로 보여 주고, 다른 학기를 고르면 그 구간으로 스크롤한다.
// 각 학기 구간은 id="sem-{라벨}" 과 scroll-margin 을 갖는다. 아직 안 불러온 학기는 호출하는 쪽이 먼저 채운다(방명록).
export const semesterAnchorId = (label) => `sem-${label}`;

export function scrollToSemester(label) {
  const el = document.getElementById(semesterAnchorId(label));
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 화면 위쪽 띠(헤더 아래 ~ 화면 35%)에 걸린 학기 구간을 '보고 있는 학기'로 본다
export function useActiveSemester(labels) {
  const [active, setActive] = useState(labels[0] ?? null);
  useEffect(() => {
    if (labels.length === 0) return undefined;
    const els = labels.map((l) => document.getElementById(semesterAnchorId(l))).filter(Boolean);
    if (els.length === 0) return undefined;
    // 띠의 위쪽 끝은 구간의 scroll-margin 과 같아야 한다 — 다르면 학기를 골라 내려간 직후 바로 위 학기의 끝자락이 띠에 걸려 그쪽이 잡힌다.
    // 화면마다 scroll-margin 이 다를 수 있어(활동 사진: 따라 내려오는 헤더 높이만큼) 구간에서 읽는다. 기본은 72px
    const top = parseFloat(getComputedStyle(els[0]).scrollMarginTop) || 72;
    // 아래쪽 끝은 화면 35% — 창이 낮아 그게 위쪽 끝보다 올라가면 띠가 없어지므로 최소 120px 는 둔다
    const bottom = Math.max(window.innerHeight * 0.35, top + 120);
    // 알림은 '바뀐 구간'만 오므로 그것만 보면 틀린다(관찰을 다시 걸 때 위 학기가 같이 걸려 있으면 그쪽에 머문다) — 매번 전체 구간에서 띠에 걸린 맨 위 것을 고른다
    const update = () => {
      const hit = els.find((el) => {
        const r = el.getBoundingClientRect();
        return r.top < bottom && r.bottom > top;
      });
      if (hit) setActive(hit.id.replace(/^sem-/, ''));
    };
    const io = new IntersectionObserver(update, { rootMargin: `-${top}px 0px -${Math.max(0, Math.round(window.innerHeight - bottom))}px 0px`, threshold: 0 });
    els.forEach((el) => io.observe(el));
    // 스크롤이 멈춘 자리에서 한 번 더 맞춘다 — 빠르게 지나가면 마지막 알림이 빠질 수 있다
    window.addEventListener('scrollend', update);
    return () => {
      io.disconnect();
      window.removeEventListener('scrollend', update);
    };
  }, [labels]);
  return [active, setActive];
}

// '(이번 학기)' 꼬리표는 붙이지 않는다 — 라벨만 (PM 10/10 밤)
export default function SemesterJump({ semesters = [], value, onJump, className = '' }) {
  if (semesters.length === 0) return null;
  return (
    <label className={`flex items-center gap-2 text-[13px] text-ink-3 ${className}`}>
      <span className="shrink-0">학기</span>
      <select
        value={value ?? semesters[0]}
        onChange={(e) => onJump(e.target.value)}
        className="h-[34px] rounded-[6px] border border-line bg-surface px-2 pr-7 text-[13px] text-ink outline-none focus:border-ink-3"
      >
        {semesters.map((label) => (
          <option key={label} value={label}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
