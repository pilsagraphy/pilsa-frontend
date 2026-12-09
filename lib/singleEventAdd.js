// 달력 '이 일정만 담기' — 네이버·카카오 (PM 2026-12-09)
//
// 네이버·카카오는 구글처럼 로그인 없이 여는 '일정 추가' 화면이 없어서, 서버가 연동 토큰으로 일정 하나를 넣는다.
// 연동 전이면 받기 스위치를 둘 다 끈 채 연동(동의 화면)부터 하고, 돌아온 페이지에서 그 일정 하나를 넣는다.
// 다른 일정은 자동으로 들어가지 않는다 — 전부 받고 싶으면 [내 캘린더에 구독]이나 설정에서 스위치를 켠다.
//
// 동의 화면 왕복 동안 담을 일정은 returnTo 의 ?addEvent={provider}:{eventId} 로 들고 다닌다.
// 백엔드 콜백이 거기에 ?ncalendar= / ?kcalendar= (linked · failed · cancelled) 를 붙여 돌려보낸다.
import { toast } from '@/lib/toast';
import { getErrorMessage } from '@/apis/auth';
import { addEventToCalendar } from '@/apis/calendarScope';
import { getNaverCalendarLinkUrl } from '@/apis/naverCalendar';
import { getKakaoCalendarLinkUrl } from '@/apis/kakaoCalendar';

export const ADD_EVENT_PARAM = 'addEvent';

export const SINGLE_ADD_PROVIDERS = {
  naver: { label: '네이버 캘린더', resultParam: 'ncalendar', linkUrl: getNaverCalendarLinkUrl },
  kakao: { label: '카카오 톡캘린더', resultParam: 'kcalendar', linkUrl: getKakaoCalendarLinkUrl },
};

// 연동된 캘린더에 바로 넣기 — 결과를 알림으로 보여 준다. 넣었거나 이미 있으면 true
export async function addOneEvent(provider, eventId) {
  try {
    const result = await addEventToCalendar(provider, eventId);
    if (result?.added) toast.success(result.message ?? `${SINGLE_ADD_PROVIDERS[provider].label}에 넣었어요.`);
    else toast.info(result?.message ?? `이미 ${SINGLE_ADD_PROVIDERS[provider].label}에 들어가 있어요.`);
    return true;
  } catch (error) {
    toast.error(getErrorMessage(error, `${SINGLE_ADD_PROVIDERS[provider].label}에 넣지 못했어요.`));
    return false;
  }
}

// 연동 전 — 받기 없이 연동하러 간다. 돌아오면 handleSingleAddReturn 이 이 일정을 넣는다
export async function startLinkForOneEvent(provider, eventId) {
  const { label, linkUrl } = SINGLE_ADD_PROVIDERS[provider];
  const returnTo = `${window.location.pathname}?${ADD_EVENT_PARAM}=${provider}:${eventId}`;
  try {
    const url = await linkUrl(returnTo, { student: false, alumni: false });
    if (!url) throw new Error('authorizeUrl 없음');
    window.location.href = url;
    return true;
  } catch (error) {
    toast.error(getErrorMessage(error, `${label} 연동을 시작하지 못했어요.`));
    return false;
  }
}

// 동의 화면에서 돌아왔으면 그 일정을 넣는다. 쿼리(addEvent · ncalendar · kcalendar)는 읽고 지운다.
// [내 캘린더에 구독] 버튼의 '구독이 시작됐어요' 안내는 addEvent 가 있으면 건너뛴다 (그 버튼 쪽 처리)
export function readSingleAddReturn() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(ADD_EVENT_PARAM);
  if (!raw) return null;
  const [provider, eventId] = raw.split(':');
  const conf = SINGLE_ADD_PROVIDERS[provider];
  const result = conf ? params.get(conf.resultParam) : null;
  params.delete(ADD_EVENT_PARAM);
  Object.values(SINGLE_ADD_PROVIDERS).forEach((p) => params.delete(p.resultParam));
  const query = params.toString();
  window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
  if (!conf || !eventId) return null;
  return { provider, eventId, result };
}

export async function handleSingleAddReturn(pending) {
  if (!pending) return;
  const { provider, eventId, result } = pending;
  const { label } = SINGLE_ADD_PROVIDERS[provider];
  if (result === 'linked') {
    await addOneEvent(provider, eventId);
  } else if (result === 'cancelled') {
    toast.info(`${label} 연동을 취소해서 일정을 넣지 못했어요.`);
  } else {
    toast.error(`${label} 연동에 실패해서 일정을 넣지 못했어요.`);
  }
}
