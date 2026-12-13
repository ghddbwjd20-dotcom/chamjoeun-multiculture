const labels: Record<string, string> = {
  active: "수강 중",
  completed: "수료",
  cancelled: "취소",
  pending: "대기 중",
  paid: "결제 완료",
  created: "결제 대기",
  failed: "처리 실패",
  refunded: "환불 완료",
  ready: "재생 가능",
  processing: "변환 중",
  queued: "처리 대기",
  uploading: "업로드 중",
  uploaded: "업로드 완료",
  none: "영상 미등록",
  draft: "작성 중",
  published: "공개",
  archived: "보관",
  encoding: "영상 변환 중",
  retrying: "재처리 중",
  succeeded: "처리 완료",
};
export function AdminStatus({ value }: { value: string }) {
  const tone = [
    "ready",
    "paid",
    "completed",
    "published",
    "succeeded",
  ].includes(value)
    ? "success"
    : ["failed", "cancelled", "refunded"].includes(value)
      ? "warning"
      : "neutral";
  return (
    <span className={`badge admin-status-${tone}`}>
      {labels[value] ?? value}
    </span>
  );
}
