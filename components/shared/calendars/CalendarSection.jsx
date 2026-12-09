'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  addDays,
  format,
  isSameMonth,
  isWithinInterval,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import MonthlyScheduleList from '@/components/shared/calendars/MonthlyScheduleList';
import ScheduleDetail from '@/components/shared/calendars/ScheduleDetail';
import CalendarSubscribeButton from '@/components/shared/calendars/CalendarSubscribeButton';
import AddSingleEventDialog from '@/components/shared/calendars/AddSingleEventDialog';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getEvent, getEventList } from '@/apis/event';
import { CALENDAR_COLUMN_MAX_W } from '@/components/shared/calendars/calendarLayout';
import ScheduleActionMenu from '@/components/service/adminCalendar/ScheduleActionMenu';
import useAuthStore from '@/stores/useAuthStore';
import { ROUTES } from '@/constants/routes';
import { AUDIENCE_LABEL, isMySideSchedule, otherSideToggle } from '@/lib/audience';
import { readShowOther } from '@/lib/calendarPrefs';
import { handleSingleAddReturn, readSingleAddReturn } from '@/lib/singleEventAdd';

function isDateIncludedInSchedule(date, schedule) {
  return isWithinInterval(startOfDay(date), {
    start: startOfDay(parseISO(schedule.startDate)),
    end: startOfDay(parseISO(schedule.endDate)),
  });
}

// 처음 보여 줄 일정 — 그 달의 첫 일정이 아니라 **오늘 기준 가장 가까운 다음 일정**(오늘 진행 중인 것 포함).
// 24일에 22일 일정과 29~30일 일정이 있으면 29~30일 것을 편다 (PM, 2026-09-24).
// 오늘 이후 일정이 없으면 **가장 최근에 지난 일정**(끝난 날이 오늘에 가장 가까운 것). 예전엔 그 달의 첫 일정이라
// 10일에 1일·8일 일정이 있으면 1일 것이 열렸다 — "가장 가까운 일정이 1일이냐" (PM, 10/10). 지난 달은 자연히 마지막 일정.
// 달력 · 메인 · 관리자 홈이 전부 이 컴포넌트를 쓰므로 여기 한 곳이면 된다.
function pickDefaultScheduleId(schedules) {
  const today = startOfDay(new Date());
  const startOf = (schedule) => startOfDay(parseISO(schedule.startDate)).getTime();
  const endOf = (schedule) => startOfDay(parseISO(schedule.endDate)).getTime();
  const upcoming = schedules
    .filter((schedule) => endOf(schedule) >= today.getTime())
    .sort((a, b) => startOf(a) - startOf(b) || endOf(a) - endOf(b));
  if (upcoming[0]) return upcoming[0].scheduleId;
  const latestPast = [...schedules].sort((a, b) => endOf(b) - endOf(a) || startOf(b) - startOf(a));
  return latestPast[0].scheduleId;
}

// 한 칸에 그려지는 막대는 '고른 일정'(ACTIVE) 아니면 '그 외 일정들'(OTHER) 중 하나다.
//
// 일정이 같은 날에 겹칠 때는 고른 일정만 보인다(= 겹치는 날의 나머지 일정은 가려진다).
// 디자인 확정 사항이다. 한 칸에 막대를 여러 줄로 겹쳐 그리는 방식은 다음 기수에서 검토한다.
// CSS 선언 순서에 기대지 않도록 두 층을 여기서 상호 배타로 갈라 둔다.
const LAYER_ACTIVE = 'active';
const LAYER_OTHER = 'other';

