// 건의사항 (PM 2026-12-09) — 서버 enum(SuggestionCategory · SuggestionStatus)과 같은 표. 이름만 화면용으로 바꾼다.

// 분류 — 작성 화면 드롭다운 순서 그대로
export const SUGGESTION_CATEGORIES = [
  { value: 'OPERATION', label: '운영' },
  { value: 'PARTY', label: '개총/종총' },
  { value: 'MT', label: 'MT' },
  { value: 'MEETING', label: '정기모임' },
  { value: 'STUDY', label: '제작스터디' },
  { value: 'CURATION', label: '큐레이션' },
  { value: 'INSTAGRAM', label: '인스타' },
  { value: 'HOMEPAGE', label: '홈페이지' },
  { value: 'ETC', label: '기타' },
];

// 재학생 건의 / 동문회 건의 — 작성자가 고른다(기본값은 본인 신분). 관리자는 레벨과 무관하게 자기 신분 쪽 건의만 맡는다 (레벨 3 도)
export const SUGGESTION_AUDIENCES = [
  { value: 'STUDENT', label: '재학생' },
  { value: 'ALUMNI', label: '동문회' },
];

// 진행 상태 — 바꾸는 것은 관리자뿐. 답변 전까지 접수 · 진행 중 · 보류 사이에서 바꾸고, '답변 완료'는 답변을 등록할 때만 된다.
// 회원은 등록한 건의를 고치거나 지울 수 없다 (PM 2026-12-09)
// badge 는 상태 배지 색 — 사이트 톤대로 흑백만 쓴다(빨강·파랑 없음, PM 2026-12-09). 다크모드 토큰 기준
//  접수 = 회색 테두리 · 진행 중 = 진한 테두리 · 답변 완료 = 검정 채움 · 보류 = 회색 채움
export const SUGGESTION_STATUSES = [
  { value: 'RECEIVED', label: '접수', badge: 'border-line-strong bg-surface text-ink-3' },
  { value: 'IN_PROGRESS', label: '진행 중', badge: 'border-ink bg-surface text-ink' },
  { value: 'ANSWERED', label: '답변 완료', badge: 'border-inverse bg-inverse text-inverse-fg' },
  { value: 'ON_HOLD', label: '보류', badge: 'border-line bg-surface-3 text-ink-3' },
];

const labelOf = (list, value) => list.find((item) => item.value === value)?.label ?? value ?? '';

export const suggestionCategoryLabel = (value) => labelOf(SUGGESTION_CATEGORIES, value);
export const suggestionAudienceLabel = (value) => labelOf(SUGGESTION_AUDIENCES, value);
export const suggestionStatusLabel = (value) => labelOf(SUGGESTION_STATUSES, value);
export const suggestionStatusBadge = (value) =>
  SUGGESTION_STATUSES.find((item) => item.value === value)?.badge ?? 'border-line text-ink-3';

export const SUGGESTION_TITLE_MAX = 100;
export const SUGGESTION_CONTENT_MAX = 20000; // 마크다운(서식 · 이미지 주소 포함) 기준 — 서버와 같은 값
export const SUGGESTION_ANSWER_MAX = 5000;
export const SUGGESTION_NOTE_MAX = 3000;
export const SUGGESTION_NOTE_FILES_MAX = 10;
