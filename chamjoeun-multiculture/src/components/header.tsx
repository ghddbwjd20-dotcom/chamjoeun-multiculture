import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { SiteNavigation } from "@/components/site-navigation";
import { contactSettings } from "@/lib/site-settings";
import { brandSettings } from "@/lib/brand";
export async function Header() {
  const user = await currentUser();
  const [contact, brand] = await Promise.all([
    contactSettings(),
    brandSettings(),
  ]);
  return (
    <header className="site-header">
      <div className="utility">
        <div className="container">
          <span>{brand.tagline}</span>
          <div data-cms-off>
            {user ? (
              <>
                <Link href="/classroom">나의 강의실</Link>
                <Link href="/mypage">{user.name}님</Link>
                {user.role === "admin" && <Link href="/admin">관리자</Link>}
                <form action={logout}>
                  <button>로그아웃</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login">로그인</Link>
                <Link href="/register">회원가입</Link>
              </>
            )}
            <Link href="/contact">이용문의</Link>
          </div>
        </div>
      </div>
      <div className="container header-main">
        <Link className="brand" href="/">
          <img src={brand.logo || "/images/logo.png"} alt="" />
          <span>
            <span className="brand-name">
              {contact.name.replace(/\(주\)$/, "")}
              {contact.name.endsWith("(주)") && (
                <span className="corporation">(주)</span>
              )}
            </span>
            <small>CHAMJOEUN MULTICULTURE</small>
          </span>
        </Link>
        <SiteNavigation
          mainLinks={brand.mainLinks}
          navigation={brand.navigation}
        />
      </div>
    </header>
  );
}
