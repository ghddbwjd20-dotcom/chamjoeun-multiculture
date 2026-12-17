"use client";
import { useEffect, useId, useRef, useState } from "react";

/**
 * Form field for public site artwork. Uploads to /api/site-media and stores the
 * returned path in a named input, so server actions only receive a validated path.
 */
export function MediaField({
  name,
  label,
  defaultValue = "",
  kind = "image",
  help,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  kind?: "image" | "video";
  help?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // The path lives in React state, so a form reset has to clear it by hand.
  useEffect(() => {
    const form = field.current?.form;
    const clear = () => {
      setValue(defaultValue);
      setMessage("");
    };
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, [defaultValue]);
  async function upload(file: File) {
    const limit = kind === "video" ? 60 : 5;
    if (file.size > limit * 1024 * 1024) {
      setMessage(`${limit}MB 이하 파일을 선택해 주세요.`);
      return;
    }
    setBusy(true);
    setMessage("업로드 중…");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("kind", kind);
      const response = await fetch("/api/site-media", {
        method: "POST",
        body,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "업로드 실패");
      setValue(result.url);
      setMessage("업로드했습니다. 저장 버튼을 눌러야 반영됩니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "업로드 실패");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="media-field">
      <label htmlFor={id}>{label}</label>
      {value &&
        (kind === "video" ? (
          <video src={value} muted controls preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" />
        ))}
      <input
        ref={field}
        id={id}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={
          kind === "video"
            ? "/media/... 또는 업로드"
            : "/images/... 또는 업로드"
        }
        maxLength={200}
      />
      <div className="media-field-actions">
        <input
          type="file"
          aria-label={`${label} 파일 선택`}
          accept={
            kind === "video" ? "video/mp4" : "image/jpeg,image/png,image/webp"
          }
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
        {value && (
          <button
            type="button"
            className="button outline"
            onClick={() => setValue("")}
          >
            비우기
          </button>
        )}
      </div>
      <small aria-live="polite">
        {message ||
          help ||
          (kind === "video" ? "MP4(H.264) 60MB 이하" : "JPG·PNG·WebP 5MB 이하")}
      </small>
    </div>
  );
}
