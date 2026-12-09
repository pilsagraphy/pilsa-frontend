'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Vote } from 'lucide-react';

import { POLL_OPTION_MAX, optionPercent } from '@/lib/poll';
import PollVotersDialog from './PollVotersDialog';

// 투표 카드 (PM 2026-12-09) — 게시글 상세와 의견란 말풍선이 같이 쓴다.
//  - 결과(표 수·막대)는 마감 전에도 늘 보인다. 공개 투표면 '투표한 사람 보기'로 선택지마다 누가 골랐는지 본다 —
//    이름을 카드에 바로 늘어놓으면 100명만 돼도 카드가 끝없이 길어진다 (PM 2026-12-09)
//  - 고르고 '투표하기'. 마감 전까지는 다시 골라 바꾸거나, 전부 풀고 눌러 거둘 수 있다
//  - 마감은 만든 사람(canClose)만. 되돌릴 수 없어 한 번 더 묻는다 — 확인창(z-50)은 폰 의견란 전체 화면(z-[70])
//    밑에 깔리므로 카드 안에서 묻는다
//
// onVote(optionIds) · onClose() 는 서버 응답(PollResponse)을 돌려주는 함수. 카드는 그 값으로 다시 그린다.
// 실패하면 Error(message) 를 던지면 카드 아래에 보인다.
// onUpdated(next): 바뀐 투표를 부모 데이터에 돌려놓을 때 (의견란). 부모가 다시 그려도 옛 값으로 돌아가지 않게
// onAddOption(label): 선택지 보태기 (만든 사람이 '선택지 추가 허용'을 켠 투표 — canAddOption). 보태도 투표되지는 않는다
export default function PollCard({ poll: initialPoll, onVote, onClose, onAddOption, onUpdated, compact = false }) {
  const [poll, setPoll] = useState(initialPoll);
  const [picked, setPicked] = useState(() => initialPoll?.myOptionIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [askClose, setAskClose] = useState(false);
  const [votersOpen, setVotersOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  // 내가 부모에게 올려 보낸 값이 되돌아온 것이면 고르던 것을 지우지 않는다 (선택지를 보태는 동안 고른 것이 풀리지 않게)
  const sentUpRef = useRef(null);

  useEffect(() => {
    if (initialPoll && initialPoll === sentUpRef.current) return;
    setPoll(initialPoll);
    setPicked(initialPoll?.myOptionIds ?? []);
  }, [initialPoll]);

  const mine = useMemo(() => [...(poll?.myOptionIds ?? [])].sort((a, b) => a - b), [poll]);
  const changed = useMemo(() => {
    const now = [...picked].sort((a, b) => a - b);
    return now.length !== mine.length || now.some((id, i) => id !== mine[i]);
  }, [picked, mine]);

  if (!poll) return null;

  const closed = Boolean(poll.closed);
  const voted = mine.length > 0;
  const voterCount = poll.voterCount ?? 0;

  const toggle = (optionId) => {
    if (closed || busy) return;
    setError('');
    setPicked((prev) => {
      if (prev.includes(optionId)) return prev.filter((id) => id !== optionId);
      return poll.allowMultiple ? [...prev, optionId] : [optionId];
    });
  };

  const run = async (task) => {
    setBusy(true);
    setError('');
    try {
      const next = await task();
      if (next) {
        setPoll(next);
        setPicked(next.myOptionIds ?? []);
        sentUpRef.current = next;
        onUpdated?.(next);
      }
    } catch (err) {
      setError(err?.message || '처리하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const submitVote = () => run(() => onVote?.(picked));

  const submitAdd = async () => {
    const label = newLabel.trim();
    if (!label || busy) return;
    setBusy(true);
    setError('');
    try {
      const next = await onAddOption?.(label);
      if (next) {
        setPoll(next); // 고르던 것(picked)은 그대로 둔다
        sentUpRef.current = next;
        onUpdated?.(next);
      }
      setNewLabel('');
      setAdding(false);
    } catch (err) {
      setError(err?.message || '선택지를 보태지 못했어요.');
    } finally {
      setBusy(false);
    }
  };
  const cancelAdd = () => {
    setAdding(false);
    setNewLabel('');
    setError('');
  };
  const submitClose = () => {
    setAskClose(false);
    run(() => onClose?.());
  };

  const voteLabel = picked.length === 0 && voted ? '투표 취소' : voted ? '다시 투표하기' : '투표하기';

  const text = compact
    ? { q: 'text-[14px]', opt: 'text-[13px]', meta: 'text-[12px]', btn: 'h-[34px] text-[13px]' }
    : {
        q: 'text-[16px] lg:text-[17px]',
        opt: 'text-[14px] lg:text-[15px]',
        meta: 'text-[12px] lg:text-[13px]',
        btn: 'h-[40px] text-[14px]',
      };

  return (
    <section
      aria-label="투표"
      className={`flex w-full flex-col rounded-[6px] border border-line-strong bg-surface ${
        compact ? 'gap-[10px] p-[12px]' : 'gap-[14px] p-[16px] lg:p-[20px]'
      }`}
    >
      <div className="flex flex-col gap-[6px]">
        <div className={`flex flex-wrap items-center gap-x-[6px] gap-y-[2px] ${text.meta} tracking-[-0.24px] text-ink-3`}>
          <Vote size={compact ? 14 : 16} strokeWidth={2} aria-hidden className="text-ink-2" />
          <span className="text-ink-2">투표</span>
          <span aria-hidden>·</span>
          <span>{poll.allowMultiple ? '여러 개 고르기' : '하나만 고르기'}</span>
          <span aria-hidden>·</span>
          <span>{poll.isAnonymous ? '익명' : '공개'}</span>
          {closed && (
            <span className="ml-auto rounded-[2px] bg-inverse-2 px-[6px] py-[1px] text-[11px] leading-[1.5] text-inverse-fg">
              마감
            </span>
          )}
        </div>
        <h3 className={`${text.q} break-words leading-snug tracking-[-0.32px] text-ink`}>{poll.question}</h3>
      </div>

      <ul role={poll.allowMultiple ? 'group' : 'radiogroup'} aria-label={poll.question} className="flex flex-col gap-[8px]">
        {(poll.options ?? []).map((option) => {
          const on = picked.includes(option.optionId);
          const percent = optionPercent(option, voterCount);
          return (
            <li key={option.optionId} className="flex flex-col gap-[4px]">
              <button
                type="button"
                role={poll.allowMultiple ? 'checkbox' : 'radio'}
                aria-checked={on}
                disabled={closed || busy}
                onClick={() => toggle(option.optionId)}
                className={`relative flex w-full items-center gap-[8px] overflow-hidden rounded-[4px] border text-left transition-colors disabled:cursor-default ${
                  compact ? 'min-h-[38px] px-[10px] py-[6px]' : 'min-h-[46px] px-[12px] py-[8px]'
                } ${on ? 'border-ink' : 'border-line-strong'} ${closed ? '' : 'hover:bg-surface-2'}`}
              >
                {/* 결과 막대 — 참여한 사람 기준 비율 */}
                <span
                  aria-hidden
                  className={`absolute inset-y-0 left-0 ${on ? 'bg-surface-3' : 'bg-surface-2'} transition-[width] duration-300`}
                  style={{ width: `${percent}%` }}
                />
                <span
                  aria-hidden
                  className={`relative flex h-[18px] w-[18px] shrink-0 items-center justify-center border ${
                    poll.allowMultiple ? 'rounded-[3px]' : 'rounded-full'
                  } ${on ? 'border-ink bg-inverse text-inverse-fg' : 'border-line-strong bg-surface'}`}
                >
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
                <span className={`relative min-w-0 flex-1 break-words ${text.opt} tracking-[-0.28px] text-ink`}>
                  {option.label}
                </span>
                <span className={`relative shrink-0 ${text.meta} tabular-nums tracking-[-0.24px] text-ink-2`}>
                  {option.voteCount ?? 0}표 · {percent}%
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {poll.canAddOption &&
        onAddOption &&
        !closed &&
        (adding ? (
          <div className="flex items-center gap-[6px]">
            <input
              type="text"
              autoFocus
              value={newLabel}
              maxLength={POLL_OPTION_MAX}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submitAdd();
                } else if (e.key === 'Escape') {
                  cancelAdd();
                }
              }}
              placeholder="선택지"
              aria-label="보탤 선택지"
              className={`${text.btn} min-w-0 flex-1 rounded-[4px] border border-line-strong bg-surface px-[10px] tracking-[-0.28px] text-ink outline-none placeholder:text-ink-4 focus:border-ink`}
            />
            <button
              type="button"
              onClick={cancelAdd}
              className={`${text.btn} shrink-0 rounded-[4px] border border-line-strong bg-surface px-[10px] tracking-[-0.28px] text-ink-2 hover:bg-surface-2`}
            >
              취소
            </button>
            <button
              type="button"
              onClick={submitAdd}
              disabled={busy || !newLabel.trim()}
              className={`${text.btn} shrink-0 rounded-[4px] bg-inverse px-[12px] tracking-[-0.28px] text-inverse-fg hover:bg-inverse-hover disabled:opacity-40`}
            >
              추가
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError('');
              setAdding(true);
            }}
            disabled={busy}
            className={`${text.btn} flex items-center justify-center gap-[4px] rounded-[4px] border border-dashed border-line-strong tracking-[-0.28px] text-ink-2 hover:bg-surface-2 disabled:opacity-40`}
          >
            <Plus size={compact ? 14 : 16} strokeWidth={2} aria-hidden />
            선택지 추가
          </button>
        ))}

      <div className="flex flex-wrap items-center gap-[8px]">
        <span className={`${text.meta} tracking-[-0.24px] text-ink-3`}>{voterCount}명 참여</span>
        {!poll.isAnonymous && voterCount > 0 && (
          <button
            type="button"
            onClick={() => setVotersOpen(true)}
            className={`${text.meta} tracking-[-0.24px] text-ink-2 underline underline-offset-2 hover:text-ink`}
          >
            투표한 사람 보기
          </button>
        )}
        {!closed && (
          <div className="ml-auto flex items-center gap-[6px]">
            {poll.canClose && !askClose && (
              <button
                type="button"
                onClick={() => setAskClose(true)}
                disabled={busy}
                className={`${text.btn} rounded-[4px] border border-line-strong bg-surface px-[12px] tracking-[-0.28px] text-ink-2 hover:bg-surface-2 disabled:opacity-50`}
              >
                마감하기
              </button>
            )}
            <button
              type="button"
              onClick={submitVote}
              disabled={busy || !changed}
              className={`${text.btn} rounded-[4px] bg-inverse px-[14px] tracking-[-0.28px] text-inverse-fg hover:bg-inverse-hover disabled:opacity-40`}
            >
              {busy ? '처리 중...' : voteLabel}
            </button>
          </div>
        )}
      </div>

      {askClose && !closed && (
        <div
          role="alertdialog"
          aria-label="투표 마감 확인"
          className="flex flex-col gap-[8px] rounded-[4px] bg-surface-2 px-[12px] py-[10px]"
        >
          <p className={`${text.opt} leading-[1.5] tracking-[-0.28px] text-ink`}>투표를 마감할까요?</p>
          <div className="flex justify-end gap-[6px]">
            <button
              type="button"
              onClick={() => setAskClose(false)}
              className={`${text.btn} rounded-[4px] border border-line-strong bg-surface px-[12px] tracking-[-0.28px] text-ink hover:bg-surface-3`}
            >
              취소
            </button>
            <button
              type="button"
              onClick={submitClose}
              disabled={busy}
              className={`${text.btn} rounded-[4px] bg-inverse px-[14px] tracking-[-0.28px] text-inverse-fg hover:bg-inverse-hover disabled:opacity-40`}
            >
              마감
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className={`${text.meta} tracking-[-0.24px] text-alert`}>
          {error}
        </p>
      )}

      {!poll.isAnonymous && <PollVotersDialog open={votersOpen} poll={poll} onClose={() => setVotersOpen(false)} />}
    </section>
  );
}
