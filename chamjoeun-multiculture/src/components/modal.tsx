"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
/**
 * A button that opens its content in a modal dialog. Server-rendered forms
 * can be passed as children; the dialog keeps them mounted while closed so
 * a submitted form's message stays visible when reopened.
 */
export function Modal({
  label,
  title,
  children,
  buttonClassName = "button primary",
  size = "medium",
  description,
}: {
  label: React.ReactNode;
  title: string;
  children: React.ReactNode;
  buttonClassName?: string;
  size?: "small" | "medium" | "large";
  description?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button
        type="button"
        className={buttonClassName}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className={`admin-modal ${size}`}
        aria-label={title}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          // Close when the backdrop (the dialog element itself) is clicked.
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="admin-modal-head">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            type="button"
            className="admin-modal-close"
            aria-label="닫기"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="admin-modal-body">{open ? children : null}</div>
      </dialog>
    </>
  );
}
