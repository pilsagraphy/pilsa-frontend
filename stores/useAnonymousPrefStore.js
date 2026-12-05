import { create } from 'zustand';

// 익명 체크 기억 (PM 2026-12-05, "에브리타임 식").
// 마지막에 고른 값을 이 기기(브라우저)에 남겨 두고, 다음 새 글·새 댓글·답글이 그 값으로 시작한다.
// 체크만이 아니라 해제도 똑같이 기억한다 — 한 번 풀면 다음부터 실명으로 시작한다.
//
//  - 글과 댓글이 **한 값**을 같이 쓴다. 댓글에서 익명을 켜면 글쓰기도 익명으로, 글쓰기에서 끄면 댓글도 실명으로 시작한다
//    (PM 2026-12-05 같은 날 수정 — 처음엔 글·댓글을 따로 기억했더니 "댓글에서 켠 게 글쓰기에선 왜 안 남냐"는 피드백).
//  - 수정 화면은 그 글·댓글의 원래 값을 보여야 하므로 여기 값을 읽지도 쓰지도 않는다.
//    임시저장 불러오기도 초안에 저장된 값을 따른다.
//  - 댓글은 이 스토어 값을 그대로 체크박스에 쓴다. 맨 아래 새 댓글 창과 답글 창이 함께 떠 있어도
//    한쪽에서 바꾸면 다른 쪽도 같이 바뀐다.
//  - 서버에는 두지 않는다. 다른 기기에서는 처음(해제)부터 시작한다.
const KEY = 'pilsaAnonymous';
// 따로 기억하던 첫 배포(#326) 때의 칸. 새 칸이 비어 있을 때만 한 번 읽어 이어받는다 — 댓글 쪽을 먼저 본다
const LEGACY_KEYS = ['pilsaAnonymousComment', 'pilsaAnonymousPost'];

const read = () => {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return saved === '1';
    for (const legacy of LEGACY_KEYS) {
      const old = localStorage.getItem(legacy);
      if (old !== null) return old === '1';
    }
  } catch {
    // 저장소를 못 쓰면(시크릿 모드 등) 늘 해제로 시작
  }
  return false;
};

const useAnonymousPrefStore = create((set) => ({
  anonymous: read(),

  setAnonymous: (on) => {
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      // 저장 못 하면 이번 화면에서만 유지되고 다음엔 해제로 시작
    }
    set({ anonymous: Boolean(on) });
  },
}));

export default useAnonymousPrefStore;
