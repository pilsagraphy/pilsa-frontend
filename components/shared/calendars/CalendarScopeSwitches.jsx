'use client';

import { useState } from 'react';
import { toast } from '@/lib/toast';
import { confirmDialog } from '@/stores/useDialogStore';
import { getErrorMessage } from '@/apis/auth';
import { updateCalendarScopes } from '@/apis/calendarScope';
import useAuthStore from '@/stores/useAuthStore';

// 연동 캘린더 한 곳(구글·네이버·카카오)의 '동문회 일정 / 재학생 일정' 스위치 두 줄 (PM 2026-11-29).
// 동문회 회원·관리자만 이 두 줄을 본다 — 재학생에게는 기존처럼 스위치 하나(재학생 일정)뿐이다.
//
//  - 연동 전: 어느 쪽이든 켜면 그쪽만 골라 동의 화면으로 간다 (onStartLink)
//  - 연동 중: 다른 쪽을 켜면 바로 받기 시작(서버가 채워 넣음), 하나를 끄면 그쪽만 그만 받는다 (끈 쪽 일정을 지울지 묻는다)
//  - 마지막 하나를 끄면 연동 해제 (onUnlink — 기존 해제 흐름이 확인·일정 삭제를 묻는다)
// 전체 일정은 둘 중 하나만 켜져 있어도 들어간다.
//
// status: { linked, syncStudent, syncAlumni }   canRemoveEvents: 끈 쪽 일정을 지울 수 있는가 (네이버는 넣기만 돼서 false)
const SIDES = {
  ALUMNI: { key: 'alumni', label: '동문회 일정', sub: '동문회 전용 일정과 전체 일정' },
  STUDENT: { key: 'student', label: '재학생 일정', sub: '재학생 일정과 전체 일정' },
};

function MiniSwitch({ on, label, disabled, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${
        on ? 'bg-inverse' : 'bg-line'
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] size-5 rounded-full shadow transition-transform duration-200 ${
          on ? 'translate-x-[20px] bg-inverse-fg' : 'translate-x-0 bg-white'
        }`}
      />
    </button>
  );
}

export default function CalendarScopeSwitches({
  provider,
  calendarLabel,
  status,
  disabled = false,
  canRemoveEvents = true,
  onStartLink,
  onUnlink,
  onChanged,
}) {
  const memberType = useAuthStore((s) => s.memberType);
  const [busy, setBusy] = useState(false);
  const linked = Boolean(status?.linked);
  const on = {
    STUDENT: linked && Boolean(status?.syncStudent),
    ALUMNI: linked && Boolean(status?.syncAlumni),
  };
  // 내 쪽을 위에 — 동문회 회원은 동문회 일정부터, 재학생 관리자는 재학생 일정부터
  const order = memberType === 'ALUMNI' ? ['ALUMNI', 'STUDENT'] : ['STUDENT', 'ALUMNI'];

  const toggle = async (side) => {
    if (busy || disabled) return;
    const next = { ...on, [side]: !on[side] };
    const { label } = SIDES[side];

    if (!linked) {
      // 연동 전 — 켠 쪽만 골라 동의 화면으로
      if (next[side]) await onStartLink?.({ student: side === 'STUDENT', alumni: side === 'ALUMNI' });
      return;
    }
    if (!next.STUDENT && !next.ALUMNI) {
      await onUnlink?.();
      return;
    }

    let removeEvents = false;
    if (!next[side]) {
      const go = await confirmDialog(`${label}을 그만 받을까요?\n전체 일정은 계속 받아요.`, {
        confirmText: '그만 받기',
        cancelText: '취소',
      });
      if (!go) return;
      if (canRemoveEvents) {
        removeEvents = await confirmDialog(`이미 넣어 둔 ${label}도 ${calendarLabel}에서 지울까요?`, {
          confirmText: '일정도 지우기',
          cancelText: '일정은 두기',
        });
      }
    }

    setBusy(true);
    try {
      const result = await updateCalendarScopes(provider, {
        student: next.STUDENT,
        alumni: next.ALUMNI,
        removeEvents,
      });
      onChanged?.({ syncStudent: result?.syncStudent ?? next.STUDENT, syncAlumni: result?.syncAlumni ?? next.ALUMNI });
      if (next[side]) {
        toast.success(`${label}도 받을게요. 곧 ${calendarLabel}에 들어가요`);
      } else if (removeEvents && result?.removedEvents) {
        toast.success(`${label}을 그만 받고, 넣어 둔 ${result.removedEvents}건을 지웠어요`);
      } else {
        toast.success(`이제 ${label}은 받지 않아요`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, '받을 일정을 바꾸지 못했어요'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-[10px] pt-[10px]">
      {order.map((side) => (
        <div key={side} className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium leading-[1.5] tracking-[-0.02em] text-ink">{SIDES[side].label}</p>
            <p className="text-[11px] leading-[1.5] tracking-[-0.02em] text-ink-3">{SIDES[side].sub}</p>
          </div>
          <MiniSwitch
            on={on[side]}
            label={`${calendarLabel}에 ${SIDES[side].label} 받기`}
            disabled={busy || disabled}
            onClick={() => toggle(side)}
          />
        </div>
      ))}
    </div>
  );
}