// onDateDoubleClick: 달력 날짜를 더블클릭했을 때. (관리자 화면의 '그 날짜로 일정 추가')
// onUserSelect: 사용자가 볼 일정을 바꿨을 때 — 달력 날짜 클릭 · 목록 카드 클릭 · 오늘.
//               고른 날짜(Date, 선택을 풀면 undefined)를 넘긴다. 관리자 화면이 열려 있던 추가 · 수정 폼을 닫고
//               그 날짜를 '일정 추가'의 초깃값으로 쓴다 (테스터 요청: 누른 날짜가 자동 입력, 2026-10-05).
// scheduleListAction: '월별 일정' 라벨 오른쪽에 놓을 버튼 (관리자 화면의 '일정 추가')
// renderScheduleAction: 월별 일정 카드 오른쪽에 놓을 조작 버튼 (관리자 화면의 ⋮ 메뉴)
// renderDetail: 목록 아래에 그릴 내용. 기본은 읽기용 일정 상세다.
//               관리자 화면은 '일정 수정' 폼으로 갈아끼우려고 열어 뒀다.
// refreshKey: 값이 바뀌면 지금 보고 있는 달을 다시 조회한다. (관리자 화면의 등록 · 수정 · 삭제)
// focusDate: refreshKey와 함께 'yyyy-MM-dd'를 주면 그 날짜의 달로 옮겨서 조회한다.
//            ※ response를 함께 넘기면 조회 자체를 안 하므로 둘 다 무시된다 (아래 early return)
export default function CalendarSection({
  response,
  renderScheduleAction,
  renderDetail,
  scrollableScheduleList = true,
  scheduleListVisibleCount = null,
  scheduleListAction = null,
  onDateDoubleClick,
  onUserSelect,
  refreshKey = 0,
  focusDate = null,
  // 관리자 화면에서는 끈다 — 운영진이 관리 화면에서 자기 캘린더를 구독할 일이 없다
  showSubscribe = true,
  // 제목을 누르면 갈 곳 (관리자 홈 → 일정 달력 관리). 없으면 그냥 글자
  titleHref = null,
  // 내 쪽(재학생/동문회) 일정 + 전체 일정은 진하게, 다른 쪽은 흐리게(달력 점 · 점선 카드) 같이 보인다 (PM 2026-12-09).
  // 다른 쪽을 아예 숨기는 건 설정 > 화면. 관리자 달력 관리 화면은 끈다 — 관리하는 화면이라 전부 똑같이 보여야 한다
  audienceFilter = true,
}) {
  const [currentMonth, setCurrentMonth] = React.useState(new Date());
  const [apiResponse, setApiResponse] = React.useState(response ?? null);
  const [isLoading, setIsLoading] = React.useState(!response);
  const [hasFetchError, setHasFetchError] = React.useState(false);

  const [selectedDate, setSelectedDate] = React.useState(undefined);
  const [selectedScheduleId, setSelectedScheduleId] = React.useState(null);
  // '이 일정만 담기' 대상 (null 이면 닫힘)
  const [addTarget, setAddTarget] = React.useState(null);

  // 로그인 상태 — 동문회 전용 일정은 토큰이 있어야 내려오므로, 세션 복원·로그인·로그아웃 뒤에 다시 불러야 한다
  const memberType = useAuthStore((s) => s.memberType);
  const adminLevel = useAuthStore((s) => s.adminLevel);
  const userId = useAuthStore((s) => s.user?.userId ?? null);
  const authKey = `${userId ?? ''}|${memberType ?? ''}|${adminLevel ?? 0}`;

  // 다른 쪽 = 재학생 일정(동문회 회원) · 동문회 일정(재학생 관리자). 일반 재학생·비로그인은 없다
  const otherSide = audienceFilter ? otherSideToggle(memberType, adminLevel) : null;
  // 흐리게 같이 보일지 — 기본 켬, 설정 > 화면에서 끈다 (lib/calendarPrefs)
  const [showOther, setShowOther] = React.useState(true);
  // 설정에서 껐어도 알림으로 다른 쪽 일정에 들어오면 이번만 보인다 (기억하지 않는다)
  const [revealOther, setRevealOther] = React.useState(false);
  React.useEffect(() => {
    setShowOther(readShowOther(userId));
  }, [userId]);

  // '이 일정만 담기'(네이버·카카오)로 연동하고 돌아왔으면 그 일정을 넣는다 (PM 2026-12-09).
  // 쿼리는 처음 그릴 때 읽어 지우고, 넣기는 로그인이 복원된 뒤(userId) 한 번만 한다
  const singleAddRef = React.useRef(undefined);
  React.useEffect(() => {
    if (singleAddRef.current === undefined) singleAddRef.current = readSingleAddReturn();
    if (!singleAddRef.current || !userId) return;
    const pending = singleAddRef.current;
    singleAddRef.current = null;
    handleSingleAddReturn(pending);
  }, [userId]);

  // 조회 단위는 'yyyy-MM'이므로 이걸 기준으로 삼는다.
  // currentMonth(Date)를 그대로 쓰면 같은 달 안에서 날짜만 바뀌어도 재조회가 돌아,
  // 목록이 잠깐 비는 사이 아래 자동 선택 로직이 고른 일정을 첫 번째로 되돌려 놓는다.
  const currentYearMonth = format(currentMonth, 'yyyy-MM');

  // 저장한 일정이 다른 달이면 달력을 그 달로 옮긴다. 재조회는 늘 화면에 떠 있는 달 기준이라,
  // 9월을 보면서 12월 일정을 등록하면 성공했는데도 목록이 그대로여서 실패로 읽힌다.
  // 달이 실제로 바뀌면 아래 조회 effect가 한 번 더 도는데, 먼저 돈 쪽은 cleanup으로 버려진다.
  // (삭제는 옮길 이유가 없어 부모가 focusDate 없이 refreshKey만 올린다)
  React.useEffect(() => {
    if (!focusDate) return;

    const focused = parseISO(focusDate);
    if (Number.isNaN(focused.getTime())) return;

    setCurrentMonth((prev) => (isSameMonth(prev, focused) ? prev : focused));
  }, [focusDate, refreshKey]);

  React.useEffect(() => {
    // response prop이 들어오면 그 값을 그대로 쓰고 조회하지 않는다.
    // (목 데이터로 화면을 확인할 때 사용 — 조회가 돌면 prop이 덮어써져 무의미해진다)
    if (response) {
      setApiResponse(response);
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const fetchSchedules = async () => {
      setIsLoading(true);
      setHasFetchError(false);

      try {
        const result = await getEventList(currentYearMonth, currentYearMonth);

        if (!isMounted) return;
        setApiResponse(result);
      } catch (error) {
        console.error('일정 목록 조회 실패:', error);

        if (!isMounted) return;
        // 지난 조회 결과를 남겨 두면 달력에는 이전 달 막대가, 목록에는 실패 문구가
        // 같이 뜬다. 실패한 달은 통째로 비우고 실패 문구만 보여준다.
        setApiResponse(null);
        setHasFetchError(true);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchSchedules();

    return () => {
      isMounted = false;
    };
  }, [currentYearMonth, response, refreshKey, authKey]);

  // 조회에 실패하면 목 데이터로 메꾸지 않는다. 성공한 화면과 구분이 안 되기 때문에
  // 목록이 실패 문구를 그린다. (hasFetchError → MonthlyScheduleList)
  const data = apiResponse;

  // ?? [] 를 그대로 두면 렌더마다 새 배열이 되어 아래 useEffect가 매번 다시 돈다.
  // 달력 막대 · 오늘 일정 · 월별 일정이 전부 이 목록을 쓴다. 다른 쪽 일정은 설정에서 끄지 않았으면 같이 들어온다
  const includeOther = showOther || revealOther;
  const schedules = React.useMemo(() => {
    const all = data?.data ?? [];
    if (!audienceFilter) return all;
    return all.filter((schedule) => includeOther || isMySideSchedule(schedule.audience, memberType));
  }, [data, audienceFilter, includeOther, memberType]);
  // 다른 쪽 일정 — 달력에는 막대 대신 날짜 밑 점, 목록에는 점선 카드 + 꼬리표로 흐리게 그린다 (PM 2026-12-09).
  // 회색 막대(내 쪽 일정)와 색이 아니라 모양으로 갈라서, 켜 둬도 내 일정이 먼저 보인다
  const isFaintSchedule = React.useCallback(
    (schedule) => Boolean(otherSide) && !isMySideSchedule(schedule.audience, memberType),
    [otherSide, memberType]
  );
  const mainSchedules = React.useMemo(
    () => schedules.filter((schedule) => !isFaintSchedule(schedule)),
    [schedules, isFaintSchedule]
  );
  // 대상 꼬리표 — 관리자는 모든 카드에. 그 밖에는 흐린(다른 쪽) 카드에만 붙는다 (MonthlyScheduleItem)
  const showAudience = adminLevel >= 1;

  React.useEffect(() => {
    // 불러오는 중에는 목록이 잠깐 비므로 선택을 건드리지 않는다.
    if (isLoading) return;

    if (!schedules.length) {
      setSelectedScheduleId(null);
      return;
    }

    // 목록에 없는 일정이 선택돼 있을 때만(처음 · 달을 옮겼을 때) 오늘 기준 다음 일정으로 맞춘다.
    // 처음 펼치는 일정은 내 쪽 일정에서만 고른다 — 흐린 일정이 진한 테두리로 먼저 뜨면 주객이 바뀐다
    setSelectedScheduleId((prev) => {
      const exists = schedules.some((schedule) => schedule.scheduleId === prev);
      if (exists) return prev;
      return mainSchedules.length ? pickDefaultScheduleId(mainSchedules) : null;
    });
  }, [schedules, mainSchedules, isLoading]);

  // 고른 일정은 달력에서 진한 막대로, 나머지는 연한 막대로 표시하고 아래에 상세를 펼친다.
  const selectedSchedule =
    schedules.find((schedule) => schedule.scheduleId === selectedScheduleId) ?? null;

  // 날짜를 누르거나 '오늘'일 때 펼칠 일정 — 내 쪽 일정을 먼저, 그날 다른 쪽 일정뿐이면 그걸
  const findScheduleOn = (date) =>
    mainSchedules.find((schedule) => isDateIncludedInSchedule(date, schedule)) ??
    schedules.find((schedule) => isDateIncludedInSchedule(date, schedule));

  // 그 날 칸에 어떤 막대가 그려지는지 판정한다. 일정이 없으면 null.
  // 고른 일정은 다른 쪽 일정이어도 진한 테두리 막대, 나머지 막대는 내 쪽 일정만 (다른 쪽은 점 — scheduleFaint)
  const layerOfDate = (date) => {
    if (selectedSchedule && isDateIncludedInSchedule(date, selectedSchedule)) return LAYER_ACTIVE;

    const inOther = mainSchedules.some(
      (schedule) =>
        schedule.scheduleId !== selectedScheduleId && isDateIncludedInSchedule(date, schedule)
    );

    return inOther ? LAYER_OTHER : null;
  };

  // 막대의 양 끝만 둥글게 하려고 시작 · 끝 칸을 구한다.
  // 일정별로 따로 보면 'A의 중간이면서 B의 시작'인 칸에서 라운딩이 어긋나므로,
  // 실제로 칠해지는 막대(층)를 기준으로 "어제/내일이 같은 층인가"만 본다.
  const scheduleModifiers = {
    scheduleDay: (date) => layerOfDate(date) === LAYER_OTHER,
    scheduleActive: (date) => layerOfDate(date) === LAYER_ACTIVE,
    // 다른 쪽 일정이 있는 날 — 날짜 밑 작은 점 (고른 일정이면 막대가 대신한다)
    scheduleFaint: (date) =>
      schedules.some(
        (schedule) =>
          isFaintSchedule(schedule) &&
          schedule.scheduleId !== selectedScheduleId &&
          isDateIncludedInSchedule(date, schedule)
      ),
    scheduleStart: (date) => {
      const layer = layerOfDate(date);
      if (!layer) return false;

      // 주가 바뀌면 줄이 끊기고, 지난 달 칸은 점으로만 표시되므로 둘 다 시작으로 본다.
      if (date.getDay() === 0) return true;

      const prev = subDays(date, 1);
      if (!isSameMonth(prev, currentMonth)) return true;

      return layerOfDate(prev) !== layer;
    },
    scheduleEnd: (date) => {
      const layer = layerOfDate(date);
      if (!layer) return false;

      if (date.getDay() === 6) return true;

      const next = addDays(date, 1);
      if (!isSameMonth(next, currentMonth)) return true;

      return layerOfDate(next) !== layer;
    },
  };

  // 새 일정 알림으로 들어오면(?eventId=) 그 일정의 달로 옮기고 펼친다. 처음 한 번만.
  // useSearchParams 는 정적 페이지에서 Suspense 를 요구하므로 window 로 읽는다
  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const eventId = new URLSearchParams(window.location.search).get('eventId');
    if (!eventId) return undefined;
    let alive = true;
    getEvent(eventId)
      .then((schedule) => {
        if (!alive || !schedule?.startDate) return;
        // 다른 쪽 일정으로 들어왔으면(체크박스가 꺼져 있어도) 이번만 보이게 한다
        if (!isMySideSchedule(schedule.audience, useAuthStore.getState().memberType)) setRevealOther(true);
        const start = startOfDay(parseISO(schedule.startDate));
        setCurrentMonth(start);
        setSelectedDate(start);
        setSelectedScheduleId(schedule.scheduleId);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSchedule = (schedule) => {
    const start = parseISO(schedule.startDate);

    onUserSelect?.(start);

    setSelectedScheduleId(schedule.scheduleId);
    setSelectedDate(start);
    setCurrentMonth(start);
  };

  // 헤더 '오늘' — 달을 돌리는 건 달력이 하고, 여기서는 오늘을 고른 상태로 만든다 (토글 아님)
  const handleToday = (today) => {
    onUserSelect?.(today);
    setSelectedDate(today);
    const found = findScheduleOn(today);
    setSelectedScheduleId(found ? found.scheduleId : null);
  };

  const handleSelectDate = (d) => {
    if (!d) return;

    // 날짜 토글 로직
    // updater 안에서 다른 setState를 호출하면 Strict Mode가 updater를 두 번 부를 때 같이 두 번 돌므로,
    // prev 대신 selectedDate를 직접 읽어 토글을 계산하고 setState는 밖에서 따로 호출한다.
    const isSame = selectedDate?.getTime() === d.getTime();
    const nextDate = isSame ? undefined : d;

    // 더블클릭은 단일 클릭 두 번이 먼저 오고 dblclick이 마지막에 온다.
    // 그래서 여기서 폼을 닫아도 뒤이은 dblclick이 다시 열어 준다.
    onUserSelect?.(nextDate);

    setSelectedDate(nextDate);

    // 같은 날을 다시 눌러 날짜 선택만 푼 경우는 일정 강조를 그대로 둔다.
    if (!nextDate) return;

    // 2. 선택한 날짜에 포함된 일정이 있으면 해당 리스트 아이템 강조, 없으면 강조 해제
    //    (해제하면 아래 일정 상세도 함께 닫힌다)
    const found = findScheduleOn(nextDate);

    setSelectedScheduleId(found ? found.scheduleId : null);
  };

  // 카드 오른쪽 + 로 '이 일정만' 담기. 관리자 화면은 그 자리에 ⋮ 메뉴를 넣으므로 그때는 그대로 둔다
  // 선택된 카드는 배경이 어두워서(#454545) 마우스를 올렸을 때 검정으로 바뀌면 사라졌다 → 흰색 유지 (PM, 2026-09-21)
  // 관리자가 회원 달력(메인·일정 달력)을 볼 때는 + 옆에 ⋮ 를 더 두어 관리자 화면의 수정·삭제로 바로 간다 (테스터 요청, 10/10)
  const router = useRouter();
  const isAdmin = adminLevel >= 1;
  const adminHref = (schedule, action) =>
    `${ROUTES.ADMIN_CALENDAR}?scheduleId=${schedule.scheduleId}&date=${schedule.startDate}${action ? `&action=${action}` : ''}`;
  const renderAddAction = (schedule, isSelected = false) => (
    <span className="flex items-center gap-[2px]">
      <button
        type="button"
        aria-label={`${schedule.title} 일정을 내 캘린더에 담기`}
        onClick={(event) => {
          event.stopPropagation();
          setAddTarget(schedule);
        }}
        className={`grid size-6 place-items-center rounded-full transition ${
          isSelected ? 'text-inverse-fg hover:bg-inverse-fg/20' : 'text-ink-3 hover:bg-black/5 hover:text-ink'
        }`}
      >
        {/* 팀이 만든 원래 모양(+)을 그대로 쓴다 (PM, 2026-09-21) */}
        <Plus size={20} strokeWidth={1.8} aria-hidden />
      </button>
      {isAdmin && (
        <span onClick={(event) => event.stopPropagation()}>
          <ScheduleActionMenu
            isSelected={isSelected}
            menuWidth={168}
            items={[
              { label: '관리자 화면에서 수정', onSelect: () => router.push(adminHref(schedule)) },
              { label: '관리자 화면에서 삭제', onSelect: () => router.push(adminHref(schedule, 'delete')) },
            ]}
          />
        </span>
      )}
    </span>
  );

  return (
    <section
      className={`mx-auto flex w-full flex-col gap-6 sm:gap-8 lg:gap-[40px] ${CALENDAR_COLUMN_MAX_W}`}
    >
      <div className="flex items-center justify-between gap-3">
        {titleHref ? (
          <Link
            href={titleHref}
            className="text-[20px] font-semibold tracking-[-0.48px] text-ink hover:underline underline-offset-4 sm:text-[24px]"
          >
            <h2>일정 달력</h2>
          </Link>
        ) : (
          <h2 className="whitespace-nowrap text-[20px] font-semibold tracking-[-0.48px] text-ink sm:text-[24px]">
            일정 달력
          </h2>
        )}
        {/* 다른 쪽 일정 전환 버튼은 두지 않는다 — 흐리게 늘 같이 보이고, 숨기기는 설정 > 화면 (PM 2026-12-09) */}
        {showSubscribe && <CalendarSubscribeButton />}
      </div>

      {/* 달력 왼쪽 · 월별 일정 오른쪽.
          사이드바가 tablet(768px)부터 240px를 가져가므로 본문 폭은 늘 뷰포트보다 240px 좁다.
          lg(1024px)로 나누면 본문이 784px뿐이라 두 칸이 안 들어가서, 본문 기준으로 min-[960px]에 나눈다.
          달력은 443px로 고정하고 월별 일정이 남는 폭을 가져간다. (디자인 최대 폭 404px) */}
      {/* 960px 미만에서는 달력 위 · 월별 일정 아래로 쌓는다. 옆에 세우면 폰 실폭에서 목록이 100px 남짓이라 못 쓴다.
          달력 상자 폭은 칸 폭 × 7 에 맞춘다 (36×7=252, sm 48×7=336) — 어긋나면 날짜 원이 칸 밖으로 삐져나온다. */}
      <div className="flex w-full flex-col items-center gap-4 sm:gap-5 min-[960px]:flex-row min-[960px]:items-start min-[960px]:justify-between min-[960px]:gap-[29px]">
        <div className="w-[252px] shrink-0 bg-surface p-0 sm:w-[336px] min-[960px]:w-[443px] min-[960px]:p-[24px]">
          <Calendar
            mode="single"
            month={currentMonth}
            onMonthChange={setCurrentMonth}
            selected={selectedDate}
            onSelect={handleSelectDate}
            // 3. 일정이 있는 기간을 modifiers로 전달 (막대 스타일은 ui/calendar.jsx)
            modifiers={scheduleModifiers}
            onDayDoubleClick={onDateDoubleClick}
            onToday={handleToday}
            className="w-full"
          />
        </div>

        <div className="flex w-full min-w-0 flex-col gap-3 sm:gap-[12px] min-[960px]:max-w-[404px] min-[960px]:flex-1">
          {/* 목록은 오른쪽에 여백 6px + 스크롤바 자리 4px을 비워 둔다(MonthlyScheduleList).
              라벨 줄에도 같은 10px을 줘야 버튼이 일정 카드의 오른쪽 끝과 맞는다. */}
          {/* 오늘 일정 — 달력 바로 아래에서 "오늘 뭐 있나" 를 한눈에 (테스터 가성연 요청, 10/10). 이번 달을 보고 있을 때만 */}
          {!isLoading && !hasFetchError && isSameMonth(currentMonth, new Date()) && (
            <div className={`flex flex-col gap-[6px] ${scrollableScheduleList ? 'pe-[10px]' : ''}`}>
              <p className="text-[14px] tracking-[-0.32px] text-ink md:text-[16px]">오늘 일정</p>
              {(() => {
                const todaySchedules = schedules.filter((schedule) => isDateIncludedInSchedule(new Date(), schedule));
                if (!todaySchedules.length) {
                  return (
                    <p className="rounded-[8px] bg-surface-2 px-[14px] py-[10px] text-[13px] leading-[1.6] tracking-[-0.26px] text-ink-3">
                      오늘은 일정이 없어요
                    </p>
                  );
                }
                return (
                  <ul className="flex flex-col gap-[6px]">
                    {todaySchedules.map((schedule) => {
                      // 다른 쪽 일정은 점선 테두리 · 흐린 글씨 · 꼬리표 (월별 일정 카드와 같은 규칙)
                      const faint = isFaintSchedule(schedule);
                      return (
                        <li key={schedule.scheduleId}>
                          <button
                            type="button"
                            onClick={() => handleSelectSchedule(schedule)}
                            className={`flex w-full items-center justify-between gap-3 rounded-[8px] border bg-surface px-[14px] py-[10px] text-left transition-colors hover:bg-surface-2 ${
                              faint ? 'border-dashed border-line-strong' : 'border-ink'
                            }`}
                          >
                            <span
                              className={`min-w-0 truncate text-[14px] leading-[1.6] tracking-[-0.28px] ${
                                faint ? 'text-ink-3' : 'text-ink'
                              }`}
                            >
                              {schedule.title}
                            </span>
                            <span className="flex shrink-0 items-center gap-[6px] text-[12px] tracking-[-0.24px] text-ink-3">
                              {faint && (
                                <span className="rounded-[3px] border border-line px-[5px] text-[11px] leading-[16px] text-ink-3">
                                  {AUDIENCE_LABEL[schedule.audience] ?? AUDIENCE_LABEL.STUDENT}
                                </span>
                              )}
                              {schedule.startTime ? `${schedule.startTime}${schedule.endTime ? ` ~ ${schedule.endTime}` : ''}` : '종일'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
            </div>
          )}

          <div
            className={`flex items-center justify-between gap-3 ${
              scrollableScheduleList ? 'pe-[10px]' : ''
            }`}
          >
            <p className="text-[14px] tracking-[-0.32px] text-ink md:text-[16px]">
              월별 일정
            </p>
            {scheduleListAction}
            {/* 관리자가 회원 달력에서 바로 일정 등록으로 — 고른 날짜가 있으면 그 날짜로 폼이 열린다 (PM 10/10) */}
            {!scheduleListAction && isAdmin && (
              <Link
                href={`${ROUTES.ADMIN_CALENDAR}?action=create${selectedDate ? `&date=${format(selectedDate, 'yyyy-MM-dd')}` : ''}`}
                className="flex h-[28px] shrink-0 items-center gap-[4px] rounded-[4px] border border-ink-2 bg-surface pe-[10px] ps-[8px] text-[12px] leading-[1.6] tracking-[-0.24px] text-ink-2 transition-colors hover:bg-surface-2"
              >
                <Plus aria-hidden="true" strokeWidth={1.8} className="size-[12px]" />
                일정 등록
              </Link>
            )}
          </div>

          <MonthlyScheduleList
            schedules={schedules}
            selectedId={selectedScheduleId}
            onSelect={handleSelectSchedule}
            isLoading={isLoading}
            hasError={hasFetchError}
            renderAction={renderScheduleAction ?? renderAddAction}
            scrollable={scrollableScheduleList}
            visibleCount={scheduleListVisibleCount}
            showAudience={showAudience}
            isFaint={isFaintSchedule}
          />
        </div>
      </div>

      {/* 4. 고른 일정의 상세
          목록(GET /api/event)이 category · description 까지 주므로 상세를 따로 부르지 않는다.
          startTime · endTime 은 서버에 없어 '시간 없는 일정'으로 그려진다. (apis/event.js 4번) */}
      {renderDetail ? (
        renderDetail(selectedSchedule)
      ) : (
        <ScheduleDetail
          schedule={selectedSchedule}
          showAudience={showAudience || Boolean(selectedSchedule && isFaintSchedule(selectedSchedule))}
        />
      )}
      <AddSingleEventDialog
        schedule={addTarget}
        open={Boolean(addTarget)}
        onClose={() => setAddTarget(null)}
      />
    </section>
  );
}
