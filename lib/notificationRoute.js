// notificationRoute.js
// 알림을 눌렀을 때 이동할 앱 내 경로를 만든다

// 일부 알림은 게시글 대상이 아니라 targetType/targetId/boardId 가 없을 수 있다 (예: 공지, 이벤트, 시스템 메시지 등)
// 이때는 /students 로 이동한다
import { ROUTES } from '@/constants/routes';

const FALLBACK_ROUTE = '/students';

// 관리자 할 일 알림이 갈 화면 (서버 target_type → 경로). push-sw.js 에도 같은 표가 있다
const ADMIN_TASK_ROUTES = {
  members: ROUTES.ADMIN_MEMBER_LIST,
  quotes: ROUTES.ADMIN_QUOTES,
  admin: ROUTES.ADMIN_HOME,
  // 회원 구분이 바뀌었다는 알림(MEMBER_TYPE) — 연동 캘린더를 고르는 설정 화면으로
  settings: ROUTES.MY_PAGE_SETTINGS,
};

// { targetType, targetId, boardId, toastId? } → 이동할 경로
export function resolveNotificationUrl({ targetType, targetId, boardId, toastId } = {}) {
  let url = FALLBACK_ROUTE;

  if (targetType === 'post' && targetId != null && boardId != null) {
    url = `/students/boards/${encodeURIComponent(boardId)}/posts/${encodeURIComponent(targetId)}`;
  } else if (targetType === 'event' && targetId != null) {
    // 새 일정 알림 — 달력이 ?eventId= 를 읽어 그 달로 옮기고 그 일정을 펼친다
    url = `/calendar?eventId=${encodeURIComponent(targetId)}`;
  } else if (targetType === 'suggestion' && targetId != null) {
    // 내 건의사항에 답변이 달림 (SUGGESTION_ANSWER, PM 2026-12-09)
    url = ROUTES.ABOUT_SUGGESTION(targetId);
  } else if (targetType === 'admin_suggestion' && targetId != null) {
    // 새 건의사항 접수 — 관리자 건의사항 관리 상세로 (SUGGESTION_NEW)
    url = ROUTES.ADMIN_SUGGESTION(targetId);
  } else if (ADMIN_TASK_ROUTES[targetType]) {
    // 관리자 할 일(ADMIN_TASK) — 졸업생 신분 변경 · 재등록 · 이 주의 문장 (레벨 3, PM 2026-11-29)
    url = ADMIN_TASK_ROUTES[targetType];
  }

  // ?toastId= 가 붙어 있으면 페이지 진입 후 읽음 API를 호출해 뱃지를 줄인다
  if (toastId != null) {
    url += `${url.includes('?') ? '&' : '?'}toastId=${encodeURIComponent(toastId)}`;
  }

  return url;
}
