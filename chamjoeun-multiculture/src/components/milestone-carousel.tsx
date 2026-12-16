"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Flag,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Laptop,
  Library,
  Users,
  type LucideIcon,
} from "lucide-react";
import { history } from "@/lib/content";

/** 기관소개 연표: 오른쪽으로 넘기며 보는 주요 연혁. */
const years = [
  "2010",
  "2011",
  "2013",
  "2014",
  "2015",
  "2016",
  "2017",
  "2018",
  "2020",
  "2021",
  "2026",
];
const details: Record<string, string> = {
  ...Object.fromEntries(history),
  // 2026년은 동포체류지원센터 지정만 연표에 싣는다.
  "2026": "법무부 동포체류지원센터 신규 지정",
};
const headlines: Record<string, [string, LucideIcon]> = {
  "2010": ["부산에서 시작된 동행", Flag],
  "2011": ["사회통합을 향한 첫걸음", Landmark],
  "2013": ["참조은다문화의 독립적인 시작", Building2],
  "2014": ["사회적 가치를 인정받다", Award],
  "2015": ["소식과 책으로 만나는 지역", Library],
  "2016": ["평생교육의 문을 열다", BookOpen],
  "2017": ["지역 안에서 이어지는 배움", GraduationCap],
  "2018": ["정착과 디지털 교육의 확장", Laptop],
  "2020": ["현장에서 배우는 전문성", Users],
  "2021": ["함께하는 교육의 기반", HeartHandshake],
  "2026": ["정착지원의 새로운 장", Landmark],
};

export function MilestoneCarousel() {
  const track = useRef<HTMLOListElement>(null);
  const [at, setAt] = useState(0);
  const [end, setEnd] = useState(false);
  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement | undefined;
    const step = first ? first.offsetWidth : el.clientWidth;
    setAt(Math.round(el.scrollLeft / Math.max(1, step)));
    setEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);
  const move = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement | undefined;
    el.scrollBy({
      left: dir * (first ? first.offsetWidth : el.clientWidth),
      behavior: "smooth",
    });
  };
  return (
    <div className="milestones">
      <div className="milestones-bar">
        <span className="milestones-count" aria-live="polite">
          <b>{String(Math.min(at + 1, years.length)).padStart(2, "0")}</b> /{" "}
          {years.length}
        </span>
        <div className="milestones-arrows">
          <button
            type="button"
            aria-label="이전 연표"
            disabled={at === 0}
            onClick={() => move(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="다음 연표"
            disabled={end}
            onClick={() => move(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <ol
        className="milestones-track"
        ref={track}
        onScroll={sync}
        aria-label="주요 연혁 연표"
      >
        {years.map((year) => {
          const [title, Icon] = headlines[year];
          return (
            <li key={year}>
              <span className="milestones-dot" aria-hidden="true" />
              <strong>{year}</strong>
              <span className="milestones-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <h3>{title}</h3>
              <p>{details[year]}</p>
            </li>
          );
        })}
      </ol>
      <div className="milestones-progress" aria-hidden="true">
        <i
          style={{
            width: `${Math.min(100, ((at + 1) / years.length) * 100)}%`,
          }}
        />
      </div>
    </div>
  );
}
