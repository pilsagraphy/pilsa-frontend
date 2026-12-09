// 메인 달력에 '다른 쪽' 일정(동문회 회원 → 재학생 일정, 재학생 관리자 → 동문회 일정)을 흐리게 같이 보일지.
// 계정마다 따로, 이 기기에만 저장한다 (같은 기기를 다른 회원이 쓸 수 있다).
// 기본은 보인다 — 메인의 전환 버튼을 없애고 흐리게 늘 같이 보여 주며, 숨기기는 설정 > 화면에서 한다 (PM 2026-12-09)
const showOtherKey = (userId) => `pilsa:calendarShowOther:${userId}`;

export function readShowOther(userId) {
  if (!userId) return true;
  try {
    return window.localStorage.getItem(showOtherKey(userId)) !== '0';
  } catch {
    return true;
  }
}

export function writeShowOther(userId, value) {
  if (!userId) return;
  try {
    window.localStorage.setItem(showOtherKey(userId), value ? '1' : '0');
  } catch {
    /* 저장 못 해도 이번 화면에서는 그대로 쓴다 */
  }
}
