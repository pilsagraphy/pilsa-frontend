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
