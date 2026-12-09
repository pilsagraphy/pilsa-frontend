'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarPlus } from 'lucide-react';
import { toast } from '@/lib/toast';
import useAuthStore from '@/stores/useAuthStore';
import { isIOS } from '@/lib/platform';
import { calendarWebcalUrl } from '@/lib/calendarFeed';
import { ROUTES } from '@/constants/routes';
import { loginUrlWithReturnTo } from '@/lib/returnTo';
import { getCalendarLinkStatus, getCalendarLinkUrl } from '@/apis/google';
import { getNaverCalendarLinkUrl, getNaverCalendarStatus } from '@/apis/naverCalendar';
import { getKakaoCalendarLinkUrl, getKakaoCalendarStatus } from '@/apis/kakaoCalendar';
import { canSeeAlumni } from '@/lib/audience';
import { createIcsFeed, getIcsFeed, icsWebcalUrl, isReceiving, updateCalendarScopes } from '@/apis/calendarScope';
import { ADD_EVENT_PARAM } from '@/lib/singleEventAdd';
import { BrandButton, CALENDAR_BRANDS } from '@/components/shared/calendars/CalendarBrand';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';

// 일정 구독 버튼 — 누르면 어느 캘린더에 넣을지 고른다: 구글 · 네이버 · 카카오(톡캘린더) · (아이폰만) 아이폰 캘린더.
// 각 선택지와 2단계의 실행 버튼은 브랜드 색·로고로 (PM 2026-10-12).
//  - 구글·카카오: 서버가 각자 캘린더에 일정을 넣고 등록·수정·삭제를 그대로 반영 (콜백 ?calendar= / ?kcalendar=).
//  - 네이버: 네이버 API 는 '일정 추가' 만 있어 새 일정만 넣어 준다. 수정·삭제는 본인이 직접 (콜백 ?ncalendar=).
//  - 아이폰: 기본 캘린더 앱의 webcal 구독. 계정 연동 없이 OS 가 구독 창을 연다.
//  캘린더 연동은 간편로그인 계정 연결과 별개다(토큰이 따로) — 연결 안 했어도 그 계정으로 로그인해 캘린더 권한만 허용하면 된다 (PM 2026-10-13).
const CALENDAR_RESULT = {
  calendar: {
    linked: ['success', '구글 캘린더 구독이 시작됐어요. 동아리 일정이 내 캘린더에 보이기까지 최대 10분 정도 걸릴 수 있어요.'],
    failed: ['error', '구글 캘린더 연동에 실패했어요'],
    cancelled: ['info', '구글 캘린더 연동을 취소했어요.'],
  },
  ncalendar: {
    linked: ['success', '네이버 캘린더에 앞으로의 동아리 일정을 넣는 중이에요. 새 일정이 생기면 그때그때 넣어 드려요.'],
    failed: ['error', '네이버 캘린더 연동에 실패했어요'],
    cancelled: ['info', '네이버 캘린더 연동을 취소했어요.'],
  },
  kcalendar: {
    linked: ['success', '톡캘린더 구독이 시작됐어요. 동아리 일정이 내 톡캘린더에 보이기까지 최대 10분 정도 걸릴 수 있어요.'],
    failed: ['error', '톡캘린더 연동에 실패했어요'],
    cancelled: ['info', '톡캘린더 연동을 취소했어요.'],
  },
};

// 선택지 — 브랜드 색·로고(CalendarBrand) + 문구. iOS 는 아이폰에서만
const OPTIONS = [
  { ...CALENDAR_BRANDS.google, note: '등록·수정·삭제 자동 반영' },
  { ...CALENDAR_BRANDS.naver, note: '새 일정만 넣어 드려요' },
  { ...CALENDAR_BRANDS.kakao, note: '등록·수정·삭제 자동 반영' },
  { ...CALENDAR_BRANDS.ios, note: '기본 캘린더 앱이 구독해요', iosOnly: true },
];
const optionOf = (key) => OPTIONS.find((o) => o.key === key);
const RESULT_KEY = { google: 'calendar', naver: 'ncalendar', kakao: 'kcalendar' };

