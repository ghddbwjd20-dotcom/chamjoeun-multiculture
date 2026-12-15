"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Video,
  FileCheck,
  CreditCard,
  MessageSquare,
  Newspaper,
  Handshake,
  Settings,
  Bell,
  Plug,
  ExternalLink,
  Menu,
  ChevronRight,
  LogOut,
  Palette,
  UserRound,
} from "lucide-react";
import { logout } from "@/app/auth-actions";

const groups = [
  {
    title: "운영 현황",
    items: [
      {
        href: "/admin",
        label: "대시보드",
        description: "회원·수강 현황과 최근 운영 기록을 한눈에 확인하세요.",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "교육 · 회원",
    items: [
      {
        href: "/admin/courses",
        label: "교육과정·차시",
        description: "교육과정을 등록하고 강사, 커리큘럼과 차시를 관리하세요.",
        icon: GraduationCap,
      },
      {
        href: "/admin/instructors",
        label: "강사",
        description: "강사 사진과 약력을 등록하고 교육과정에 연결하세요.",
        icon: UserRound,
      },
      {
        href: "/admin/videos",
        label: "강의 영상",
        description: "차시별 영상을 업로드하고 변환·처리 상태를 확인하세요.",
        icon: Video,
      },
      {
        href: "/admin/members",
        label: "회원·수강 현황",
        description: "회원 정보, 수강생 진도와 수료 상태를 확인하세요.",
        icon: Users,
      },
      {
        href: "/admin/documents",
        label: "수료증·자격증",
        description: "발급문서를 관리하고 발급 내역을 확인하세요.",
        icon: FileCheck,
      },
      {
        href: "/admin/payments",
        label: "결제·환불",
        description:
          "결제 내역을 확인하고 결제 상태 조회와 전체취소를 처리하세요.",
        icon: CreditCard,
      },
    ],
  },
  {
    title: "소식 · 상담",
    items: [
      {
        href: "/admin/posts",
        label: "기관소식·공지",
        description:
          "공지사항, 사업소식과 업무협약 게시글을 작성하고 관리하세요.",
        icon: Newspaper,
      },
      {
        href: "/admin/agreements",
        label: "업무협약 자료",
        description: "업무협약 원본 자료와 공개 상태를 확인하세요.",
        icon: Handshake,
      },
      {
        href: "/admin/inquiries",
        label: "온라인 문의",
        description: "접수된 문의를 확인하고 답변을 작성하세요.",
        icon: MessageSquare,
      },
      {
        href: "/admin/deliveries",
        label: "알림·뉴스레터",
        description: "발송 대상을 선택하고 예약·발송 결과를 관리하세요.",
        icon: Bell,
      },
    ],
  },
  {
    title: "사이트 설정",
    items: [
      {
        href: "/admin/pg-review",
        label: "PG 심사 준비",
        description:
          "상품·사업자 정보와 결제·회원가입 연결의 준비 상태를 확인하세요.",
        icon: CreditCard,
      },
      {
        href: "/admin/editor",
        label: "화면·디자인 편집",
        description: "화면의 글·사진·섹션 배치와 디자인을 수정하고 공개하세요.",
        icon: Settings,
      },
      {
        href: "/admin/brand",
        label: "로고·메뉴·대표 영상",
        description:
          "로고, 파비콘, 공유 이미지, 메인 영상과 상단·전체·바닥글 메뉴를 바꾸세요.",
        icon: Palette,
      },
      {
        href: "/admin/settings",
        label: "기관정보·배너",
        description: "기관 기본정보, 배너와 팝업의 노출 설정을 관리하세요.",
        icon: Settings,
      },
      {
        href: "/admin/integrations",
        label: "외부 서비스 연동",
        description: "결제, 영상 저장과 알림 서비스의 설정 상태를 확인하세요.",
        icon: Plug,
      },
    ],
  },
];

export function AdminShell({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;
  const current =
    groups
      .flatMap((g) => g.items)
      .find((item) =>
        item.href === "/admin"
          ? pathname === item.href
          : pathname.startsWith(item.href + "/") || pathname === item.href,
      ) ?? groups[0].items[0];
  const nested = pathname !== current.href;
  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/admin">
          <span className="admin-brand-mark">
            <LayoutDashboard size={22} />
          </span>
          <span>
            참조은다문화<small>관리자 센터</small>
          </span>
        </Link>
        <button
          type="button"
          className="admin-menu-toggle"
          aria-expanded={open}
          aria-controls="admin-menu"
          onClick={() => setMenuPath(open ? null : pathname)}
        >
          <Menu size={19} />
          {current.label}
          <span>{open ? "메뉴 닫기" : "메뉴 보기"}</span>
        </button>
        <div
          id="admin-menu"
          className={`admin-menu-panel${open ? " is-open" : ""}`}
        >
          <nav aria-label="관리자 메뉴">
            {groups.map((group) => (
              <div className="admin-menu-group" key={group.title}>
                <p>{group.title}</p>
                {group.items.map((item) => {
                  const active = item.href === current.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={active ? "is-active" : ""}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMenuPath(null)}
                    >
                      <Icon size={19} aria-hidden="true" />
                      <span>{item.label}</span>
                      {active && <ChevronRight size={15} aria-hidden="true" />}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="admin-sidebar-bottom">
            <Link href="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink size={17} />
              홈페이지 보기<span className="sr-only"> (새 창)</span>
            </Link>
            <form action={logout}>
              <button>
                <LogOut size={17} />
                로그아웃
              </button>
            </form>
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <div className="admin-topbar">
          <nav aria-label="현재 위치">
            <Link href="/admin">관리자 센터</Link>
            <ChevronRight size={14} />
            <span>{current.label}</span>
            {nested && (
              <>
                <ChevronRight size={14} />
                <span>
                  {pathname.endsWith("/new") ? "새 글 작성" : "상세 관리"}
                </span>
              </>
            )}
          </nav>
          <span className="admin-user">
            {name} 님 <span>관리자</span>
          </span>
        </div>
        <header className="admin-page-header">
          <div>
            <p>참조은다문화 운영관리</p>
            <h1>{current.label}</h1>
            <p>{current.description}</p>
          </div>
          <Link href="/admin/integrations" className="admin-help-link">
            <Plug size={16} />
            연동 상태 확인
          </Link>
        </header>
        <div className="admin-page-content" key={pathname}>
          {children}
        </div>
      </div>
    </div>
  );
}
