// 네이버 캘린더 '새 일정 넣기' (2026-10-12). 네이버 API 는 일정 추가만 되므로 구글처럼 수정·삭제가 따라가지 않는다.
// 동의 뒤 백엔드 콜백이 returnTo(기본 /mypage) 로 `?ncalendar=linked|failed|cancelled` 를 붙여 돌려보낸다.
import axiosInstance from '@/apis/axiosInstance';

// { linked, naverEmail, lastSentAt, sentCount, configured }
export const getNaverCalendarStatus = async () => {
  const response = await axiosInstance.get('/api/user/mypage/calendar/naver');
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
export const getNaverCalendarLinkUrl = async (returnTo, scopes) => {
  const response = await axiosInstance.get('/api/user/mypage/calendar/naver/authorize', {
    params: scopeParams(returnTo, scopes),
  });
  return response.data?.authorizeUrl;
};

export const unlinkNaverCalendar = async () => {
  const response = await axiosInstance.delete('/api/user/mypage/calendar/naver');
  return response.data;
};
