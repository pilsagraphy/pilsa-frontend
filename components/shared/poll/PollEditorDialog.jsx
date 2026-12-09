'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import {
  POLL_OPTION_MAX,
  POLL_OPTIONS_MAX,
  POLL_OPTIONS_MIN,
  POLL_QUESTION_MAX,
  emptyPoll,
  normalizePoll,
  toEditablePoll,
  validatePoll,
} from '@/lib/poll';

// 투표 만들기·고치기 창 (PM 2026-12-09) — 게시글 글쓰기·수정과 의견란이 같이 쓴다.
// 하나만/여러 개 고르기, 익명/공개, 선택지 추가 허용(투표하는 사람도 선택지를 보탬)은 만드는 사람이 정한다.
// '완료'를 누르면 onSubmit(다듬은 투표). 서버로 보내는 일은 부르는 쪽이 한다.
//
// 의견란은 폰에서 화면을 덮는 창(z-[70]) 안에서 이 창을 띄우므로 그보다 위(z-[85])에 둔다.
const INPUT_CLASS =
  'h-[44px] w-full rounded-[4px] border border-line-strong bg-surface px-[14px] text-[15px] tracking-[-0.3px] text-ink outline-none placeholder:text-ink-4 focus:border-ink';

export default function PollEditorDialog({ open, initial, title = '투표 만들기', submitText = '완료', onClose, onSubmit }) {
  const [poll, setPoll] = useState(emptyPoll);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lastOptionRef = useRef(null);
  const focusNewOption = useRef(false);

  useEffect(() => {
    if (!open) return;
    setPoll(toEditablePoll(initial) ?? emptyPoll());
    setError('');
    setSubmitting(false);
  }, [open, initial]);

  // '선택지 추가' 직후 새 칸에 커서를 둔다
  useEffect(() => {
    if (focusNewOption.current) {
      focusNewOption.current = false;
      lastOptionRef.current?.focus();
    }
  }, [poll.options.length]);

  const update = (patch) => {
    setPoll((prev) => ({ ...prev, ...patch }));
    setError('');
  };

  const setOption = (index, value) => update({ options: poll.options.map((o, i) => (i === index ? value : o)) });

  const removeOption = (index) => update({ options: poll.options.filter((_, i) => i !== index) });

  const addOption = () => {
    if (poll.options.length >= POLL_OPTIONS_MAX) return;
    focusNewOption.current = true;
    update({ options: [...poll.options, ''] });
  };

  const submit = async () => {
    const message = validatePoll(poll);
    if (message) {
      setError(message);
      return;
    }
    try {
      setSubmitting(true);
      await onSubmit?.(normalizePoll(poll));
    } catch (err) {
      // 부르는 쪽이 서버 오류 문장을 던지면 창 안에 보여 준다 (창은 닫지 않는다)
      setError(err?.message || '투표를 저장하지 못했어요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !submitting && onClose?.()}>
      <DialogContent
        hideCloseButton
        overlayClassName="z-[85]"
        className="z-[85] max-w-[440px] gap-[16px] rounded-[4px] border-ink p-[22px] sm:p-[25px]"
      >
        <DialogTitle className="text-[16px] font-normal leading-[1.6] tracking-[-0.32px] text-ink">{title}</DialogTitle>
        <DialogDescription className="sr-only">투표 제목과 선택지를 넣고 고르는 방식을 정합니다.</DialogDescription>

        <div className="flex flex-col gap-[8px]">
          <label htmlFor="poll-question" className="text-[14px] tracking-[-0.28px] text-ink-2">
            투표 제목
          </label>
          <input
            id="poll-question"
            type="text"
            value={poll.question}
            maxLength={POLL_QUESTION_MAX}
            onChange={(e) => update({ question: e.target.value })}
            placeholder="무엇을 물어볼까요?"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-[8px]">
          <span className="text-[14px] tracking-[-0.28px] text-ink-2">선택지</span>
          {poll.options.map((option, index) => (
            <div key={index} className="flex items-center gap-[6px]">
              <input
                ref={index === poll.options.length - 1 ? lastOptionRef : undefined}
                type="text"
                value={option}
                maxLength={POLL_OPTION_MAX}
                onChange={(e) => setOption(index, e.target.value)}
                onKeyDown={(e) => {
                  // 마지막 칸에서 엔터 → 다음 선택지 칸 (폼 제출로 새지 않게)
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (index === poll.options.length - 1) addOption();
                  }
                }}
                placeholder={`선택지 ${index + 1}`}
                aria-label={`선택지 ${index + 1}`}
                className={INPUT_CLASS}
              />
              {poll.options.length > POLL_OPTIONS_MIN && (
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  aria-label={`선택지 ${index + 1} 빼기`}
                  className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[4px] text-ink-3 hover:bg-surface-2 hover:text-ink"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              )}
            </div>
          ))}
          {poll.options.length < POLL_OPTIONS_MAX && (
            <button
              type="button"
              onClick={addOption}
              className="flex h-[40px] items-center justify-center gap-[4px] rounded-[4px] border border-dashed border-line-strong text-[14px] tracking-[-0.28px] text-ink-2 hover:bg-surface-2"
            >
              <Plus size={16} strokeWidth={2} aria-hidden />
              선택지 추가
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-x-[20px] gap-y-[8px]">
          <label className="flex cursor-pointer items-center gap-[8px]">
            <input
              type="checkbox"
              checked={poll.allowMultiple}
              onChange={(e) => update({ allowMultiple: e.target.checked })}
              className="h-[16px] w-[16px] shrink-0 cursor-pointer accent-ink"
            />
            <span className="text-[14px] tracking-[-0.28px] text-ink">여러 개 고르기</span>
          </label>
          <label className="flex cursor-pointer items-center gap-[8px]">
            <input
              type="checkbox"
              checked={poll.isAnonymous}
              onChange={(e) => update({ isAnonymous: e.target.checked })}
              className="h-[16px] w-[16px] shrink-0 cursor-pointer accent-ink"
            />
            <span className="text-[14px] tracking-[-0.28px] text-ink">익명 투표</span>
          </label>
          <label className="flex cursor-pointer items-center gap-[8px]">
            <input
              type="checkbox"
              checked={poll.allowAddOption}
              onChange={(e) => update({ allowAddOption: e.target.checked })}
              className="h-[16px] w-[16px] shrink-0 cursor-pointer accent-ink"
            />
            <span className="text-[14px] tracking-[-0.28px] text-ink">선택지 추가 허용</span>
          </label>
        </div>

        {error && (
          <p role="alert" className="text-[13px] tracking-[-0.26px] text-alert">
            {error}
          </p>
        )}

        <DialogFooter className="flex flex-row justify-center gap-[12px] sm:space-x-0 md:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
            className="h-[48px] w-[87px] rounded-[4px] border-line-strong text-[16px] text-ink"
          >
            취소
          </Button>
          <Button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="h-[48px] min-w-[87px] rounded-[4px] bg-inverse px-4 text-[16px] text-inverse-fg hover:bg-inverse-2"
          >
            {submitting ? '저장 중...' : submitText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
