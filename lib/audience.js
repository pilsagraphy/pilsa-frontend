// 재학생 · 동문회 나눔 규칙 (PM 2026-11-29) — 백엔드 EventAudience · NotifyTarget · CalendarLinkScope 와 같은 판정이다.
// 화면은 고를 수 있는 것만 보여 주고, 최종 판정은 서버가 한다 (못 고르는 값을 보내면 403).
//
// 일정 대상(audience)
//   STUDENT : 재학생 일정 (기존 일정 전부) — 비로그인 공개
//   ALUMNI  : 동문회 전용 — 로그인한 동문회 회원과 관리자에게만 (서버가 아예 안 내려준다)
//   MEMBER  : 전체(재학생 + 동문회) — 비로그인 공개
// 메인 달력은 '내 쪽 + 전체' 를 진하게, 다른 쪽(동문회 → 재학생 일정, 재학생 관리자 → 동문회 일정)을 흐리게 같이 그린다.
// 다른 쪽을 아예 숨기는 건 설정 > 화면 (PM 2026-12-09, lib/calendarPrefs).

export const AUDIENCE = { STUDENT: 'STUDENT', ALUMNI: 'ALUMNI', MEMBER: 'MEMBER' };

export const AUDIENCE_LABEL = {
  STUDENT: '재학생',
  ALUMNI: '동문회',
  MEMBER: '전체',
};

// 등록 폼 선택지 문구
export const AUDIENCE_OPTION_LABEL = {
  STUDENT: '재학생 일정',
  ALUMNI: '동문회 전용',
  MEMBER: '전체 (재학생 + 동문회)',
};

const isAdminLevel = (adminLevel) => Number(adminLevel) >= 1;

/** 동문회 전용 일정을 볼 수 있는가 — 동문회 회원과 관리자 */
export function canSeeAlumni(memberType, adminLevel) {
  return isAdminLevel(adminLevel) || memberType === AUDIENCE.ALUMNI;
}

/** 이 일정이 메인 달력에 기본으로 뜨는가 — 전체는 늘, 동문회 회원은 동문회 일정, 그 밖(재학생·비로그인)은 재학생 일정 */
export function isMySideSchedule(audience, memberType) {
  const value = audience ?? AUDIENCE.STUDENT;
  if (value === AUDIENCE.MEMBER) return true;
  return memberType === AUDIENCE.ALUMNI ? value === AUDIENCE.ALUMNI : value === AUDIENCE.STUDENT;
}

/**
 * 메인 달력의 '다른 쪽' 일정. 없으면 null.
 *  - 동문회 회원(관리자 포함): 재학생 일정
 *  - 재학생 관리자: 동문회 일정 (관리자는 양쪽을 다 볼 수 있다)
 *  - 일반 재학생 · 비로그인: 없음 (동문회 일정은 애초에 안 내려온다)
 * label 은 설정 > 화면의 스위치 이름이다.
 */
export function otherSideToggle(memberType, adminLevel) {
  if (memberType === AUDIENCE.ALUMNI) return { side: AUDIENCE.STUDENT, label: '달력에 재학생 일정 함께 보기' };
  if (memberType === AUDIENCE.STUDENT && isAdminLevel(adminLevel)) {
    return { side: AUDIENCE.ALUMNI, label: '달력에 동문회 일정 함께 보기' };
  }
  return null;
}

/** 이 관리자가 등록·수정·삭제할 수 있는 일정 대상 (앞이 기본값) — 레벨 3 은 셋 다 */
export function manageableAudiences(memberType, adminLevel) {
  const level = Number(adminLevel) || 0;
  if (level >= 3) return [AUDIENCE.STUDENT, AUDIENCE.ALUMNI, AUDIENCE.MEMBER];
  if (level < 1) return [];
  return memberType === AUDIENCE.ALUMNI ? [AUDIENCE.ALUMNI, AUDIENCE.MEMBER] : [AUDIENCE.STUDENT];
}

/**
 * 알림을 보낼 수 있는 쪽 — ['STUDENT'] / ['ALUMNI'] / ['STUDENT', 'ALUMNI'] (둘 다 고르면 전체).
 *  - 볼 수 없는 사람에게는 못 보낸다: visibleScope 가 STUDENT 면 재학생만, ALUMNI 면 동문회만, MEMBER 면 양쪽 후보
 *  - 레벨 1·2 는 자기 신분에게만, 레벨 3 은 후보 어디에나
 */
export function notifySides(memberType, adminLevel, visibleScope) {
  const level = Number(adminLevel) || 0;
  const studentVisible = visibleScope !== AUDIENCE.ALUMNI;
  const alumniVisible = visibleScope !== AUDIENCE.STUDENT;
  const sides = [];
  if (level >= 3) {
    if (studentVisible) sides.push(AUDIENCE.STUDENT);
    if (alumniVisible) sides.push(AUDIENCE.ALUMNI);
    return sides;
  }
  if (level < 1) return sides;
  if (memberType === AUDIENCE.STUDENT && studentVisible) sides.push(AUDIENCE.STUDENT);
  if (memberType === AUDIENCE.ALUMNI && alumniVisible) sides.push(AUDIENCE.ALUMNI);
  return sides;
}

/** 고른 쪽들(Set/배열)을 서버 값으로 — 둘 다면 MEMBER, 하나면 그것, 없으면 NONE */
export function toNotifyTarget(sides) {
  const list = Array.from(sides ?? []);
  const student = list.includes(AUDIENCE.STUDENT);
  const alumni = list.includes(AUDIENCE.ALUMNI);
  if (student && alumni) return 'MEMBER';
  if (student) return 'STUDENT';
  if (alumni) return 'ALUMNI';
  return 'NONE';
}

// 알림 체크박스 문구
export const NOTIFY_SIDE_LABEL = {
  STUDENT: '재학생',
  ALUMNI: '동문회',
};

/** 일정의 '볼 수 있는 쪽' — 동문회 전용만 동문회, 나머지(재학생·전체)는 공개라 양쪽 */
export const eventVisibleScope = (audience) => (audience === AUDIENCE.ALUMNI ? AUDIENCE.ALUMNI : AUDIENCE.MEMBER);

/** 게시판의 '볼 수 있는 쪽' — 신분 전용 게시판은 그 신분, 같이 쓰는 게시판은 양쪽 */
export const boardVisibleScope = (readScope) =>
  readScope === AUDIENCE.STUDENT || readScope === AUDIENCE.ALUMNI ? readScope : AUDIENCE.MEMBER;

/**
 * '중요' 글 알림 — 고를 수 있는 쪽 · 지금 고른 쪽 · 서버에 보낼 값.
 * picked 가 null 이면 아직 손대지 않은 것: notifyPinned(기본 켬/끔)를 따라 고를 수 있는 쪽 전부 또는 없음.
 * 신분 전용 게시판(재학생/동문회 공지게시판)은 그 신분만, 같이 쓰는 게시판은 레벨 3 만 양쪽, 레벨 1·2 는 자기 신분만.
 */
export function pinnedNotifyState(board, memberType, adminLevel, notifyPinned, picked) {
  const allowed = notifySides(memberType, adminLevel, boardVisibleScope(board?.readScope));
  const sides = Array.isArray(picked) ? picked.filter((side) => allowed.includes(side)) : notifyPinned ? allowed : [];
  return { allowed, sides, target: toNotifyTarget(sides) };
}
