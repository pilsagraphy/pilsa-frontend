'use client';

import { useEffect, useState } from 'react';
import { toast } from '@/lib/toast';
import { isApple } from '@/lib/platform';
import { canSeeAlumni } from '@/lib/audience';
import { getErrorMessage } from '@/apis/auth';
import { createIcsFeed, deleteIcsFeed, getIcsFeed, icsWebcalUrl } from '@/apis/calendarScope';
import useAuthStore from '@/stores/useAuthStore';
import { confirmDialog } from '@/stores/useDialogStore';
import CalendarScopeSwitches from '@/components/shared/calendars/CalendarScopeSwitches';

// 아이폰·맥 캘린더 '내 전용 구독 주소' (PM 2026-11-30) — 애플 기기에서만 보인다.
// 공개 구독 주소에는 동문회 전용 일정이 못 들어가서, 로그인한 회원은 회원마다 다른 주소로 구독한다.
// 신분을 서버가 매번 다시 읽어 졸업해도 다시 구독할 필요가 없다.
// 서버가 캘린더에 직접 넣는 게 아니라 캘린더 앱이 몇 시간마다 가져가는 방식이라, 끈 쪽 일정은 다음 갱신 때 저절로 빠진다.
function Switch({ on, label, disabled, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${on ? 'bg-inverse' : 'bg-line'}`}
    >
      <span
        className={`absolute left-[3px] top-[3px] size-5 rounded-full shadow transition-transform duration-200 ${
          on ? 'translate-x-[20px] bg-inverse-fg' : 'translate-x-0 bg-white'
        }`}
      />
    </button>
  );
}

export default function IcsFeedSection() {
  const memberType = useAuthStore((s) => s.memberType);
  const adminLevel = useAuthStore((s) => s.adminLevel);
  const canChoose = canSeeAlumni(memberType, adminLevel);
  const [apple, setApple] = useState(false);
  const [feed, setFeed] = useState(null); // { linked, feedPath, syncStudent, syncAlumni, lastFetchedAt }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setApple(isApple());
  }, []);

  useEffect(() => {
    if (!apple) return undefined;
    let alive = true;
    getIcsFeed()
      .then((data) => alive && setFeed(data))
      .catch(() => alive && setFeed({ linked: false }));
    return () => {
      alive = false;
    };
  }, [apple]);

  if (!apple) return null;

  const openSubscribe = (data) => {
    if (data?.feedPath) window.location.href = icsWebcalUrl(data.feedPath);
  };

  // 켜기 — 주소를 만들고(있으면 그대로) 캘린더 앱의 구독 창을 연다
  const start = async (scopes) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await createIcsFeed(scopes);
      setFeed(data);
      openSubscribe(data);
    } catch (error) {
      toast.error(getErrorMessage(error, '구독 주소를 만들지 못했어요'));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (busy) return;
    const go = await confirmDialog(
      '아이폰 캘린더 전용 구독을 끌까요?\n구독 주소가 없어져 다음 갱신 때 일정이 사라져요. 캘린더 앱의 구독도 지워 주세요.',
      { confirmText: '끄기', cancelText: '취소' }
    );
    if (!go) return;
    setBusy(true);
    try {
      await deleteIcsFeed();
      setFeed({ linked: false });
      toast.success('전용 구독 주소를 없앴어요');
    } catch (error) {
      toast.error(getErrorMessage(error, '구독을 끄지 못했어요'));
    } finally {
      setBusy(false);
    }
  };

  const linked = Boolean(feed?.linked);

  return (
    <div className="rounded-[8px] border border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium leading-[1.5] tracking-[-0.02em] text-ink">아이폰·맥 캘린더 구독</p>
          <p className="mt-0.5 text-[12px] leading-[1.5] tracking-[-0.02em] text-ink-3 [word-break:keep-all]">
            {linked
              ? '내 전용 주소로 구독 중이에요. 캘린더 앱이 몇 시간마다 새 일정을 가져가요'
              : '내 전용 주소로 구독해요. 졸업해도 다시 구독할 필요가 없어요'}
          </p>
          {linked && (
            <button
              type="button"
              onClick={() => openSubscribe(feed)}
              className="mt-1 text-[12px] font-medium text-ink-2 underline underline-offset-2 hover:text-ink"
            >
              다른 기기에서 구독 창 열기
            </button>
          )}
        </div>
        {!canChoose && (
          <Switch
            on={linked}
            label="아이폰·맥 캘린더 구독"
            disabled={busy || !feed}
            onClick={() => (linked ? stop() : start())}
          />
        )}
      </div>
      {canChoose && (
        <CalendarScopeSwitches
          provider="ics"
          calendarLabel="아이폰 캘린더"
          status={feed}
          canRemoveEvents={false}
          disabled={busy || !feed}
          onStartLink={start}
          onUnlink={stop}
          onChanged={(scopes) => setFeed((prev) => ({ ...prev, ...scopes }))}
        />
      )}
    </div>
  );
}
