import { create } from 'zustand';

// 익명 체크박스 기억 (PM 2026-12-05, "에브리타임 식").
// 마지막에 고른 값을 이 기기(브라우저)에 남겨 두고, 다음 새 글·새 댓글이 그 값으로 시작한다.
// 체크만이 아니라 해제도 똑같이 기억한다 — 한 번 풀면 다음부터 실명으로 시작한다.
//
//  - 글과 댓글은 따로 기억한다. 댓글만 익명으로 다는 사람의 글까지 익명으로 올라가지 않게.
//  - 수정 화면은 그 글·댓글의 원래 값을 보여야 하므로 여기 값을 읽지도 쓰지도 않는다.
//    임시저장 불러오기도 초안에 저장된 값을 따른다.
//  - 댓글은 이 스토어 값을 그대로 체크박스에 쓴다. 맨 아래 새 댓글 창과 답글 창이 함께 떠 있어도
//    한쪽에서 바꾸면 다른 쪽도 같이 바뀐다.
//  - 서버에는 두지 않는다. 다른 기기에서는 처음(해제)부터 시작한다.
const KEYS = {
  post: 'pilsaAnonymousPost',
  comment: 'pilsaAnonymousComment',
};

const read = (kind) => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(KEYS[kind]) === '1';
  } catch {
    // 저장소를 못 쓰면(시크릿 모드 등) 늘 해제로 시작
    return false;
  }
};

const useAnonymousPrefStore = create((set) => ({
  post: read('post'),
  comment: read('comment'),

  /** kind: 'post' | 'comment' */
  setPref: (kind, on) => {
    try {
      localStorage.setItem(KEYS[kind], on ? '1' : '0');
    } catch {
      // 저장 못 하면 이번 화면에서만 유지되고 다음엔 해제로 시작
    }
    set({ [kind]: Boolean(on) });
  },
}));

export default useAnonymousPrefStore;
