import { history } from "@/lib/content";

/** 연혁 전체 목록: 왼쪽 위 2010년부터 오름차순, 오른쪽 아래가 최신 연도. */
export function HistoryJourney() {
  return (
    <section
      className="detail-section journey"
      id="history"
      aria-labelledby="journey-title"
    >
      <div className="journey-heading">
        <div>
          <span className="eyebrow">OUR JOURNEY · SINCE 2010</span>
          <h2 id="journey-title">
            함께 걸어온 길,
            <br />
            계속되는 변화.
          </h2>
        </div>
        <p>
          부산에서의 작은 시작부터 <br />
          배움과 정착을 연결하는 오늘까지.
        </p>
      </div>
      <ol className="journey-full journey-list">
        {history.map(([year, detail]) => (
          <li key={year}>
            <b>{year}</b>
            <span>{detail}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
