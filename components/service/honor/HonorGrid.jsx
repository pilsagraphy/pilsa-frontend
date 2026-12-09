import HonorCard from "./HonorCard";

const HonorGrid = ({ items, rankType }) => {
  const props = {
    // 폰은 가운데, PC 는 왼쪽부터 (PM 요청 — 페이지의 다른 글과 왼쪽 선을 맞춘다)
    // 줄 간격은 액자 사진이 빠지며(2026-12-09) 글자 칸에 맞게 좁혔다 (gap-y-12 → 4)
    first: "flex justify-center md:justify-start",
    top: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-4 justify-items-center md:justify-items-start",
    normal:
      "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-2 gap-y-4 justify-items-center md:justify-items-start",
    // 몇 명 없을 때: 칸 수를 정하지 않고 늘어놓는다.
    // 폰은 한 줄 세 칸 — 140px 칸을 늘어놓으면 두 칸밖에 안 들어가 카드가 화면에 비해 너무 컸다 (PM 2026-12-09)
    equal: "grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-4 md:justify-start",
  };

  return (
    <section className="flex flex-col gap-8 mb-20">
      <div className={props[rankType]}>
        {items.map((item) => (
          <HonorCard
            key={item.donationId}
            data={item}
            rankType={rankType}
          />
        ))}
      </div>
    </section>
  );
};

export default HonorGrid;
