// 투표 공통 (PM 2026-12-09) — 게시글 글쓰기·수정·임시저장, 의견란이 같이 쓴다.
//  - 하나만/여러 개 고르기, 익명/공개는 투표를 만드는 사람이 정한다
//  - 결과는 마감 전에도 보이고, 마감 전까지 표를 바꿀 수 있다. 마감은 만든 사람(글쓴이)만
// 한도는 서버(PollService)와 같은 값이다 — 서버가 최종 판정하고, 여기서는 보내기 전에 미리 알려 주기만 한다.

export const POLL_QUESTION_MAX = 100;
export const POLL_OPTION_MAX = 100;
export const POLL_OPTIONS_MIN = 2;
export const POLL_OPTIONS_MAX = 10;

// 편집용 빈 투표 — 선택지 칸은 처음부터 두 개
export function emptyPoll() {
  return { question: '', options: ['', ''], allowMultiple: false, isAnonymous: false, allowAddOption: false };
}

// 서버 응답(PollResponse) 또는 초안의 poll → 편집용 모양
export function toEditablePoll(poll) {
  if (!poll) return null;
  const options = Array.isArray(poll.options) ? poll.options.map((o) => (typeof o === 'string' ? o : (o?.label ?? ''))) : [];
  while (options.length < POLL_OPTIONS_MIN) options.push('');
  return {
    question: poll.question ?? '',
    options,
    allowMultiple: Boolean(poll.allowMultiple),
    isAnonymous: Boolean(poll.isAnonymous),
    allowAddOption: Boolean(poll.allowAddOption),
  };
}

// 보내기 전 다듬기 — 앞뒤 공백을 걷고 빈 선택지는 뺀다 (서버도 같은 일을 한다)
export function normalizePoll(poll) {
  if (!poll) return null;
  return {
    question: (poll.question ?? '').trim(),
    options: (poll.options ?? []).map((o) => (o ?? '').trim()).filter(Boolean),
    allowMultiple: Boolean(poll.allowMultiple),
    isAnonymous: Boolean(poll.isAnonymous),
    allowAddOption: Boolean(poll.allowAddOption),
  };
}

// 문제가 있으면 사용자에게 보일 문장, 없으면 null
export function validatePoll(poll) {
  const p = normalizePoll(poll);
  if (!p) return null;
  if (!p.question) return '투표 제목을 입력해 주세요.';
  if (p.question.length > POLL_QUESTION_MAX) return `투표 제목은 ${POLL_QUESTION_MAX}자까지 쓸 수 있어요.`;
  if (p.options.length < POLL_OPTIONS_MIN) return `선택지를 ${POLL_OPTIONS_MIN}개 이상 넣어 주세요.`;
  if (p.options.length > POLL_OPTIONS_MAX) return `선택지는 ${POLL_OPTIONS_MAX}개까지 넣을 수 있어요.`;
  if (p.options.some((o) => o.length > POLL_OPTION_MAX)) return `선택지는 ${POLL_OPTION_MAX}자까지 쓸 수 있어요.`;
  const seen = new Set();
  for (const o of p.options) {
    const key = o.toLowerCase();
    if (seen.has(key)) return `같은 선택지가 두 번 있어요. (${o})`;
    seen.add(key);
  }
  return null;
}

// 게시글 등록·수정(multipart) — 서버의 BoardRequest.poll 로 묶이는 키 이름
export function appendPollToFormData(formData, poll) {
  const p = normalizePoll(poll);
  if (!p) return;
  formData.append('poll.question', p.question);
  p.options.forEach((label, i) => formData.append(`poll.options[${i}]`, label));
  formData.append('poll.allowMultiple', String(p.allowMultiple));
  formData.append('poll.isAnonymous', String(p.isAnonymous));
  formData.append('poll.allowAddOption', String(p.allowAddOption));
}

// 임시저장 지문용 — 작성 중인 그대로(빈 칸 포함) 비교한다
export function pollSignature(poll) {
  if (!poll) return null;
  return {
    question: poll.question ?? '',
    options: [...(poll.options ?? [])],
    allowMultiple: Boolean(poll.allowMultiple),
    isAnonymous: Boolean(poll.isAnonymous),
    allowAddOption: Boolean(poll.allowAddOption),
  };
}

// 결과 막대 비율 — 여러 개 고르기도 '참여한 사람' 기준으로 나눈다 (합이 100% 를 넘을 수 있다)
export function optionPercent(option, voterCount) {
  if (!voterCount) return 0;
  return Math.round(((option?.voteCount ?? 0) / voterCount) * 100);
}

// 의견란 검색이 투표 글자까지 훑도록
export function pollSearchText(poll) {
  if (!poll) return '';
  return [poll.question, ...(poll.options ?? []).map((o) => (typeof o === 'string' ? o : o?.label))].filter(Boolean).join(' ');
}
