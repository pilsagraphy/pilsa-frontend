'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { buildBoardListQuery } from '@/lib/boardDetail';
import useBoard from '@/hooks/useBoard';
import useBoardListStore, { listKey } from '@/stores/useBoardListStore';

import SortSelect from './SortSelect';
import CategorySelect from './CategorySelect';
import SearchInput from './SearchInput';
import BoardControlsMobile from './BoardControlsMobile';
import PostScopeFilter from '@/components/shared/board/postScope/PostScopeFilter';
import { POST_SCOPE_FILTER_ALL, getSelectablePostScopes, isPostScope } from '@/constants/postScope';
import useAuthStore from '@/stores/useAuthStore';
import PostTable from './PostTable';
import WriteButton from './WriteButton';
import PaginationWithEllipsis from '@/components/shared/PaginationWithEllipsis';
import Link from 'next/link';
import { PenLine } from 'lucide-react';

import { getBoardPosts, getBoardCategories } from '@/apis/board';
import { getErrorMessage } from '@/apis/auth';
import AppLoading from '@/components/common/AppLoading';
import { useMinWidthMd } from '@/lib/useMinWidthMd';
import { ROUTES } from '@/constants/routes';

const PAGE_SIZE = 10;

// 검색은 타이핑마다 요청하지 않고 잠깐 멈춘 뒤에 한 번만 보낸다
const SEARCH_DEBOUNCE_MS = 350;

const MESSAGE_CLASS = 'px-4 py-12 text-center text-sm text-ink-3 lg:py-20 lg:text-base';

