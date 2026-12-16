import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { MyPageShell, type MyPageKey } from "@/components/mypage-shell";
import { socialConfig, type SocialProvider } from "@/lib/social";
import { ActionForm } from "@/components/form";
import { PasswordInput, PasswordPair } from "@/components/password-input";
import { saveProfile, changePassword, withdraw, unlinkSocial } from "./actions";
const providers: { key: SocialProvider; label: string }[] = [
  { key: "kakao", label: "카카오" },
  { key: "naver", label: "네이버" },
  { key: "google", label: "구글" },
];
const tabs = {
  profile: ["회원정보", "이름·연락처와 소식 수신 동의를 관리합니다."],
  social: [
    "간편 로그인 연결",
    "연결해 두면 다음부터 버튼 한 번으로 로그인할 수 있습니다.",
  ],
  security: ["비밀번호·탈퇴", "비밀번호를 바꾸거나 회원탈퇴를 진행합니다."],
  payments: ["결제 내역", "결제·환불 진행 상태와 영수증을 확인합니다."],
} as const;
const socialMessages: Record<string, string> = {
  linked: "간편 로그인을 연결했습니다.",
  unlinked: "간편 로그인 연결을 해제했습니다.",
  taken: "이미 다른 회원 계정에 연결된 소셜 계정입니다.",
  failed: "연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; social?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = (
    sp.tab && sp.tab in tabs ? sp.tab : "profile"
  ) as keyof typeof tabs;
  const [profile] = await query(
    "SELECT name,email,phone,organization,marketing_consent FROM users WHERE id=$1",
    [user.id],
  );
  const orders = await query(
    "SELECT o.*,COALESCE(NULLIF(o.course_title,''),c.title) title FROM orders o LEFT JOIN courses c ON c.id=o.course_id WHERE o.user_id=$1 ORDER BY o.created_at DESC",
    [user.id],
  );
  const social = await query(
    "SELECT provider FROM social_accounts WHERE user_id=$1",
    [user.id],
  );
  return (
    <MyPageShell
      active={tab as MyPageKey}
      name={profile.name}
      email={profile.email}
      title={tabs[tab][0]}
      description={tabs[tab][1]}
    >
      {tab === "profile" && (
        <div className="mypage-card">
          <dl className="mypage-readonly">
            <dt>로그인 이메일</dt>
            <dd>{profile.email}</dd>
          </dl>
          <p className="mypage-hint">
            이메일은 로그인 아이디라 바꿀 수 없습니다. 이름을 바꿔도 이미 발급된
            수료증은 발급 당시 이름을 유지합니다.
          </p>
          <ActionForm action={saveProfile} label="회원정보 저장">
            <label>
              이름
              <input
                name="name"
                defaultValue={profile.name}
                required
                minLength={2}
                maxLength={60}
              />
            </label>
            <label>
              연락처
              <input
                name="phone"
                type="tel"
                defaultValue={profile.phone}
                maxLength={24}
              />
            </label>
            <label>
              소속·기관
              <input
                name="organization"
                defaultValue={profile.organization}
                maxLength={100}
              />
            </label>
            <label className="checkbox">
              <input
                name="marketing"
                type="checkbox"
                defaultChecked={profile.marketing_consent}
              />
              <span>
                교육·사업 소식 이메일 수신에 동의합니다. 해제하면 이후 홍보 발송
                대상에서 제외됩니다.
              </span>
            </label>
          </ActionForm>
        </div>
      )}
      {tab === "social" && (
        <div className="mypage-card">
          {sp.social && socialMessages[sp.social] && (
            <p
              className={`alert${["taken", "failed"].includes(sp.social) ? " error" : ""}`}
              role="status"
            >
              {socialMessages[sp.social]}
            </p>
          )}
          <ul className="social-connect-list">
            {providers.map((p) => {
              const linked = social.some((s) => s.provider === p.key);
              const ready = Boolean(socialConfig(p.key));
              return (
                <li key={p.key} className={`social-connect ${p.key}`}>
                  <span className="social-connect-logo" aria-hidden="true">
                    {p.key === "kakao" ? "K" : p.key === "naver" ? "N" : "G"}
                  </span>
                  <span className="social-connect-name">
                    <b>{p.label}</b>
                    <small>{linked ? "연결됨" : "연결 안 됨"}</small>
                  </span>
                  {linked ? (
                    <form action={unlinkSocial}>
                      <input type="hidden" name="provider" value={p.key} />
                      <button className="button small outline" type="submit">
                        연결 해제
                      </button>
                    </form>
                  ) : ready ? (
                    <a
                      className="button small primary"
                      href={`/api/social/${p.key}?link=1`}
                    >
                      연결하기
                    </a>
                  ) : (
                    <span className="social-connect-off">준비 중</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mypage-hint">
            연결을 해제해도 이메일과 비밀번호로 로그인할 수 있습니다. 비밀번호를
            모르면 로그인 화면의 비밀번호 찾기를 이용해 주세요.
          </p>
        </div>
      )}
      {tab === "security" && (
        <>
          <div className="mypage-card">
            <h2>비밀번호 변경</h2>
            <p className="mypage-hint">
              변경하면 다른 기기의 로그인은 모두 종료됩니다.
            </p>
            <ActionForm action={changePassword} label="비밀번호 변경">
              <PasswordInput name="currentPassword" label="현재 비밀번호" />
              <PasswordPair
                label="새 비밀번호"
                confirmLabel="새 비밀번호 확인"
              />
            </ActionForm>
          </div>
          <details className="mypage-card withdraw-panel">
            <summary>회원탈퇴</summary>
            <p>
              탈퇴하면 로그인과 수강 이용이 중단됩니다. 결제·발급 등 보관이
              필요한 이력의 처리 정책을 확인한 뒤 진행해 주세요.
            </p>
            <ActionForm action={withdraw} label="회원탈퇴">
              <PasswordInput />
              <label className="checkbox">
                <input name="confirm" type="checkbox" required />
                <span>
                  탈퇴 시 서비스 이용 중단과 개인정보 처리 안내를 확인했습니다.
                </span>
              </label>
            </ActionForm>
          </details>
        </>
      )}
      {tab === "payments" && (
        <div className="mypage-card">
          {orders.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>주문번호</th>
                    <th>과정</th>
                    <th>결제금액</th>
                    <th>상태</th>
                    <th>결제 환경·환불·영수증</th>
                    <th>일시</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>{o.id.slice(0, 8).toUpperCase()}</td>
                      <td>{o.title}</td>
                      <td>{o.amount.toLocaleString()}원</td>
                      <td>
                        {
                          {
                            pending: "결제 대기",
                            paid: "결제 완료",
                            failed: "실패",
                            cancelled: "취소·환불 완료",
                          }[
                            o.status as
                              "pending" | "paid" | "failed" | "cancelled"
                          ]
                        }
                      </td>
                      <td>
                        {o.payment_mode === "test" && <span>테스트 결제 </span>}
                        {o.refunded_amount > 0 && (
                          <span>
                            환불 {o.refunded_amount.toLocaleString()}원{" "}
                          </span>
                        )}
                        {o.receipt_url && (
                          <a
                            href={o.receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            영수증
                          </a>
                        )}
                      </td>
                      <td>
                        {new Date(o.created_at).toLocaleDateString("ko-KR", {
                          timeZone: "Asia/Seoul",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dashboard-empty">
              결제 내역이 없습니다. 무료 수강신청은 나의 강의실에서 확인할 수
              있습니다.
            </div>
          )}
          <Link href="/mypage/refunds" className="text-link">
            환불 신청·진행 상태 확인 →
          </Link>
        </div>
      )}
    </MyPageShell>
  );
}
