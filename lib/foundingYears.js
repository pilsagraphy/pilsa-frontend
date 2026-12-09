// 본문 자리표시자 {{창립연차}} — 글 속 "지난 N년의 역사" 같은 숫자를 해마다 손으로 고치지 않게 한다 (PM 2026-12-09).
//
// 동아리는 2021년 3월 24일에 시작했다. 창립한 해를 1년째로 세고 매년 3월 24일에 1씩 오른다
// (2026-01-19 → 5, 2026-12-09 → 6, 2027-03-24 → 7). 동문회 노션 원문이 2026년 1월에 '5년'이라 쓴 것과 같은 셈이다.
//
// 날짜는 한국 시간으로 센다 — 서버 렌더(UTC 일 수 있다)와 브라우저가 같은 값을 내야
// 3월 24일 새벽에 서버 HTML 과 화면 숫자가 어긋나지 않는다.
export const FOUNDED_ON = { year: 2021, month: 3, day: 24 };

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function foundingYearCount(now = new Date()) {
  const kst = new Date(now.getTime() + KST_OFFSET_MS);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const anniversaryPassed = month > FOUNDED_ON.month || (month === FOUNDED_ON.month && day >= FOUNDED_ON.day);
  return year - FOUNDED_ON.year + (anniversaryPassed ? 1 : 0);
}

// 본문의 {{창립연차}} 를 지금 연차 숫자로 바꾼다. 저장된 본문은 그대로 두고 화면에 그릴 때만 바꾼다 —
// 수정 화면에 자리표시자가 남아 있어야 고쳐 저장해도 다음 해에 계속 바뀐다.
const FOUNDING_YEARS_TOKEN = /\{\{\s*창립연차\s*\}\}/g;

export function fillFoundingYears(content) {
  if (!content || !content.includes('{{')) return content;
  return content.replace(FOUNDING_YEARS_TOKEN, String(foundingYearCount()));
}