// 새 API 정렬값: created(최신) | viewCount(조회수)
export default function BoardSection({ boardId }) {
  // 게시판 정책(플래그)·이름은 목록 API(useBoardStore)에서 가져온다
  const { board, boards, error: boardError } = useBoard(boardId);
  const title = board?.boardName ?? '';
  const categoryMode = Boolean(board?.categoryMode);
  const canWrite = Boolean(board?.canWrite);
  // 글별 공개 범위(전체 공개 / 재학생 전용 / 동문회 전용)를 쓰는 게시판만 필터를 보여 준다.
  // 선택지는 내가 볼 수 있는 범위까지만 — 일반 회원은 전체 공개 + 자기 신분, 관리자는 전부
  const allowPostScope = Boolean(board?.allowPostScope);
  const memberType = useAuthStore((s) => s.memberType);
  const adminLevel = useAuthStore((s) => s.adminLevel);
  const filterScopes = allowPostScope ? getSelectablePostScopes({ memberType, adminLevel }) : [];

  // 목록 상태는 주소(쿼리)에서 읽어와 시작한다 —
  // 글을 보고 돌아왔을 때 페이지·검색어가 그대로 복원되고, 목록 주소를 공유할 수도 있다.
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [currentPage, setCurrentPage] = useState(() => {
    const page = Number(searchParams.get('page'));
    return Number.isFinite(page) && page > 0 ? page : 1;
  });
  const [sortOrder, setSortOrder] = useState(() => searchParams.get('sort') || 'created');
  // searchInput = 입력창에 보이는 값, searchKeyword = 실제로 조회에 쓰는 값(디바운스 후)
  const [searchInput, setSearchInput] = useState(() => searchParams.get('keyword') || '');
  const [searchKeyword, setSearchKeyword] = useState(() => searchParams.get('keyword') || '');
  const [category, setCategory] = useState(() => searchParams.get('categoryId') || 'all'); // 'all' | String(categoryId)
  const [scopeFilter, setScopeFilter] = useState(() => {
    const value = searchParams.get('readScope');
    return isPostScope(value) ? value : POST_SCOPE_FILTER_ALL;
  });
  // 서버로 보낼 값 — 공개 범위를 안 쓰는 게시판이거나 '전체'면 비운다
  const readScopeParam = allowPostScope && scopeFilter !== POST_SCOPE_FILTER_ALL ? scopeFilter : '';

  // 글을 보고 뒤로 돌아왔을 때 쓸 캐시 — 같은 조건(게시판·페이지·정렬·검색·카테고리)의 직전 결과와 스크롤 위치.
  // 첫 페인트부터 행을 그려야 브라우저 스크롤 복원이 먹는다 (빈 목록이면 문서가 짧아 0 으로 잘린다).
  const cacheKey = listKey(boardId, {
    page: currentPage,
    sort: sortOrder,
    keyword: searchKeyword.trim(),
    categoryId: category,
    readScope: readScopeParam,
  });
  const cached = useBoardListStore((s) => s.entries[cacheKey]);
  const rememberList = useBoardListStore((s) => s.remember);
  const rememberScroll = useBoardListStore((s) => s.rememberScroll);

  const [posts, setPosts] = useState(() => cached?.posts ?? []);
  const [totalPages, setTotalPages] = useState(() => cached?.totalPages ?? 1);

  // 폰에서는 정렬 셀렉트를 짧은 라벨로 (dev 머지 때 이 훅이 빠져 게시판 목록이 통째로 죽었다 — 2026-09-20)
  const isMdUp = useMinWidthMd();
  const [categories, setCategories] = useState([]);

  // 첫 조회가 끝나기 전에 '등록된 게시글이 없습니다.' 가 스치지 않도록 true 로 시작한다 (캐시가 있으면 그걸 보여 준다)
  const [loading, setLoading] = useState(() => !cached);
  const [errorMessage, setErrorMessage] = useState('');

  // 떠날 때(상세로 이동 = 언마운트) 스크롤 위치를 적어 둔다.
  // useEffect 의 정리는 페인트 뒤에 돌아서, 그때는 Next 가 새 화면을 그리며 이미 맨 위로 올린 뒤라 0 이 적혔다
  // ("여전히 맨 위로 간다" 제보, 10/10). useLayoutEffect 의 정리는 새 화면이 그려지기 전(커밋 중)에 돌아 값이 살아 있다
  useLayoutEffect(() => {
    return () => rememberScroll(cacheKey, window.scrollY);
  }, [cacheKey, rememberScroll]);

  // 돌아왔을 때 적어 둔 위치로 — 행이 그려진 뒤 페인트 전에 한 번만 (useEffect 면 맨 위가 한 프레임 비친다)
  const restoredRef = useRef(false);
  useLayoutEffect(() => {
    if (restoredRef.current || !posts.length) return;
    restoredRef.current = true;
    const y = cached?.scrollY ?? 0;
    if (y > 0) window.scrollTo(0, y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts.length]);

  const handleSortChange = (value) => {
    setSortOrder(value);
    setCurrentPage(1);
  };

  const handleSearchChange = (value) => {
    setSearchInput(value);
  };

  // 입력이 멈춘 뒤에만 조회 키워드를 갱신한다 (타이핑 한 글자마다 요청하지 않도록)
  useEffect(() => {
    const timer = setTimeout(() => setSearchKeyword(searchInput), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // 검색어가 바뀌면 첫 페이지부터 다시 본다.
  // 첫 렌더는 건너뛴다 — 주소에서 읽어온 페이지 번호를 1로 덮어써 버리기 때문이다.
  const isFirstKeywordRun = useRef(true);
  useEffect(() => {
    if (isFirstKeywordRun.current) {
      isFirstKeywordRun.current = false;
      return;
    }
    setCurrentPage(1);
  }, [searchKeyword]);

  // 목록 상태를 주소에 반영한다.
  // 기본값은 주소에 넣지 않아 주소가 깔끔하게 유지되고, replace 라서 뒤로가기 기록도 쌓이지 않는다.
  const listQuery = buildBoardListQuery({
    page: currentPage > 1 ? currentPage : '',
    sort: sortOrder !== 'created' ? sortOrder : '',
    keyword: searchKeyword.trim(),
    categoryId: category !== 'all' ? category : '',
    readScope: readScopeParam,
  });

  useEffect(() => {
    router.replace(listQuery ? `${pathname}?${listQuery}` : pathname, { scroll: false });
  }, [listQuery, pathname, router]);

  const handleCategoryChange = (value) => {
    setCategory(value);
    setCurrentPage(1);
  };

  const handleScopeFilterChange = (value) => {
    setScopeFilter(value);
    setCurrentPage(1);
  };

  // 카테고리 목록 (카테고리를 쓰는 게시판만)
  useEffect(() => {
    if (!boardId || !categoryMode) {
      setCategories([]);
      return;
    }

    let isIgnore = false;
    const fetchCategories = async () => {
      try {
        const data = await getBoardCategories(boardId);
        if (isIgnore) return;
        setCategories(Array.isArray(data) ? data : []);
      } catch (e) {
        if (isIgnore) return;
        setCategories([]);
        console.error('카테고리 조회 실패', e);
      }
    };

    fetchCategories();
    return () => {
      isIgnore = true;
    };
  }, [boardId, categoryMode]);

  // 게시글 목록
  useEffect(() => {
    if (!boardId) return;

    const categoryId = category !== 'all' ? Number(category) : undefined;

    let isIgnore = false; // 레이스 컨디션 방지 플래그

    const fetchPosts = async () => {
      try {
        // 캐시로 이미 그려져 있으면 로딩 줄로 바꾸지 않고 뒤에서 조용히 갱신한다 (뒤로가기 복귀)
        const key = listKey(boardId, {
          page: currentPage,
          sort: sortOrder,
          keyword: searchKeyword.trim(),
          categoryId: category,
          readScope: readScopeParam,
        });
        if (!useBoardListStore.getState().entries[key]) setLoading(true);
        setErrorMessage('');

        const params = {
          page: currentPage,
          size: PAGE_SIZE,
          sort: sortOrder,
          ...(searchKeyword.trim() ? { keyword: searchKeyword.trim() } : {}),
          ...(categoryId !== undefined ? { categoryId } : {}),
          ...(readScopeParam ? { readScope: readScopeParam } : {}),
        };

        const data = await getBoardPosts(boardId, params);
        if (isIgnore) return;

        const nextPosts = Array.isArray(data?.posts) ? data.posts : [];
        const nextTotal = Math.max(1, Number(data?.totalPages) || 1);
        setPosts(nextPosts);
        setTotalPages(nextTotal);
        rememberList(key, { posts: nextPosts, totalPages: nextTotal });
      } catch (error) {
        if (isIgnore) return;
        // 비로그인 때 '공지게시판'(재학생 쪽)을 누르고 동문회 회원으로 로그인해 돌아오면 403 과 함께
        // 같은 이름으로 보이는 내 쪽 게시판 번호가 온다 — 그쪽으로 옮겨 준다 (PM 2026-11-29)
        const redirectBoardId = error?.response?.status === 403 ? error.response.data?.redirectBoardId : null;
        if (redirectBoardId) {
          router.replace(ROUTES.BOARD(redirectBoardId));
          return;
        }
        setPosts([]);
        setTotalPages(1);
        setErrorMessage(getErrorMessage(error, '게시글을 불러오지 못했습니다.'));
      } finally {
        if (!isIgnore) setLoading(false);
      }
    };

    fetchPosts();

    return () => {
      isIgnore = true;
    };
  }, [boardId, currentPage, sortOrder, searchKeyword, category, readScopeParam, rememberList, router]);

  // 게시판 정책(플래그)이 확정되기 전에 화면을 그리면
  // 제목이 비고 글쓰기 버튼·카테고리·댓글 열이 '없는 게시판'처럼 보인다.
  if (boardError) {
    return <div className={MESSAGE_CLASS}>{boardError}</div>;
  }

  if (!boards) {
    return <AppLoading />;
  }

  if (!board) {
    return <div className={MESSAGE_CLASS}>존재하지 않는 게시판입니다.</div>;
  }

  return (
    <div className="mx-auto flex w-full max-w-[1016px] flex-col bg-surface px-4 py-4 sm:px-6 sm:py-7 lg:p-10">
      <h2 className="font-['Pretendard',sans-serif] text-[24px] font-bold leading-[1.5] tracking-[-0.02em] my-[15px] text-ink lg:font-semibold">
        {title}
      </h2>

      {/* 데스크톱 컨트롤 (기존) */}
      <div className="mb-4 mt-[10px] hidden gap-10 lg:flex lg:flex-row lg:items-end lg:justify-between">
        <span className="shrink-0 text-[18px] leading-[1.6] tracking-[-0.02em] text-ink">
          목록
        </span>

        {/* 모바일에서도 정렬·카테고리·검색을 한 줄에 둔다 — 셀렉트는 고정폭, 검색창이 남는 폭을 채운다 */}
        <div className="flex min-w-0 flex-row items-stretch gap-2 sm:flex-wrap sm:justify-end">
          <div className="w-[96px] shrink-0 sm:w-auto">
            <SortSelect value={sortOrder} onValueChange={handleSortChange} compactSort={!isMdUp} />
          </div>

          {categoryMode && (
            <div className="w-[96px] shrink-0 sm:w-auto">
              <CategorySelect
                categories={categories}
                value={category}
                onValueChange={handleCategoryChange}
              />
            </div>
          )}

          {allowPostScope && (
            <div className="w-[96px] shrink-0 sm:w-auto">
              <PostScopeFilter value={scopeFilter} onValueChange={handleScopeFilterChange} scopes={filterScopes} />
            </div>
          )}

          <div className="mb-[5px] min-w-0 flex-1 sm:min-w-[200px] lg:mb-0">
            <SearchInput value={searchInput} onChange={handleSearchChange} />
          </div>
        </div>
      </div>

      {/* 모바일 컨트롤 (피그마: 정렬·카테고리 버튼 + 검색, 한 줄) */}
      <div className="mb-3 mt-2 lg:hidden">
        <BoardControlsMobile
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          categoryMode={categoryMode}
          categories={categories}
          category={category}
          onCategoryChange={handleCategoryChange}
          searchInput={searchInput}
          onSearchChange={handleSearchChange}
        />
        {/* 공개 범위 필터 — 컨트롤 줄에 드롭다운을 하나 더 끼우면 검색창이 너무 좁아져서 아랫줄에 칩으로 둔다 */}
        {allowPostScope && (
          <div className="mt-[10px]">
            <PostScopeFilter
              variant="chips"
              value={scopeFilter}
              onValueChange={handleScopeFilterChange}
              scopes={filterScopes}
            />
          </div>
        )}
      </div>

      <PostTable
        posts={posts}
        boardId={boardId}
        board={board}
        listQuery={listQuery}
        loading={loading}
        errorMessage={errorMessage}
      />

      {/* 데스크톱: 기존 사각형 글쓰기 버튼 */}
      <div className="mb-16 mt-6 hidden justify-end lg:mb-[120px] lg:mt-[34px] lg:flex">
        <WriteButton boardId={boardId} canWrite={canWrite} />
      </div>

      <div className="mt-6 flex justify-center lg:mt-0">
        <PaginationWithEllipsis
          currentPage={currentPage}
          totalPages={Math.max(1, totalPages)}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* 모바일: 플로팅 글쓰기 버튼 (우측 하단, 60px 원형). 권한 있을 때만 노출 */}
      {canWrite && (
        <Link
          href={ROUTES.BOARD_WRITE(boardId)}
          aria-label="글 작성하기"
          className="fixed bottom-[calc(24px_+_var(--bottom-bar,0px))] right-4 z-40 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-inverse text-inverse-fg shadow-lg lg:hidden"
        >
          <PenLine size={26} strokeWidth={1.8} />
        </Link>
      )}
    </div>
  );
}
