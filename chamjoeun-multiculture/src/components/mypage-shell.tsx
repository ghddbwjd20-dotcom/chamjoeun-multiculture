import Link from "next/link";
import {
  UserRound,
  Link2,
  KeyRound,
  CreditCard,
  RotateCcw,
  MessageCircle,
  Bell,
  GraduationCap,
  LogOut,
} from "lucide-react";
import { logout } from "@/app/auth-actions";
export type MyPageKey =
  | "profile"
  | "social"
  | "security"
  | "payments"
  | "refunds"
  | "inquiries"
  | "notifications"
  | "classroom";
const groups: {
  title: string;
  items: { key: MyPageKey; href: string; label: string; icon: typeof Bell }[];
}[] = [
  {
    title: "내 정보",
    items: [
      { key: "profile", href: "/mypage", label: "회원정보", icon: UserRound },
      {
        key: "social",
        href: "/mypage?tab=social",
        label: "간편 로그인 연결",
        icon: Link2,
      },
      {
        key: "security",
        href: "/mypage?tab=security",
        label: "비밀번호·탈퇴",
        icon: KeyRound,
      },
    ],
  },
  {
    title: "학습·결제",
    items: [
      {
        key: "classroom",
        href: "/classroom",
        label: "나의 강의실",
        icon: GraduationCap,
      },
      {
        key: "payments",
        href: "/mypage?tab=payments",
        label: "결제 내역",
        icon: CreditCard,
      },
      {
        key: "refunds",
        href: "/mypage/refunds",
        label: "환불 신청",
        icon: RotateCcw,
      },
    ],
  },
  {
    title: "소식·문의",
    items: [
      {
        key: "notifications",
        href: "/notifications",
        label: "내 알림",
        icon: Bell,
      },
      {
        key: "inquiries",
        href: "/mypage/inquiries",
        label: "내 문의",
        icon: MessageCircle,
      },
    ],
  },
];
/** Two-column member area: a fixed left menu and the selected page. */
export function MyPageShell({
  active,
  name,
  email,
  title,
  description,
  children,
}: {
  active: MyPageKey;
  name: string;
  email: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="container mypage-layout">
      <aside className="mypage-side" aria-label="마이페이지 메뉴">
        <div className="mypage-user">
          <span className="mypage-avatar" aria-hidden="true">
            {name.slice(0, 1)}
          </span>
          <span>
            <b>{name}님</b>
            <small>{email}</small>
          </span>
        </div>
        <nav>
          {groups.map((g) => (
            <div className="mypage-menu-group" key={g.title}>
              <p>{g.title}</p>
              {g.items.map(({ key, href, label, icon: Icon }) => (
                <Link
                  key={key}
                  href={href}
                  className={key === active ? "is-active" : undefined}
                  aria-current={key === active ? "page" : undefined}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <form action={logout} className="mypage-logout">
          <button type="submit">
            <LogOut size={18} aria-hidden="true" />
            <span>로그아웃</span>
          </button>
        </form>
      </aside>
      <section className="mypage-main">
        <header className="mypage-main-head">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </section>
    </div>
  );
}
