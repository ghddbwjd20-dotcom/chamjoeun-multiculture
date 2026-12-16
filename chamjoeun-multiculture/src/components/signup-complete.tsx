"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
export function SignupComplete({
  email,
  preview,
}: {
  email?: string;
  preview?: string;
}) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);
  return (
    <section
      ref={box}
      className="signup-complete"
      role="status"
      aria-live="polite"
    >
      <span className="signup-complete-icon" aria-hidden="true">
        <MailCheck size={30} />
      </span>
      <h2>회원가입이 완료되었습니다</h2>
      <p>
        {email ? <b>{email}</b> : "입력하신 이메일"}로 인증 메일을 보냈어요.
        <br />
        메일의 <b>이메일 인증하기</b> 버튼을 누르면 바로 로그인할 수 있어요.
      </p>
      <ol className="signup-complete-steps">
        <li>
          <span>1</span>메일함 확인
        </li>
        <li>
          <span>2</span>이메일 인증하기 누르기
        </li>
        <li>
          <span>3</span>로그인
        </li>
      </ol>
      <p className="signup-complete-note">
        메일이 보이지 않으면 스팸함·프로모션함을 확인해 주세요. 인증 링크는
        24시간 동안 유효합니다.
      </p>
      {preview && (
        <p className="alert">
          <a href={preview}>개발 환경 이메일 확인하기 →</a>
        </p>
      )}
      <div className="signup-complete-actions">
        <Link className="button primary" href="/login">
          로그인 화면으로
        </Link>
        <Link className="button outline" href="/forgot-password?mode=verify">
          인증 메일 다시 받기
        </Link>
      </div>
    </section>
  );
}
