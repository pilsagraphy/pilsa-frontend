// 연동 캘린더 받기 스위치 — 재학생 일정 / 동문회 일정 (PM 2026-11-29)
import axiosInstance from '@/apis/axiosInstance';

// 1. 받을 일정 바꾸기 (PUT /api/user/mypage/calendar/{provider}/scopes) [USER]
//    provider: google · naver · kakao
//    요청: { student, alumni, removeEvents } — removeEvents 면 끈 쪽 일정을 캘린더에서 지운다 (네이버는 못 지움 → 0건)
//    응답: { message, syncStudent, syncAlumni, removedEvents }
//    실패: 404 연동 안 함 · 400 둘 다 끔(모두 끄려면 연동 해제 DELETE) · 403 재학생이 동문회 켬
//    전체 일정은 둘 중 하나만 켜져 있어도 들어간다. 새로 켠 쪽 일정은 서버가 곧바로 채워 넣는다(백그라운드)
export const updateCalendarScopes = async (provider, { student, alumni, removeEvents = false }) => {
  const response = await axiosInstance.put(`/api/user/mypage/calendar/${provider}/scopes`, {
    student: Boolean(student),
    alumni: Boolean(alumni),
    removeEvents: Boolean(removeEvents),
  });
  return response.data;
};

// 연동은 됐지만 받기 스위치가 둘 다 꺼진 상태('이 일정만 담기'로만 연동, PM 2026-12-09) — 구독 중이 아니다
export const isReceiving = (status) => Boolean(status?.linked && (status.syncStudent || status.syncAlumni));

// 1-1. 이 일정만 담기 (POST /api/user/mypage/calendar/{provider}/events/{eventId}) [USER] — naver · kakao (PM 2026-12-09)
//      응답: { added, message } — 이미 들어가 있으면 added=false
//      실패: 404 연동 안 함·일정 없음 · 409 네이버 연동 만료 · 502 캘린더 서버 오류
//      연동 전이면 authorize 에 { student: false, alumni: false } 를 넘겨 받기 없이 연동한 뒤 부른다 (lib/singleEventAdd)
export const addEventToCalendar = async (provider, eventId) => {
  const response = await axiosInstance.post(
    `/api/user/mypage/calendar/${provider}/events/${encodeURIComponent(eventId)}`
  );
  return response.data;
};

// ─────────────── 아이폰·맥 '내 전용 구독 주소' (PM 2026-11-30) ───────────────
// 공개 주소(/api/event/calendar.ics)는 로그인 없이 가져가서 동문회 전용 일정이 못 들어간다.
// 로그인한 회원은 회원마다 다른 주소로 구독한다 — 신분을 서버가 매번 다시 읽어 졸업해도 다시 구독할 필요가 없다.
// 응답(셋 다 같은 모양): { linked, feedPath: '/api/event/feed/{token}.ics' | null, syncStudent, syncAlumni, lastFetchedAt }
// 받을 일정 바꾸기는 위 updateCalendarScopes('ics', ...) — 넣고 지우는 일이 없어 removeEvents 는 의미 없다

// 2. 상태 (GET /api/user/mypage/calendar/ics)
export const getIcsFeed = async () => {
  const response = await axiosInstance.get('/api/user/mypage/calendar/ics');
  return response.data;
};

// 3. 만들기 — 있으면 같은 주소 (POST /api/user/mypage/calendar/ics) { student?, alumni? }
export const createIcsFeed = async (scopes) => {
  const response = await axiosInstance.post('/api/user/mypage/calendar/ics', scopes ?? {});
  return response.data;
};

// 4. 해제 (DELETE /api/user/mypage/calendar/ics) — 옛 주소는 곧바로 404
export const deleteIcsFeed = async () => {
  const response = await axiosInstance.delete('/api/user/mypage/calendar/ics');
  return response.data;
};

// feedPath → webcal 주소 (OS 가 캘린더 앱의 구독 창을 연다). 서비스 도메인의 /api 는 백엔드로 이어진다
export const icsWebcalUrl = (feedPath) =>
  typeof window === 'undefined' ? feedPath : `webcal://${window.location.host}${feedPath}`;
