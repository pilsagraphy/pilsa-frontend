// 일정(캘린더) 관련 API 처리
// ※ schedule.js(/api/public/schedules) 를 대체한다
// ※ 관리자용 일정 등록·수정·삭제는 apis/admin/event.js
import axiosInstance from '@/apis/axiosInstance';

// ─────────────────────────── 응답 정규화 ───────────────────────────

// 서버 필드명을 화면 필드명으로 맞춘다. (eventId → scheduleId, description → content)
// 달력·목록·상세·관리자 폼이 모두 후자를 쓰고 목 데이터도 그 모양이라,
// 컴포넌트 10곳을 고치는 대신 여기서 한 번 바꿔 준다.
//
// startDate/endDate 는 QA 확인 결과 'yyyy-MM-dd' 로 내려온다(2026-08-25 기준).
// 다만 DB 는 datetime 컬럼이라 직렬화 설정이 바뀌면 '2026-03-01T00:00:00' 이 될 수 있다.
// 그때 가장 먼저 깨지는 곳은 관리자 수정 폼이다 — ScheduleForm 의 toDateParts 가
// /^(\d{4})-(\d{2})-(\d{2})$/ 정확 일치를 요구하고, 안 맞으면 조용히 오늘 날짜로 폴백해서
// 원래 날짜가 아닌 값을 저장한다. (달력·목록의 날짜 비교도 'yyyy-MM-dd' 를 가정한다)
// 그래서 10자리로 잘라 둔다.
const toDateOnly = (value) => (typeof value === 'string' ? value.slice(0, 10) : value);

// startTime/endTime 은 서버에 없는 필드다. 넣지 않고 두면 상세가 '시간 없는 일정'으로 그린다.
// category 는 NULL 이 올 수 있는데 기본값('기타')은 ScheduleDetailCategory 가 씌운다 —
// 여기서 미리 채우면 수정 폼이 저장하지도 않은 구분을 이미 고른 것처럼 보여준다.
const toSchedule = (event) => ({
  scheduleId: event.eventId,
  title: event.title,
  category: event.category,
  content: event.description,
  startDate: toDateOnly(event.startDate),
  endDate: toDateOnly(event.endDate),
  // 종일 일정이면 서버가 null 을 준다 — 화면은 값이 있을 때만 시각을 덧붙인다
  startTime: event.startTime ?? null,
  endTime: event.endTime ?? null,
  // 일정 이미지 [{ imageId, url, fileName }] — 재학생·전체 일정은 비로그인 공개라 <img src={apiUrl(url)}> 그대로.
  // 동문회 전용 일정의 이미지는 로그인 토큰이 있어야 받으므로 AuthedImage 로 그린다 (ScheduleDetail)
  images: Array.isArray(event.images) ? event.images : [],
  // 대상 — STUDENT(재학생) · ALUMNI(동문회 전용) · MEMBER(전체). 옛 응답엔 없으니 재학생으로 (lib/audience.js)
  audience: event.audience ?? 'STUDENT',
});

// ─────────────────────────── 조회 ───────────────────────────

// 1. 기간별 일정 목록 (GET /api/event) [PUBLIC]
//    쿼리: from, to (둘 다 필수) — YYYY-MM / YYYY-MM-DD 모두 허용
//          7자리로 보내면 from=해당 월 1일, to=해당 월 말일로 서버가 변환한다
//    응답: { message, data: [{ eventId, title, category, description, audience, startDate, endDate }] }
//    audience — STUDENT · ALUMNI · MEMBER. 동문회 전용(ALUMNI)은 로그인한 동문회 회원·관리자에게만 내려온다
//    (토큰을 실어 부르므로 로그인 상태가 바뀌면 다시 불러야 한다 — CalendarSection)
//    기간이 걸치기만 하면 포함(start<=to AND end>=from), startDate 오름차순
//    category 는 5번(카테고리 목록)의 name 문자열이다. 마이그레이션 전 데이터에 NULL 이 섞여 있다
export const getEventList = async (from, to) => {
  const response = await axiosInstance.get('/api/event', {
    params: { from, to },
  });

  return {
    ...response.data,
    data: (response.data?.data ?? []).map(toSchedule),
  };
};

// 2. 일정 1건 ICS - 내 캘린더에 담기 (GET /api/event/{eventId}.ics) [PUBLIC]
//    재학생·전체 일정은 axios 로 호출하지 않는다 — location.href = `/api/event/${eventId}.ics`
//    동문회 전용은 토큰이 있어야 받으므로 getEventIcsBlob 으로 받아 내려받기를 띄운다 (AddSingleEventDialog)
//    Content-Disposition: attachment 라 브라우저가 받아 캘린더 앱으로 넘긴다
//    가져오기(import)라서 이후 일정 수정은 반영되지 않는다 (안드로이드 전용 경로)

// 3. 구글 캘린더 구독 피드 (GET /api/event/calendar.ics) [PUBLIC]
//    axios 로 호출하지 않는다 — [구독하기] 버튼에서 새 창을 띄운다
//    window.open('https://calendar.google.com/calendar/render?cid='
//      + encodeURIComponent(`webcal://${도메인}/api/event/calendar.ics`))
//    cid 는 반드시 webcal:// 스킴 — https:// 를 넘기면 구글이 무시하고 달력만 연다 (2026-09 pilsa.co.kr 에서 확인)
//    한 번 구독하면 이후 등록/수정/삭제가 자동 반영된다 (구글이 수 시간~하루 주기로 재조회)
//    iOS 는 webcal:// 을 직접 열고, 데스크톱은 위 render?cid=, 안드로이드는 2번(일정별 담기)

// 4. 일정 상세 (GET /api/event/{eventId}) [PUBLIC]
//    응답: { message, data: { eventId, ... } } → toSchedule 로 화면 필드로 바꿔 돌려준다
//    새 일정 알림(?eventId=)으로 달력에 들어올 때, 그 일정이 몇 월인지 알아내 달을 옮기는 데 쓴다
export const getEvent = async (eventId) => {
  const response = await axiosInstance.get(`/api/event/${encodeURIComponent(eventId)}`);
  return response.data?.data ? toSchedule(response.data.data) : null;
};

// 5. 일정 카테고리 목록 - 셀렉트바 (GET /api/event/categories) [PUBLIC]
//    응답: [{ eventCategoryId, name }] — is_active=1 인 것만, display_order 순
//    ★{ message, data } 로 감싸지 않은 맨 배열이다. 언래핑하면 안 된다
//      (스웨거 확인 결과 맨 배열로 내려주는 조회가 13개 있다 — boards, reports/reasons, donations 등)
//    ★display_order 가 곧 셀렉트바 순서다 (MT → 정기 모임 → 제작 스터디 → 축제 → 기타).
//      eventCategoryId 는 순서와 무관하므로(2,1,4,3,5) 프론트에서 다시 정렬하지 않는다
//    등록·수정에 보내는 값은 eventCategoryId 가 아니라 name 문자열이다 (events.category 가 varchar)
export const getEventCategories = async () => {
  const response = await axiosInstance.get('/api/event/categories');
  return response.data;
};

// 2-1. 동문회 전용 일정 1건 ICS — 링크로는 토큰이 실리지 않아서 axios 로 받아 파일로 넘긴다
export const getEventIcsBlob = async (eventId) => {
  const response = await axiosInstance.get(`/api/event/${encodeURIComponent(eventId)}.ics`, {
    responseType: 'blob',
  });
  return response.data;
};
