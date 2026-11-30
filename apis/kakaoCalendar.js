// 카카오 톡캘린더 자동 등록 (2026-10-12) — 구글처럼 등록·수정·삭제가 그대로 반영된다.
// 동의 뒤 백엔드 콜백이 returnTo(기본 /mypage) 로 `?kcalendar=linked|failed|cancelled` 를 붙여 돌려보낸다.
import axiosInstance from '@/apis/axiosInstance';

// { linked, kakaoName, lastSyncedAt, failedCount, configured }
export const getKakaoCalendarStatus = async () => {
  const response = await axiosInstance.get('/api/user/mypage/calendar/kakao');
  return response.data;
};

// scopes (선택): { student, alumni } — 어떤 일정을 받을지 연동할 때 고른 값 (동문회 회원·관리자만 고른다, PM 2026-11-29).
//   비우면 신분 기본값(재학생=재학생 일정, 동문회=동문회 일정만). 연동한 뒤에는 apis/calendarScope.js 로 켜고 끈다
const scopeParams = (returnTo, scopes) => {
  const params = {};
  if (returnTo) params.returnTo = returnTo;
  if (scopes) {
    params.student = Boolean(scopes.student);
    params.alumni = Boolean(scopes.alumni);
  }
  return Object.keys(params).length ? params : undefined;
};
export const getKakaoCalendarLinkUrl = async (returnTo, scopes) => {
  const response = await axiosInstance.get('/api/user/mypage/calendar/kakao/authorize', {
    params: scopeParams(returnTo, scopes),
  });
  return response.data?.authorizeUrl;
};

// removeEvents=true 면 넣어 둔 일정도 톡캘린더에서 지운다. 응답 { message, removedEvents }
export const unlinkKakaoCalendar = async (removeEvents = false) => {
  const response = await axiosInstance.delete('/api/user/mypage/calendar/kakao', { params: { removeEvents } });
  return response.data;
};