export default function CalendarSubscribeButton() {
  const router = useRouter();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const memberType = useAuthStore((s) => s.memberType);
  const adminLevel = useAuthStore((s) => s.adminLevel);
  // 동문회 회원·관리자는 받을 일정(동문회 / 재학생)을 고른다 — 기본은 내 쪽만 (PM 2026-11-29)
  const canChoose = isLoggedIn && canSeeAlumni(memberType, adminLevel);
  const [scopes, setScopes] = useState({ student: true, alumni: false });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [onIOS, setOnIOS] = useState(false);
  // 고른 캘린더: null(선택 화면) | 'google' | 'naver' | 'kakao'
  const [pick, setPick] = useState(null);
  // 캘린더 연동 상태. undefined = 조회 중, null = 조회 실패
  const [google, setGoogle] = useState(undefined);
  const [naver, setNaver] = useState(undefined);
  const [kakao, setKakao] = useState(undefined);
  // 아이폰 '내 전용 구독 주소' 상태 (로그인했을 때만). 비로그인은 예전처럼 공개 주소로 바로 구독한다
  const [ics, setIcs] = useState(undefined);

  useEffect(() => {
    setOnIOS(isIOS());
  }, []);

  // 동의 화면에서 돌아온 결과 안내 — 읽은 뒤 쿼리는 지운다 (useSearchParams 는 Suspense 를 요구해 쓰지 않는다)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // '이 일정만 담기'로 연동하고 돌아온 경우는 구독이 아니다 — 그 결과는 달력(lib/singleEventAdd)이 알린다 (PM 2026-12-09)
    if (params.has(ADD_EVENT_PARAM)) return;
    for (const [key, results] of Object.entries(CALENDAR_RESULT)) {
      const entry = results[params.get(key)];
      if (!entry) continue;
      toast[entry[0]](entry[1]);
      params.delete(key);
      const query = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
    }
  }, []);

  const handleOpen = async () => {
    setPick(null);
    setScopes(memberType === 'ALUMNI' ? { student: false, alumni: true } : { student: true, alumni: false });
    setOpen(true);
    if (!isLoggedIn) return;
    setGoogle(undefined);
    setNaver(undefined);
    setKakao(undefined);
    getCalendarLinkStatus().then(setGoogle).catch(() => setGoogle(null));
    getNaverCalendarStatus().then(setNaver).catch(() => setNaver(null));
    getKakaoCalendarStatus().then(setKakao).catch(() => setKakao(null));
    setIcs(undefined);
    getIcsFeed().then(setIcs).catch(() => setIcs(null));
  };

  // 아이폰 — 로그인한 회원은 전용 주소로 구독한다 (동문회 일정도 받고, 졸업해도 다시 구독할 필요가 없다. PM 2026-11-30)
  const startIcs = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const data = ics?.linked ? ics : await createIcsFeed(canChoose ? scopes : undefined);
      if (!data?.feedPath) throw new Error('feedPath 없음');
      setIcs(data);
      window.location.href = icsWebcalUrl(data.feedPath);
      setOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message ?? '아이폰 캘린더 구독을 시작하지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  // 계정 선택 화면에서 뒤로 가기로 돌아오면 브라우저가 이 화면을 그대로 복원해 busy 가 켜진 채 남는다 (테스터 제보, 2026-09-27)
  useEffect(() => {
    const release = () => setBusy(false);
    const onPageShow = (e) => {
      if (e.persisted) release();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') release();
    };
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const startConsent = async (which) => {
    if (busy) return;
    setBusy(true);
    try {
      const fetchUrl = which === 'naver' ? getNaverCalendarLinkUrl : which === 'kakao' ? getKakaoCalendarLinkUrl : getCalendarLinkUrl;
      const url = await fetchUrl(ROUTES.CALENDAR, canChoose ? scopes : undefined);
      if (!url) throw new Error('authorizeUrl 없음');
      window.location.href = url;
    } catch (err) {
      toast.error(err?.response?.data?.message ?? `${optionOf(which).label} 연동을 시작하지 못했어요`);
      setBusy(false);
    }
  };

  // '이 일정만 담기'로 받기 없이 연동해 둔 캘린더 — 동의 화면을 다시 거치지 않고 받기 스위치만 켠다 (PM 2026-12-09)
  const startReceiving = async (which) => {
    if (busy) return;
    setBusy(true);
    try {
      const next = canChoose ? scopes : { student: true, alumni: false };
      const result = await updateCalendarScopes(which, next);
      const setStatus = which === 'google' ? setGoogle : which === 'naver' ? setNaver : setKakao;
      setStatus((prev) => ({
        ...prev,
        syncStudent: result?.syncStudent ?? next.student,
        syncAlumni: result?.syncAlumni ?? next.alumni,
      }));
      toast.success(CALENDAR_RESULT[RESULT_KEY[which]].linked[1]);
      close();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? `${optionOf(which).label} 구독을 시작하지 못했어요`);
      setBusy(false);
    }
  };

  const primaryBtn = 'h-[48px] w-full rounded-[4px] bg-inverse text-[16px] text-inverse-fg hover:bg-inverse-2 disabled:opacity-60';
  const outlineBtn = 'h-[48px] flex-1 rounded-[4px] border-line-strong text-[15px] text-ink';
  const close = () => {
    setBusy(false);
    setOpen(false);
  };

  const statusOf = { google, naver, kakao, ios: ics };
  // 구독 중 = 연동했고 받는 일정이 있다. '이 일정만 담기'로 받기 없이 연동만 한 상태는 구독 중이 아니다 (PM 2026-12-09)
  const linkedOf = (key) => (key === 'ios' ? !!statusOf[key]?.linked : isReceiving(statusOf[key]));
  const loadingOf = (key) => statusOf[key] === undefined;

  // 화면 내용 — 단계별
  let title;
  let body;
  let footer;
  if (!isLoggedIn) {
    title = '로그인이 필요해요';
    body = '동아리 일정을 내 캘린더에 넣어 드려요. 로그인한 뒤 다시 눌러주세요.';
    footer = (
      <Button type="button" onClick={() => router.push(loginUrlWithReturnTo(window.location.pathname))} className={primaryBtn}>
        로그인하기
      </Button>
    );
  } else if (pick === null) {
    title = '어느 캘린더에 넣을까요?';
    body = '구글·네이버·카카오는 그 계정과 연동하면 서버가 동아리 일정을 넣어 드려요.';
    footer = (
      <div className="flex flex-col gap-[8px]">
        {OPTIONS.filter((o) => !o.iosOnly || onIOS).map((o) => (
          <BrandButton
            key={o.key}
            option={o}
            // 아이폰은 로그인했으면 내 전용 주소(동문회 일정까지, 졸업해도 그대로), 비로그인은 공개 주소(재학생·전체 일정)
            sub={o.key === 'ios' && isLoggedIn ? '내 전용 주소로 구독 · 졸업해도 그대로' : o.note}
            onClick={() => {
              if (o.key === 'ios' && !isLoggedIn) {
                // 비로그인 — 공개 주소. webcal:// 은 OS 가 캘린더 앱으로 넘긴다
                window.location.href = calendarWebcalUrl();
                setOpen(false);
                return;
              }
              setPick(o.key);
            }}
          >
            {o.calendarLabel}
            {linkedOf(o.key) ? ' · 구독 중' : ''}
          </BrandButton>
        ))}
      </div>
    );
  } else {
    const o = optionOf(pick);
    const linked = linkedOf(pick);
    const s = statusOf[pick];
    const who = pick === 'google' ? s?.googleEmail : pick === 'naver' ? s?.naverEmail : s?.kakaoName;
    const receiving = canChoose
      ? [s?.syncAlumni ? '동문회 일정' : null, s?.syncStudent ? '재학생 일정' : null].filter(Boolean).join(' · ')
      : '';
    const nothingPicked = canChoose && !scopes.student && !scopes.alumni;
    const scopePicker = canChoose && (
      <div role="group" aria-label="받을 일정" className="flex flex-col gap-[6px] rounded-[6px] bg-surface-2 px-[14px] py-[10px]">
        <span className="text-[12px] leading-[1.5] tracking-[-0.24px] text-ink-3">받을 일정 (전체 일정은 어느 쪽이든 들어가요)</span>
        <div className="flex flex-wrap gap-x-[18px] gap-y-[6px]">
          {(memberType === 'ALUMNI' ? ['alumni', 'student'] : ['student', 'alumni']).map((key) => (
            <label key={key} className="flex cursor-pointer items-center gap-[6px]">
              <input
                type="checkbox"
                checked={scopes[key]}
                onChange={(e) => setScopes((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="h-[16px] w-[16px] cursor-pointer accent-ink"
              />
              <span className="text-[14px] tracking-[-0.28px] text-ink">{key === 'alumni' ? '동문회 일정' : '재학생 일정'}</span>
            </label>
          ))}
        </div>
      </div>
    );
    if (pick === 'ios') {
      // 아이폰 전용 구독 — 이미 있으면 같은 주소로 구독 창만 다시 연다(다른 기기용)
      title = linked ? '아이폰 캘린더는 이미 구독 중이에요' : '아이폰 캘린더에 구독할까요?';
      body = linked
        ? `내 전용 주소로 구독 중이에요.${receiving ? ` 지금 받는 일정: ${receiving}.` : ''} 다른 기기에서도 구독하려면 아래 버튼을 눌러 주세요. 받을 일정은 마이페이지 → 설정에서 바꿀 수 있어요.`
        : '내 전용 주소로 구독해요. 졸업해도 다시 구독할 필요가 없어요. 예전에 공개 주소로 구독해 두었다면 그 구독은 캘린더 앱에서 지워 주세요.';
      footer = (
        <div className="flex flex-col gap-[12px]">
          {!linked && scopePicker}
          <BrandButton option={o} onClick={startIcs} disabled={busy || loadingOf('ios') || (!linked && nothingPicked)}>
            {busy ? '여는 중…' : !linked && nothingPicked ? '받을 일정을 골라 주세요' : linked ? '구독 창 다시 열기' : '아이폰 캘린더 구독하기'}
          </BrandButton>
        </div>
      );
    } else if (linked) {
      title = `${o.calendarLabel}는 이미 구독 중이에요`;
      // 동문회 회원·관리자는 지금 받는 쪽을 함께 알려 준다 (바꾸는 곳은 마이페이지 → 설정)
      const receivingText = receiving ? `지금 받는 일정: ${receiving}. ` : '';
      body =
        pick === 'naver'
          ? `${who ? `${who} ` : ''}네이버 캘린더에 새 일정이 생길 때마다 넣어 드려요. 네이버는 일정 추가만 되는 서비스라 바뀌거나 지워진 일정은 직접 고쳐야 해요. ${receivingText}연동 관리는 마이페이지 → 설정에서.`
          : `${who ? `${who} ` : ''}${o.calendarLabel}에 새 일정·변경·삭제가 자동으로 반영돼요 (반영까지 최대 10분). ${receivingText}연동 관리는 마이페이지 → 설정에서.`;
      footer = null; // 이미 구독 중 — 확인 버튼 없이 아래 "다른 캘린더 고르기 · 닫기" 만 (PM 2026-10-13)
    } else {
      // 받기 없이 연동만 해 둔 상태면 동의 화면 없이 바로 받기 시작
      const linkedOnly = Boolean(s?.linked);
      title = `${o.calendarLabel}에 구독할까요?`;
      body = linkedOnly
        ? `${who ? `${who} ` : ''}${o.calendarLabel}와 이미 연동돼 있어요. 구독하면 동아리 일정이 내 캘린더에 들어가요.`
        : pick === 'google'
          ? '구글 계정에서 캘린더 권한을 허용하면 동아리 일정이 내 구글 캘린더에 자동으로 들어가요. 바뀐 일정도 반영되고, 최대 10분 걸려요. 간편로그인 연결과는 별개예요.'
          : pick === 'kakao'
            ? '카카오 계정에서 톡캘린더 권한을 허용하면 동아리 일정이 내 톡캘린더에 자동으로 들어가요. 바뀐 일정도 반영되고, 최대 10분 걸려요. 간편로그인 연결과는 별개예요.'
            : '네이버 계정에서 캘린더 권한을 허용하면 새 동아리 일정이 내 네이버 캘린더에 들어가요. 바뀐 일정은 직접 고쳐야 해요. 간편로그인 연결과는 별개예요.';
      footer = (
        <div className="flex flex-col gap-[12px]">
          {scopePicker}
          <BrandButton
            option={o}
            onClick={() => (linkedOnly ? startReceiving(pick) : startConsent(pick))}
            disabled={busy || loadingOf(pick) || nothingPicked}
          >
            {busy ? `${o.label}로 이동 중…` : nothingPicked ? '받을 일정을 골라 주세요' : `${o.calendarLabel} 구독하기`}
          </BrandButton>
        </div>
      );
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex h-[36px] shrink-0 items-center gap-1.5 rounded-[8px] border border-line px-3 text-[13px] font-medium text-ink-2 transition hover:border-line-strong hover:text-ink sm:h-[40px] sm:px-4 sm:text-[14px]"
      >
        <CalendarPlus size={16} />내 캘린더에 구독
      </button>

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent hideCloseButton className="max-w-[380px] gap-[20px] rounded-[4px] border-line p-[24px]">
          <DialogTitle className="text-center text-[18px] font-semibold leading-[1.5] tracking-[-0.36px] text-ink [word-break:keep-all]">
            {title}
          </DialogTitle>
          <DialogDescription className="text-center text-[14px] leading-[1.7] tracking-[-0.28px] text-ink-2 [word-break:keep-all]">
            {body}
          </DialogDescription>

          <DialogFooter className="flex flex-col gap-[8px] sm:flex-col sm:space-x-0">
            {footer}
            {/* 2단계: 다른 캘린더 고르기 · 닫기를 한 줄에 (PM 2026-10-13). 이동 중에도 늘 눌린다 — 동의 화면에 갔다가 뒤로 온 사람이 갇히지 않게 */}
            <div className="flex gap-[8px]">
              {isLoggedIn && pick !== null && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setBusy(false);
                    setPick(null);
                  }}
                  className={outlineBtn}
                >
                  다른 캘린더 고르기
                </Button>
              )}
              <Button type="button" variant="outline" onClick={close} className={outlineBtn}>
                닫기
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
