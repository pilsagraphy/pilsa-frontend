// 글별 공개 범위 (posts.read_scope) — 게시판 목록 API 의 allowPostScope=true 인 게시판에서만 쓴다.
// 서버 값: MEMBER(전체 공개, 기본) / STUDENT(재학생 전용) / ALUMNI(동문회 전용)

export const POST_SCOPE_MEMBER = 'MEMBER';
export const POST_SCOPE_STUDENT = 'STUDENT';
export const POST_SCOPE_ALUMNI = 'ALUMNI';

// 필터에서 '공개 범위를 가리지 않음'을 뜻하는 값 (Select 는 빈 문자열을 값으로 쓸 수 없다)
export const POST_SCOPE_FILTER_ALL = 'all';

const ALL_SCOPES = [POST_SCOPE_MEMBER, POST_SCOPE_STUDENT, POST_SCOPE_ALUMNI];

// 선택지·필터에 쓰는 이름
export const POST_SCOPE_LABELS = {
  [POST_SCOPE_MEMBER]: '전체 공개',
  [POST_SCOPE_STUDENT]: '재학생 전용',
  [POST_SCOPE_ALUMNI]: '동문회 전용',
};

// 고른 범위가 실제로 누구에게 보이는지 한 줄로 알려주는 안내문.
// 선택이 다음 글쓰기까지 유지되므로, 지금 무엇이 골라져 있는지 글자로도 확인할 수 있어야 한다.
export const POST_SCOPE_HINTS = {
  [POST_SCOPE_MEMBER]: '재학생과 동문회 모두 볼 수 있어요.',
  [POST_SCOPE_STUDENT]: '재학생만 볼 수 있어요.',
  [POST_SCOPE_ALUMNI]: '동문회만 볼 수 있어요.',
};

export const isPostScope = (value) => ALL_SCOPES.includes(value);

// 전체 공개가 아닌 글에만 붙이는 표시. 전체 공개가 기본이라 그쪽에는 아무것도 붙이지 않는다.
export const getRestrictedScopeLabel = (readScope) =>
  readScope === POST_SCOPE_STUDENT || readScope === POST_SCOPE_ALUMNI
    ? POST_SCOPE_LABELS[readScope]
    : '';

// 내가 고를 수 있는(= 볼 수 있는) 범위.
// 일반 회원은 전체 공개 + 자기 신분, 관리자는 전부 — 서버 검증과 같은 규칙이다.
// keep 은 수정 화면에서 '지금 글에 걸려 있는 값'이다. 고를 수 없는 값이어도 선택지에 남겨야
// 다른 항목만 고치려던 사람이 범위를 억지로 바꾸게 되지 않는다.
export function getSelectablePostScopes({ memberType, adminLevel = 0, keep } = {}) {
  const scopes =
    adminLevel >= 1
      ? [...ALL_SCOPES]
      : [POST_SCOPE_MEMBER, ...(isPostScope(memberType) && memberType !== POST_SCOPE_MEMBER ? [memberType] : [])];

  if (isPostScope(keep) && !scopes.includes(keep)) scopes.push(keep);
  return scopes;
}

// '중요' 글 알림을 보낼 수 있는 쪽은 글을 볼 수 있는 쪽으로 좁혀진다 (서버 NotifyTarget 과 같은 규칙).
// 같이 쓰는 게시판이라도 글을 '재학생 전용'으로 쓰면 동문회에는 알림을 보낼 수 없다.
// lib/audience 의 pinnedNotifyState 가 board.readScope 를 보므로, 글의 범위를 덮어쓴 board 를 만들어 넘긴다.
export function boardForNotify(board, readScope) {
  if (!board?.allowPostScope) return board;
  return readScope === POST_SCOPE_STUDENT || readScope === POST_SCOPE_ALUMNI ? { ...board, readScope } : board;
}

// ─────────────── 마지막으로 고른 공개 범위 기억 ───────────────
// '한 번 고르면 다음 글쓰기에도 유지'. 계정·게시판별로 이 기기에 저장한다
// (다른 계정으로 로그인했을 때 앞사람의 선택이 따라오지 않게 userId 를 키에 넣는다).
const storageKey = (userId, boardId) => `pilsa:postScope:${userId}:${boardId}`;

export function loadLastPostScope(userId, boardId) {
  if (!userId || !boardId) return null;
  try {
    const value = localStorage.getItem(storageKey(userId, boardId));
    return isPostScope(value) ? value : null;
  } catch {
    return null; // 저장소를 못 쓰는 환경이면 기본값(전체 공개)으로 시작한다
  }
}

export function saveLastPostScope(userId, boardId, readScope) {
  if (!userId || !boardId || !isPostScope(readScope)) return;
  try {
    localStorage.setItem(storageKey(userId, boardId), readScope);
  } catch {
    // 저장 실패는 글쓰기 자체와 무관하다
  }
}
