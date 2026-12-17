"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { SignupComplete } from "@/components/signup-complete";
export type FormState = {
  error?: string;
  success?: string;
  preview?: string;
  /** "signup" replaces the form with the sign-up completion screen. */
  done?: "signup";
  email?: string;
};
/**
 * Server-action form. Submits through onSubmit so React does not reset the
 * fields after an action: on an error the input stays, and selects keep the
 * value that was saved instead of jumping back to their first default.
 */
export function ActionForm({
  action,
  children,
  label = "확인",
  className = "",
  resetOnSuccess = false,
  compact = false,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: React.ReactNode;
  label?: string;
  className?: string;
  /** Clear the fields after a successful save (for "add another" forms). */
  resetOnSuccess?: boolean;
  /** Small inline button; the message shows as a short note beside it. */
  compact?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state.success) form.current?.reset();
  }, [state, resetOnSuccess]);
  if (state.done === "signup")
    return <SignupComplete email={state.email} preview={state.preview} />;
  return (
    <form
      ref={form}
      action={submit}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
      className={`form ${compact ? "form-compact " : ""}${className}`}
    >
      {children}
      {!compact && state.error && (
        <p className="alert error" role="alert">
          {state.error}
        </p>
      )}
      {!compact && state.success && (
        <p className="alert" role="status">
          {state.success}
        </p>
      )}
      {state.preview && (
        <p className="alert">
          <a href={state.preview}>개발 환경 이메일 확인하기 →</a>
        </p>
      )}
      <button
        className={compact ? "button outline small" : "button primary"}
        disabled={pending}
      >
        {pending ? "처리 중…" : label}
      </button>
      {compact && (state.error || state.success) && (
        <small
          className={`form-compact-note${state.error ? " error" : ""}`}
          role={state.error ? "alert" : "status"}
        >
          {state.error || state.success}
        </small>
      )}
    </form>
  );
}
