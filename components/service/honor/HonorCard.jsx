// 명예의 전당 발전기금 후원자 한 칸 — 이름 · 학번 · 학과 (PM 2026-12-09).
// 예전엔 액자 프레임 안에 얼굴 사진을 넣었는데(크기는 2026-09-20 에 한 단계 줄였다), 사진을 빼고 그 자리에 학번을 보인다.
// 학번은 서버가 입학년도(admissionYear, 예: 2017)만 내려 준다 — 공개 화면이라 학번 전체는 받지도 않는다. 화면 표기는 "17학번".
const HonorCard = ({ data, rankType }) => {
  const props = {
    first: {
      w: 'w-full max-w-[170px]',
      pad: 'px-5 py-6',
      info: 'text-[16px] leading-[28px]',
    },
    top: {
      w: 'w-full max-w-[130px]',
      pad: 'px-4 py-5',
      info: 'text-[16px]',
    },
    normal: {
      w: 'w-full max-w-[104px]',
      pad: 'px-3 py-4',
      info: 'text-[12px]',
    },
    // 후원자가 몇 명 없을 때. 등수로 크기를 가르지 않고 모두 같은 크기로 세운다.
    // 폰은 그리드 한 칸(한 줄 세 칸)을 꽉 채우고 글자·여백을 줄인다 (PM 2026-12-09)
    equal: {
      w: 'w-full sm:max-w-[140px]',
      pad: 'px-2 py-3 sm:px-4 sm:py-5',
      info: 'text-[13px] leading-[20px] sm:text-[15px] sm:leading-[26px]',
    },
  };

  const style = props[rankType];

  const isAnonymous = Boolean(data.isAnonymous);
  const displayName = isAnonymous ? '익명' : data.displayName;
  // 익명·탈퇴·회원 미연결이면 admissionYear 가 null 로 와서 학번 줄을 그리지 않는다
  const classOf = !isAnonymous && data.admissionYear ? `${String(data.admissionYear).slice(-2)}학번` : null;

  return (
    <div className={`flex flex-col items-center break-keep rounded-[8px] border border-line text-center ${style.w} ${style.pad} ${style.info}`}>
      <p className="font-semibold text-ink">{displayName}</p>
      {!isAnonymous && (
        <>
          {classOf && <p className="text-ink-3">{classOf}</p>}
          {data.affiliation && <p className="text-ink-3">{data.affiliation}</p>}
          {data.major && <p className="text-ink-3">{data.major}</p>}
        </>
      )}
    </div>
  );
};

export default HonorCard;
