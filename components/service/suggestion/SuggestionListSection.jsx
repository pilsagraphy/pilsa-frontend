'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon, Paperclip, PenLine, Search } from 'lucide-react';

import { getErrorMessage } from '@/apis/auth';
import { getMySuggestions } from '@/apis/suggestion';
import AdminPageLink from '@/components/shared/AdminPageLink';
import PaginationWithEllipsis from '@/components/shared/PaginationWithEllipsis';
import SearchInput from '@/components/shared/board/boardList/SearchInput';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ROUTES } from '@/constants/routes';
import { useMinWidthMd } from '@/lib/useMinWidthMd';
import { SuggestionCategoryTag, SuggestionStatusBadge, formatSuggestionDate } from './SuggestionBadges';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const ROW_TEXT = 'text-[14px] leading-[1.6] tracking-[-0.02em] text-ink-2 lg:text-[16px]';
// 제목 뒤 아이콘 — 게시판 목록처럼 본문 이미지 → 첨부 순
function TitleIcons({ item }) {
  return (
    <>
      {item.hasImage && <ImageIcon size={16} className="shrink-0 text-ink-3" aria-label="이미지" />}
      {item.hasAttachment && <Paperclip size={16} className="shrink-0 text-ink-3" aria-label="첨부파일" />}
    </>
  );
}

