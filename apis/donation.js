// 명예의 전당(후원자) 관련 API 처리
// ※ honor.js(/api/public/honor/) 를 대체한다
import axiosInstance from '@/apis/axiosInstance';

// 1. 후원자 전체 목록 (GET /api/donations) [PUBLIC]
//    응답: [{ donationId, amount, displayName, affiliation, major, message,
//           donatedAt, isAnonymous, photoUrl, admissionYear }]
//    비로그인 열람 가능. 익명 후원이면 displayName 이 '익명후원자'로 치환되어 내려온다
//    admissionYear: 후원 회원의 입학년도(학번 앞 4자리, 예: 2017) — 화면은 "17학번". 학번 전체는 공개하지 않는다.
//                   익명·탈퇴·회원 미연결이면 null (2026-12-09)
//    photoUrl(/uploads/Honor/**)은 공개 정적 서빙이 유지되지만, 명예의 전당 화면은 2026-12-09 부터 사진을 그리지 않는다
export const getDonations = async () => {
  const response = await axiosInstance.get('/api/donations');
  return response.data;
};
