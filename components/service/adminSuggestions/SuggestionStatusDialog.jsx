'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { SUGGESTION_STATUSES } from '@/constants/suggestion';

// '답변 완료'는 답변을 등록할 때만 된다 (PM 2026-12-09) — 여기서는 고를 수 없다
const CHOICES = SUGGESTION_STATUSES.filter((s) => s.value !== 'ANSWERED');

// 진행 상태 변경 창 (PM 2026-12-09) — 신고 사유 창(ReasonDialog)과 같은 틀.
// 고르고 '변경'을 누르면 onSubmit(값) — "정말 수정하시겠습니까?" 확인은 부모가 이 창을 닫은 뒤에 묻는다.
export default function SuggestionStatusDialog({ open, current, onClose, onSubmit }) {
  const [picked, setPicked] = useState(current);

  useEffect(() => {
    if (open) setPicked(current);
  }, [open, current]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent hideCloseButton className="max-w-[360px] gap-[16px] rounded-[4px] border-ink p-[25px]">
        <DialogTitle className="text-[16px] font-normal leading-[1.6] tracking-[-0.32px] text-ink">진행 상태 변경</DialogTitle>
        <DialogDescription className="sr-only">건의사항의 진행 상태를 고릅니다.</DialogDescription>

        <div
          role="radiogroup"
          aria-label="진행 상태"
          className="flex flex-col overflow-hidden rounded-[4px] border border-line-strong"
        >
          {CHOICES.map((s) => {
            const on = picked === s.value;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(s.value)}
                className={`flex h-[52px] items-center justify-between border-b border-line-strong px-4 text-left text-[16px] tracking-[-0.32px] last:border-b-0 ${
                  on ? 'bg-surface-2 text-ink' : 'bg-surface text-ink-3 hover:bg-surface-2'
                }`}
              >
                {s.label}
                {on && <Check size={18} strokeWidth={2} aria-hidden />}
              </button>
            );
          })}
        </div>

        <DialogFooter className="flex flex-row justify-center gap-[12px] sm:space-x-0 md:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-[48px] w-[87px] rounded-[4px] border-line-strong text-[16px] text-ink"
          >
            취소
          </Button>
          <Button
            type="button"
            onClick={() => onSubmit?.(picked)}
            disabled={!picked || picked === current}
            className="h-[48px] w-[87px] rounded-[4px] bg-inverse text-[16px] text-inverse-fg hover:bg-inverse-2"
          >
            변경
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
