import { PageHeading } from "@/components/page-heading";
import { RefundPolicy } from "@/components/refund-policy";
import { contactSettings } from "@/lib/site-settings";
export default async function Page() {
  return (
    <>
      <PageHeading
        eyebrow="CANCELLATION AND REFUNDS"
        title="취소·환불 안내"
        description="온라인 교육의 제공 시점과 취소·환불 방법을 안내합니다."
      />
      <article className="container content prose">
        <RefundPolicy contact={await contactSettings()} />
      </article>
    </>
  );
}
