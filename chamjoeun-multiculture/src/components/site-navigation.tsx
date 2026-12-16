"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Menu,
  X,
  ArrowUpRight,
  Search,
  UserRound,
  ArrowRight,
} from "lucide-react";
import type { LinkItem, NavGroup } from "@/lib/brand-schema";
export function SiteNavigation({
  mainLinks,
  navigation,
}: {
  mainLinks: LinkItem[];
  navigation: NavGroup[];
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  // 데스크톱에서는 드롭다운 열을 상단 탭과 같은 위치·같은 폭으로 맞춘다.
  // 상단 탭보다 많은 그룹(예: 협력·문의)은 마지막 탭 오른쪽에 같은 폭으로 이어진다.
  useLayoutEffect(() => {
    const align = () => {
      const bar = nav.current;
      const box = columns.current;
      if (!bar || !box) return;
      const tabs = bar.getBoundingClientRect();
      if (!open || tabs.width === 0) {
        box.style.removeProperty("--mega-offset");
        box.style.removeProperty("--mega-col");
        box.classList.remove("is-aligned");
        return;
      }
      box.style.setProperty("--mega-col", "0px");
      box.style.setProperty("--mega-offset", "0px");
      box.classList.add("is-aligned");
      const origin = box.getBoundingClientRect().left;
      const centers = Array.from(bar.children, (tab) => {
        const r = tab.getBoundingClientRect();
        return r.left + r.width / 2;
      });
      const col =
        centers.length > 1
          ? (centers[centers.length - 1] - centers[0]) / (centers.length - 1)
          : tabs.width;
      box.style.setProperty("--mega-col", `${col}px`);
      box.style.setProperty(
        "--mega-offset",
        `${centers[0] - col / 2 - origin}px`,
      );
    };
    align();
    window.addEventListener("resize", align);
    return () => window.removeEventListener("resize", align);
  }, [open, mainLinks.length]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);
  return (
    <div
      className={`navigation-shell ${open ? "is-open" : ""}`}
      ref={shell}
      onMouseLeave={() => {
        setOpen(false);
        setHovered(null);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <nav
        className="desktop-nav"
        ref={nav}
        style={{ ["--nav-count" as string]: mainLinks.length }}
        aria-label="주요 메뉴"
        onMouseEnter={() => setOpen(true)}
        onFocus={() => setOpen(true)}
      >
        {mainLinks.map(([title, href], i) => (
          <Link
            href={href}
            key={`${title}${href}`}
            onMouseEnter={() => setHovered(i)}
            onFocus={() => setHovered(i)}
            className={open && hovered === i ? "is-active" : undefined}
            onClick={() => setOpen(false)}
          >
            {title}
          </Link>
        ))}
      </nav>
      <div className="ref-nav-tools">
        <Link href="/news" className="ref-search" aria-label="기관 소식 검색">
          <Search size={17} />
        </Link>
        <Link href="/mypage" aria-label="로그인 및 마이페이지">
          <UserRound size={17} />
        </Link>
      </div>
      <Link
        href="/contact"
        className="nav-inquiry-button"
        onClick={() => setOpen(false)}
      >
        문의하기 <ArrowRight size={16} />
      </Link>
      <button
        className="all-menu-button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="all-site-menu"
        aria-label={open ? "전체 메뉴 닫기" : "전체 메뉴 열기"}
      >
        {open ? <X size={23} /> : <Menu size={23} />}
        <span>전체메뉴</span>
      </button>
      <div
        className="mega-menu"
        id="all-site-menu"
        hidden={!open}
        onMouseEnter={() => setOpen(true)}
      >
        <div className="container mega-inner">
          <div className="mega-intro">
            <span className="eyebrow">CHAMJOEUN GUIDE</span>
            <h2>
              필요한 서비스를
              <br />
              한눈에.
            </h2>
            <p>
              배움에서 정착까지,
              <br />
              참조은다문화가 함께합니다.
            </p>
            <Link href="/contact" onClick={() => setOpen(false)}>
              이용 문의 <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="mega-columns" ref={columns}>
            {navigation.map((g, i) => (
              <section
                key={g.title}
                className={hovered === i ? "is-active" : undefined}
                onMouseEnter={() => setHovered(i)}
              >
                <Link
                  href={g.href}
                  className="mega-title"
                  onClick={() => setOpen(false)}
                >
                  {g.title}
                </Link>
                {g.items.map(([label, href]) => (
                  <Link
                    key={`${label}${href}`}
                    href={href}
                    onClick={() => setOpen(false)}
                  >
                    {label}
                  </Link>
                ))}
              </section>
            ))}
          </div>
        </div>
      </div>
      {open && (
        <button
          className="menu-scrim"
          aria-label="전체 메뉴 닫기"
          tabIndex={-1}
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
}