// ABOUT PILSA > 건의사항 (PM 2026-12-09) — 내가 쓴 건의만 보인다. 작성자 기준이라 신분이 바뀌어도(재학생 → 동문회) 전부 나온다.
// 틀은 게시판 목록(BoardSection · PostTable · PostRowMobile)과 같다: 제목 · 검색 줄 · 표(PC) / 세로 목록(폰) ·
// 오른쪽 아래 글쓰기 버튼(PC) / 떠 있는 둥근 글쓰기 버튼(폰) · 쪽 번호.
// 내 글만 나와서 필터(분류 · 진행 상태)는 두지 않고 검색만 둔다 (PM 2026-12-09 — 필터는 관리 화면에만).
// 재학생/동문회는 쓸 때만 고른다 — 회원은 자기 글만, 관리자는 자기 신분 쪽만 보니 목록 태그로는 의미가 없다 (PM 2026-12-09)
export default function SuggestionListSection() {
  const router = useRouter();
  const isMdUp = useMinWidthMd();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const changeSearch = (value) => {
    setSearchInput(value);
    setPage(1);
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    getMySuggestions({
      page,
      size: PAGE_SIZE,
      keyword: keyword || undefined,
    })
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(getErrorMessage(err, '건의사항을 불러오지 못했습니다.')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [page, keyword]);

  const items = data?.suggestions ?? [];
  const empty = keyword ? `'${keyword}' 검색 결과가 없어요.` : '아직 쓴 건의가 없어요.';
  const message = loading && !data ? '불러오는 중입니다.' : error || (!items.length ? empty : null);
  const open = (id) => router.push(ROUTES.ABOUT_SUGGESTION(id));

  return (
    <div className="mx-auto flex w-full max-w-[1016px] flex-col bg-surface px-4 py-4 sm:px-6 sm:py-7 lg:p-10">
      <div className="my-[15px] flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-['Pretendard',sans-serif] text-[24px] font-bold leading-[1.5] tracking-[-0.02em] text-ink lg:font-semibold">
          건의사항
        </h2>
        <AdminPageLink href={ROUTES.ADMIN_SUGGESTIONS} label="건의사항 관리" />
      </div>
      <p className="text-[14px] leading-[1.6] tracking-[-0.02em] text-ink-3 lg:text-[15px]">
        동아리에 바라는 점을 남겨 주세요. 다른 회원에게는 보이지 않아요.
      </p>

      {/* PC 컨트롤 — 게시판의 '목록' 줄과 같다 (정렬은 최신순 하나라 없다) */}
      <div className="mb-4 mt-[10px] hidden gap-10 lg:flex lg:flex-row lg:items-end lg:justify-between">
        <span className="shrink-0 text-[18px] leading-[1.6] tracking-[-0.02em] text-ink">목록</span>
        <div className="min-w-[200px]">
          <SearchInput value={searchInput} onChange={changeSearch} />
        </div>
      </div>

      {/* 폰·태블릿 검색 — 게시판 모바일 검색칸과 같은 34px */}
      <div className="mb-3 mt-4 flex items-center lg:hidden">
        <div className="flex h-[34px] min-w-0 flex-1 items-center gap-2 rounded-[4px] border border-line-strong bg-surface px-[16px]">
          <input
            value={searchInput}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="검색어를 입력하세요"
            className="min-w-0 flex-1 bg-transparent text-[13px] leading-none text-ink outline-none placeholder:text-ink-3"
          />
          <Search size={18} className="shrink-0 text-ink" />
        </div>
      </div>

      {isMdUp ? (
        // PC — 게시판 목록 표와 같은 줄 높이 · 글자 · 구분선
        <div className="overflow-x-auto border-t border-ink">
          <Table className="w-full min-w-0 table-fixed lg:min-w-[600px]">
            <TableHeader>
              <TableRow className="h-12 border-b border-line-strong text-[13px] leading-[1.6] tracking-[-0.02em] text-ink-3 lg:h-14 lg:text-[16px]">
                <TableHead className="w-[104px] text-center lg:w-[120px]">진행 상태</TableHead>
                <TableHead className="min-w-0 text-left">제목</TableHead>
                <TableHead className="w-[88px] text-center lg:w-[100px]">등록일</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {message ? (
                <TableRow className={`h-12 lg:h-14 ${ROW_TEXT}`}>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    {message}
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow
                    key={item.suggestionId}
                    onClick={() => open(item.suggestionId)}
                    className={`h-12 cursor-pointer border-b border-line-strong hover:bg-muted/50 lg:h-14 ${ROW_TEXT}`}
                  >
                    <TableCell className="text-center">
                      <SuggestionStatusBadge status={item.status} />
                    </TableCell>
                    <TableCell className="min-w-0 text-left">
                      <div className="flex min-w-0 items-center gap-2">
                        <SuggestionCategoryTag category={item.category} />
                        <Link
                          href={ROUTES.ABOUT_SUGGESTION(item.suggestionId)}
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0 truncate"
                        >
                          {item.title}
                        </Link>
                        <TitleIcons item={item} />
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{formatSuggestionDate(item.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        // 폰 — 게시판 세로 목록: 윗줄 분류 칩 + 제목 (+ 오른쪽 끝 진행 상태), 아랫줄 등록일. 칩은 한 줄에만, 분류 칩은 상태 배지와 같은 크기 (PM 2026-12-09)
        <div>
          {message ? (
            <div className="border-t border-line py-8 text-center text-[14px] text-muted-foreground">{message}</div>
          ) : (
            items.map((item) => (
              <Link
                key={item.suggestionId}
                href={ROUTES.ABOUT_SUGGESTION(item.suggestionId)}
                className="flex flex-col gap-[6px] border-t border-line pb-2 pt-3 transition-colors active:bg-surface-2"
              >
                <div className="flex min-w-0 items-center gap-[10px] px-5">
                  <SuggestionCategoryTag category={item.category} />
                  <span className="flex min-w-0 flex-1 items-center gap-[6px]">
                    <span className="min-w-0 truncate text-[16px] font-medium leading-[1.6] tracking-[-0.04em] text-ink-2">
                      {item.title}
                    </span>
                    <TitleIcons item={item} />
                  </span>
                  <span className="shrink-0 pl-[8px]">
                    <SuggestionStatusBadge status={item.status} />
                  </span>
                </div>
                <div className="flex items-center gap-3 px-6 text-[13px] leading-[1.6] text-ink-3">
                  <span className="ml-auto shrink-0">{formatSuggestionDate(item.createdAt)}</span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {/* PC: 게시판의 사각형 글쓰기 버튼 */}
      <div className="mb-16 mt-6 hidden justify-end lg:mb-[120px] lg:mt-[34px] lg:flex">
        <Link href={ROUTES.ABOUT_SUGGESTION_WRITE}>
          <Button className="h-[52px] w-[200px] border bg-inverse text-[16px] text-inverse-fg">건의하기</Button>
        </Link>
      </div>

      <div className="mt-6 flex justify-center lg:mt-0">
        <PaginationWithEllipsis currentPage={page} totalPages={Math.max(1, data?.totalPages ?? 1)} onPageChange={setPage} />
      </div>

      {/* 폰·태블릿: 게시판의 떠 있는 둥근 글쓰기 버튼 (오른쪽 아래, 60px) */}
      <Link
        href={ROUTES.ABOUT_SUGGESTION_WRITE}
        aria-label="건의하기"
        className="fixed bottom-[calc(24px_+_var(--bottom-bar,0px))] right-4 z-40 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-inverse text-inverse-fg shadow-lg lg:hidden"
      >
        <PenLine size={26} strokeWidth={1.8} />
      </Link>
    </div>
  );
}
