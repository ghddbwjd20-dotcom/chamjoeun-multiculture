export type EmailAction = { label: string; url: string };
export type EmailFooter = {
  name: string;
  address: string;
  phone: string;
  email: string;
  site: string;
};
export type EmailMessage = {
  title: string;
  body: string;
  action?: EmailAction;
  footer: EmailFooter;
};
const escape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const safeUrl = (url: string) => (/^https?:\/\//.test(url) ? url : "#");
export function emailText({ title, body, action, footer }: EmailMessage) {
  return [
    title,
    "",
    body,
    ...(action ? ["", `${action.label}: ${action.url}`] : []),
    "",
    "-",
    footer.name,
    [footer.address, footer.phone, footer.email].filter(Boolean).join(" | "),
    footer.site,
    "본 메일은 발신 전용 안내 메일입니다. 문의는 위 연락처로 부탁드립니다.",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}
export function emailHtml({ title, body, action, footer }: EmailMessage) {
  const paragraphs = body
    .split(/\n+/)
    .filter(Boolean)
    .map(
      (line) =>
        `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#334155">${escape(line)}</p>`,
    )
    .join("");
  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:#173e63;border-radius:8px"><a href="${escape(safeUrl(action.url))}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none">${escape(action.label)}</a></td></tr></table><p style="margin:0 0 6px;font-size:13px;color:#64748b">버튼이 눌리지 않으면 아래 주소를 브라우저에 붙여 넣어 주세요.</p><p style="margin:0;font-size:13px;word-break:break-all"><a href="${escape(safeUrl(action.url))}" style="color:#1d5fa0">${escape(action.url)}</a></p>`
    : "";
  const contact = [footer.address, footer.phone, footer.email]
    .filter(Boolean)
    .map(escape)
    .join(" · ");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title></head><body style="margin:0;background:#f4f6fa;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;padding:32px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;border:1px solid #e2e8f0"><tr><td style="padding:28px 32px 8px;font-size:15px;font-weight:800;color:#173e63">${escape(footer.name)}</td></tr><tr><td style="padding:8px 32px 32px"><h1 style="margin:0 0 18px;font-size:22px;color:#0f172a">${escape(title)}</h1>${paragraphs}${button}</td></tr><tr><td style="padding:20px 32px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.7;color:#64748b">${escape(footer.name)}${contact ? `<br>${contact}` : ""}${footer.site ? `<br><a href="${escape(safeUrl(footer.site))}" style="color:#64748b">${escape(footer.site.replace(/^https?:\/\//, ""))}</a>` : ""}<br>본 메일은 발신 전용 안내 메일입니다. 회원님이 요청하신 경우에만 발송됩니다.</td></tr></table></td></tr></table></body></html>`;
}
