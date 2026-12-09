'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';

// 공개 투표의 '투표한 사람 보기' 창 (PM 2026-12-09).
// 이름을 카드에 바로 늘어놓으면 100명만 돼도 카드가 끝없이 길어져서, 선택지를 골라 그 선택지를 고른 사람만 본다.
// 명단은 창 안에서만 스크롤된다. 의견란은 폰에서 화면을 덮는 창(z-[70]) 안이므로 그보다 위(z-[85])에 띄운다.
export default function PollVotersDialog({ open, poll, onClose }) {
  const options = poll?.options ?? [];
  const [selectedId, setSelectedId] = useState(null);

  // 열 때마다 표가 가장 많은 선택지부터 보여 준다
  useEffect(() => {
    if (!open || options.length === 0) return;
    const top = options.reduce((a, b) => ((b.voteCount ?? 0) > (a.voteCount ?? 0) ? b : a), options[0]);
    setSelectedId(top.optionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selected = options.find((o) => o.optionId === selectedId) ?? options[0];
  const names = selected?.voters ?? [];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent
        hideCloseButton
        overlayClassName="z-[85]"
        className="z-[85] flex max-w-[440px] flex-col gap-[14px] overflow-hidden rounded-[4px] border-ink p-[22px] sm:p-[25px]"
      >
        <div className="flex flex-col gap-[2px]">
          <DialogTitle className="text-[16px] font-normal leading-[1.6] tracking-[-0.32px] text-ink">투표한 사람</DialogTitle>
          <DialogDescription className="break-words text-[13px] tracking-[-0.26px] text-ink-3">
            {poll?.question} · {poll?.voterCount ?? 0}명 참여
          </DialogDescription>
        </div>

        {/* 선택지 고르기 — 많으면 줄을 바꿔 쌓인다 */}
        <div role="tablist" aria-label="선택지" className="flex flex-wrap gap-[6px]">
          {options.map((option) => {
            const on = option.optionId === selected?.optionId;
            return (
              <button
                key={option.optionId}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setSelectedId(option.optionId)}
                className={`max-w-full truncate rounded-full border px-[12px] py-[5px] text-[13px] tracking-[-0.26px] transition-colors ${
                  on ? 'border-ink bg-inverse text-inverse-fg' : 'border-line-strong bg-surface text-ink-2 hover:bg-surface-2'
                }`}
              >
                {option.label} <span className={on ? 'opacity-80' : 'text-ink-3'}>{option.voteCount ?? 0}</span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          className="min-h-[120px] overflow-y-auto rounded-[4px] border border-line bg-surface-2 p-[10px] max-h-[min(50dvh,360px)]"
        >
          {names.length === 0 ? (
            <p className="py-8 text-center text-[13px] tracking-[-0.26px] text-ink-3">없어요.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-[6px] sm:grid-cols-3">
              {names.map((name, i) => (
                <li
                  key={`${name}-${i}`}
                  className="truncate rounded-[4px] bg-surface px-[10px] py-[6px] text-[13px] tracking-[-0.26px] text-ink"
                  title={name}
                >
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="flex flex-row justify-end sm:space-x-0">
          <Button
            type="button"
            onClick={onClose}
            className="h-[44px] w-[87px] rounded-[4px] bg-inverse text-[15px] text-inverse-fg hover:bg-inverse-2"
          >
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
