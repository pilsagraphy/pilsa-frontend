'use client';

import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ko } from 'date-fns/locale';

const EN_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// 일정 막대에 쓰는 modifier 이름 → 클래스. 막대 CSS가 이 파일에 있으므로 매핑도 여기서 들고 있는다.
// CalendarSection이 modifiers로 scheduleDay · scheduleActive · scheduleStart · scheduleEnd를 넘기면 된다.
const SCHEDULE_MODIFIER_CLASS_NAMES = {
  scheduleDay: 'pilsa-schedule-day',
  scheduleActive: 'pilsa-schedule-active',
  scheduleStart: 'pilsa-schedule-start',
  scheduleEnd: 'pilsa-schedule-end',
  scheduleFaint: 'pilsa-schedule-faint',
};

export function Calendar({
  className = '',
  classNames,
  modifiersClassNames,
  showOutsideDays = true,
  modifiers,
  month: controlledMonth,
  onMonthChange,
  // 날짜 칸 더블클릭. (관리자 화면에서 '그 날짜로 일정 추가'에 쓴다)
  // 넘기지 않으면 아무 동작도 붙지 않는다.
  onDayDoubleClick,
  // 헤더 '오늘' 버튼. 달은 여기서 오늘로 돌리고, 날짜 선택까지 하려면 부모가 이 콜백으로 받는다
  onToday,
  ...props
}) {
  const [internalMonth, setInternalMonth] = React.useState(() => new Date());
  const month = controlledMonth ?? internalMonth;

  const setMonth = (next) => {
    onMonthChange?.(next);
    if (!controlledMonth) setInternalMonth(next);
  };

  const goPrev = () => {
    const d = new Date(month);
    d.setMonth(d.getMonth() - 1);
    setMonth(d);
  };

  const goToday = () => {
    const today = new Date();
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    onToday?.(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  };

  const goNext = () => {
    const d = new Date(month);
    d.setMonth(d.getMonth() + 1);
    setMonth(d);
  };

  const m = month.getMonth();
  const y = month.getFullYear();

  const currentMonth = month.getMonth();
  const currentYear = month.getFullYear();

  const CustomDay = React.useCallback(
    ({ day, modifiers: dayModifiers, ...dayProps }) => {
      const date = day.date;
      const isOutside = date.getMonth() !== currentMonth || date.getFullYear() !== currentYear;

      if (isOutside) {
        return (
          <td className="h-9 w-9 p-0 text-center align-middle sm:h-12 sm:w-12">
            <span
              style={{
                display: 'inline-block',
                width: '4px',
                height: '4px',
                borderRadius: '50%',
                backgroundColor: 'rgb(var(--c-line))',
              }}
            />
          </td>
        );
      }

      // 더블클릭은 단일 클릭 두 번도 함께 발생한다. 날짜 선택 토글이 두 번 돌아
      // 선택이 원래대로 돌아가지만, 이 화면에서는 아래가 폼으로 바뀌므로 그대로 둔다.
      return (
        <td
          {...dayProps}
          onDoubleClick={onDayDoubleClick ? () => onDayDoubleClick(date) : undefined}
        />
      );
    },
    [currentMonth, currentYear, onDayDoubleClick]
  );

  return (
    <div className={`w-full ${className}`}>
      <style>{`
        /* 일정 막대(pill)
           칸(td) 자체에 배경을 주면 border-collapse 때문에 모서리가 둥글어지지 않아서,
           칸 안쪽에 ::before를 깔아 막대를 그린다. 이웃한 칸끼리 좌우로 붙어 한 줄로 이어진다. */
        .pilsa-schedule-day,
        .pilsa-schedule-active {
          position: relative;
        }
        .pilsa-schedule-day::before,
        .pilsa-schedule-active::before {
          content: '';
          position: absolute;
          top: 4px;
          right: -1px;
          bottom: 4px;
          left: -1px;
          background-color: rgb(var(--c-surface-2));
        }
        /* 고른 일정: 흰 바탕에 검정 테두리 알약 (PM, 10/10 — 회색 채움보다 이쪽). 예전의 진한 채움(#454545)은 오늘 표시로 넘겼다.
           여러 날짜에 걸친 막대는 칸마다 그리므로 위아래 선만 두고, 양 끝 칸에서만 좌우 선을 닫는다 */
        .pilsa-schedule-active::before {
          background-color: rgb(var(--c-surface));
          border-top: 1.5px solid rgb(var(--c-ink));
          border-bottom: 1.5px solid rgb(var(--c-ink));
        }
        .pilsa-schedule-active.pilsa-schedule-start::before {
          border-left: 1.5px solid rgb(var(--c-ink));
        }
        .pilsa-schedule-active.pilsa-schedule-end::before {
          border-right: 1.5px solid rgb(var(--c-ink));
        }
        /* 칸마다 따로 그리다 보니 딱 붙여만 두면 두 경계가 각각 안티에일리어싱되어
           날짜 사이에 옅은 세로선이 보인다. 이어지는 쪽만 1px씩 겹치게 해서 이음매를 없앤다.
           막대의 시작 · 끝 칸은 겹칠 이웃이 없으므로 칸 경계에 맞추고 둥글게 잘라 알약 모양을 만든다. */
        .pilsa-schedule-start::before {
          left: 0;
          border-top-left-radius: 9999px;
          border-bottom-left-radius: 9999px;
        }
        .pilsa-schedule-end::before {
          right: 0;
          border-top-right-radius: 9999px;
          border-bottom-right-radius: 9999px;
        }
        /* 날짜 숫자와 선택 테두리를 막대 위로 올린다. 배경은 막대가 보이도록 비운다.
           hover 등 다른 유틸도 !important라서 선언 순서 싸움이 되므로,
           td를 붙여 선택자 명시도를 한 단계 높여 순서와 무관하게 이기도록 한다. */
        td.pilsa-schedule-day > button,
        td.pilsa-schedule-active > button {
          position: relative;
          z-index: 1;
          background-color: transparent !important;
        }

        /* 다른 쪽 일정(동문회 회원에게 재학생 일정 등): 막대 대신 날짜 숫자 밑 작은 점 (PM 2026-12-09).
           회색 막대(내 쪽 일정)와 색이 아니라 모양으로 갈라서 흐리게 보인다. 막대가 있는 날에도 막대 위에 같이 찍힌다 */
        td.pilsa-schedule-faint > button {
          position: relative;
          z-index: 1;
        }
        td.pilsa-schedule-faint > button::after {
          content: '';
          position: absolute;
          left: 50%;
          bottom: 3px;
          width: 4px;
          height: 4px;
          margin-left: -2px;
          border-radius: 9999px;
          background-color: rgb(var(--c-ink-3));
          pointer-events: none;
        }
        td[data-today].pilsa-schedule-faint > button::after {
          background-color: rgb(var(--c-inverse-fg));
        }

        /* 선택한 날짜 표시.
           하루짜리 일정 막대와 같은 크기 · 모양으로 그린다 — 칸 전체 폭, 위아래 4px 안쪽, 완전 둥근 모서리.
           버튼(48px 정사각)에 테두리를 주면 막대(높이 40px)보다 높아져 위아래가 튄다. */
        td[data-selected] {
          position: relative;
        }
        /* 일정 막대 위에 선택 테두리(흰 알약)가 겹치면 지저분하다 — 막대가 있는 날은 테두리를 그리지 않는다 (PM, 2026-09-21) */
        td[data-selected].pilsa-schedule-day::after,
        td[data-selected].pilsa-schedule-active::after {
          display: none;
        }
        /* 오늘을 고르면 오늘의 채운 알약만 남긴다 — 옅은 선택 테두리가 그 위(z-index 2)에 겹쳐 가장자리가 흐려 보였다 (PM 2026-12-09) */
        td[data-selected][data-today]::after {
          display: none;
        }
        td[data-selected]::after {
          content: '';
          position: absolute;
          top: 4px;
          right: 0;
          bottom: 4px;
          left: 0;
          z-index: 2;
          border: 1px solid rgb(var(--c-line));
          border-radius: 9999px;
          pointer-events: none;
        }

        /* 오늘: 진한 원에 흰 숫자 — 예전 '고른 일정' 채움색을 그대로 가져왔다 (테스터들이 이 모양을 오늘로 읽어서, 10/10).
           점(9/21 제거) → 굵기만 → 가는 원(10/10 오전) 을 거쳐 여기로. 막대가 있는 날에도 원이 막대 위(z-index 1)에 올라간다.
           막대 칸의 '배경 투명 !important' 보다 뒤에 두어 이 규칙이 이긴다 */
        /* 모양은 일정 막대·선택 테두리와 같은 알약(타원)으로 통일 — 원형과 타원이 섞여 보였다 (PM 2026-10-12 "타원으로 통일").
           버튼을 칸 폭 전체 · 위아래 4px 안쪽으로 키워 ::before 막대와 같은 상자가 되게 한다 */
        td[data-today] > button {
          width: 100%;
          height: calc(100% - 8px);
          border-radius: 9999px;
          font-weight: 700;
          background-color: rgb(var(--c-inverse-2)) !important;
          color: rgb(var(--c-inverse-fg)) !important;
        }
      `}</style>

      {/* 머리줄: ‹ 2026년 11월 › 오늘 — 월·년 드롭다운을 없애고 좌우 화살표로만 넘긴다 (PM 2026-11-29 "드롭박스 말고 화살표").
          화살표를 글자 바로 옆에 두고 누르는 자리를 32px 로 키워 폰에서도 잘 눌리게 한다. 글자 폭을 고정해 넘길 때 화살표가 흔들리지 않는다 */}
      <div className="mx-auto flex w-full items-center justify-center gap-[2px] pb-2 pt-1 sm:gap-1 min-[960px]:max-w-[336px]">
        <button
          type="button"
          onClick={goPrev}
          aria-label="이전 달"
          className="grid size-8 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2 sm:size-9"
        >
          <ChevronLeft className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={1.5} />
        </button>

        <span
          aria-live="polite"
          className="min-w-[104px] text-center text-[15px] font-medium tabular-nums tracking-[-0.3px] text-ink sm:min-w-[124px] sm:text-[17px]"
        >
          {y}년 {m + 1}월
        </span>

        <button
          type="button"
          onClick={goNext}
          aria-label="다음 달"
          className="grid size-8 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2 sm:size-9"
        >
          <ChevronRight className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={1.5} />
        </button>

        {/* 오늘로 — 다른 달을 보다가 한 번에 돌아온다 (PM, 2026-09-21) */}
        <button
          type="button"
          onClick={goToday}
          className="ms-[6px] shrink-0 rounded-[4px] border border-line px-[8px] py-[2px] text-[12px] leading-[1.6] text-ink-2 transition-colors hover:bg-surface-2 sm:ms-[10px] sm:text-[13px]"
        >
          오늘
        </button>
      </div>

      <DayPicker
        {...props}
        locale={ko}
        month={month}
        onMonthChange={setMonth}
        showOutsideDays={showOutsideDays}
        modifiers={modifiers}
        modifiersClassNames={{ ...SCHEDULE_MODIFIER_CLASS_NAMES, ...modifiersClassNames }}
        className="p-0"
        formatters={{
          formatWeekdayName: (date) => EN_WEEKDAYS[date.getDay()],
        }}
        components={{ Day: CustomDay }}
        // v9 키만 사용한다. v8 키(caption · table · head_row · head_cell · cell)는
        // 조용히 무시되므로 남겨두면 죽은 코드가 된다.
        // 월 · 년과 화살표는 위쪽 머리줄에서 직접 그리므로 기본 캡션과 nav는 숨긴다.
        classNames={{
          caption_label: 'hidden',
          nav: 'hidden',
          // 960px 미만: 달력이 컨테이너 폭을 다 쓴다(칸이 균등하게 늘어남). 이상: 예전처럼 고정 칸 폭으로 가운데 정렬
          months: 'flex flex-col items-stretch min-[960px]:items-center',
          month: 'w-full space-y-2 min-[960px]:w-auto',
          month_grid: 'w-full table-fixed border-collapse min-[960px]:mx-auto min-[960px]:w-auto min-[960px]:table-auto',
          // weekdays(구 head_row)에는 flex를 주지 않는다. <tr>이 flex가 되면
          // <th>가 table-cell을 잃어 본문 칸과 열이 어긋난다.
          weekday:
            'w-9 p-0 text-center text-[11px] font-normal text-ink-4 sm:w-12 sm:text-[14px]',
          day: 'h-9 w-9 p-0 text-center align-middle bg-transparent sm:h-12 sm:w-12',
          day_button:
            // mx-auto: 칸이 고정 폭보다 넓어질 때(폭에 맞춰 늘어나는 표·날짜 피커) 버튼이 칸 왼쪽에 붙어
            // 날짜가 왼쪽으로 치우쳐 보였다 — flex 블록은 text-center 로 가운데 오지 않는다 (PM, 2026-09-21)
            'mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-transparent text-[13px] font-normal text-ink outline-none hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 sm:h-12 sm:w-12 sm:text-[16px]',
          // 선택한 날짜 표시는 아래 <style>의 td[data-selected]::after로 그린다.
          // 버튼에 테두리를 주면 버튼 크기(48px 정사각)를 따라가 막대보다 높아지기 때문.
          today: 'bg-transparent',
          outside: 'pointer-events-none',
          disabled: 'text-ink-4 opacity-50',
          ...classNames,
        }}
      />
    </div>
  );
}
