"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function AgreementUploader({ agreementId }: { agreementId: string }) {
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  return (
    <form
      className="form"
      onSubmit={async (event) => {
        event.preventDefault();
        const file = input.current?.files?.[0];
        if (!file) return;
        setBusy(true);
        setMessage(undefined);
        try {
          const data = new FormData();
          data.set("agreementId", agreementId);
          data.set("file", file);
          const response = await fetch("/api/admin/agreement-documents", {
            method: "POST",
            body: data,
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok)
            throw new Error(result.error ?? "파일을 등록하지 못했습니다.");
          setMessage({ text: "파일을 추가했습니다." });
          if (input.current) input.current.value = "";
          router.refresh();
        } catch (error) {
          setMessage({
            text:
              error instanceof Error
                ? error.message
                : "파일을 등록하지 못했습니다.",
            error: true,
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        원본·사진 추가 (PDF·JPG·PNG, 10MB 이하)
        <input
          ref={input}
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
        />
      </label>
      <button className="button outline" disabled={busy}>
        {busy ? "처리 중…" : "파일 추가"}
      </button>
      {message && (
        <p
          className={message.error ? "alert error" : "alert"}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
