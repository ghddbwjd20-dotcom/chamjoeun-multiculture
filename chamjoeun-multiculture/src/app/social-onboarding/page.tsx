import { cookies } from "next/headers";
import Link from "next/link";
import { query } from "@/lib/db";
import { digest } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { finishSocialSignup } from "./actions";
import { SignupComplete } from "@/components/signup-complete";
const names: Record<string, string> = {
  kakao: "카카오",
  naver: "네이버",
  google: "구글",
};
export default async function Page() {
  const jar = await cookies();
  const token = jar.get("cj_social_pending")?.value;
  const done = jar.get("cj_social_done")?.value;
  const [pending] = token
    ? await query(
        "SELECT provider,email,name,email_verified FROM social_pending WHERE token_hash=$1 AND expires_at>now()",
        [digest(token)],
      )
    : [];
  if (!pending && done)
    return (
      <div className="auth-container">
        <SignupComplete email={done} />
      </div>
    );
  if (!pending)
    return (
      <div className="auth-container">
        <h1>간편 가입 시간이 지났습니다</h1>
        <p>보안을 위해 10분이 지나면 다시 로그인해야 합니다.</p>
        <Link className="button primary" href="/login">
          다시 로그인하기
        </Link>
      </div>
    );
  const provider = names[pending.provider] ?? "소셜";
  const verified = Boolean(pending.email_verified && pending.email);
  return (
    <div className="auth-container social-quick">
      <span className={`social-quick-badge ${pending.provider}`}>
        {provider} 간편 가입
      </span>
      <h1>{pending.name ? `${pending.name}님, ` : ""}동의 한 번이면 끝나요</h1>
      <p>
        {verified
          ? `${provider}에서 확인된 정보로 바로 가입하고 로그인합니다.`
          : `${provider}에서 이메일을 받지 못해 이메일 인증이 한 번 필요합니다.`}
      </p>
      <ActionForm
        action={finishSocialSignup}
        label={verified ? "동의하고 바로 시작하기" : "동의하고 인증 메일 받기"}
      >
        <label>
          이름
          <input
            name="name"
            defaultValue={pending.name ?? ""}
            minLength={2}
            maxLength={60}
            autoComplete="name"
            required
          />
        </label>
        {verified ? (
          <>
            <input type="hidden" name="email" value={pending.email} />
            <dl className="social-quick-email">
              <dt>이메일</dt>
              <dd>{pending.email}</dd>
            </dl>
          </>
        ) : (
          <label>
            이메일 (로그인·인증용)
            <input
              name="email"
              type="email"
              defaultValue={pending.email ?? ""}
              autoComplete="email"
              placeholder="name@example.com"
              required
            />
          </label>
        )}
        <label className="checkbox social-quick-agree">
          <input name="agree" type="checkbox" required />
          <span>
            [필수]{" "}
            <Link href="/terms" target="_blank">
              이용약관
            </Link>{" "}
            및{" "}
            <Link href="/privacy" target="_blank">
              개인정보 수집·이용
            </Link>
            에 모두 동의합니다.
          </span>
        </label>
      </ActionForm>
      <p className="auth-bottom">
        이미 이메일로 가입하셨나요? <Link href="/login">로그인</Link> 후
        마이페이지에서 연결할 수 있습니다.
      </p>
    </div>
  );
}
