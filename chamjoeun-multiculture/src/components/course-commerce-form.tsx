import { ActionForm } from "@/components/form";
import { commerceData } from "@/lib/commerce-schema";
import { saveCourseCommerce } from "@/app/admin/courses/commerce-actions";
export function CourseCommerceForm({
  id,
  value,
}: {
  id: string;
  value: unknown;
}) {
  const c = commerceData(value);
  return (
    <section className="info-card" style={{ margin: "24px 0" }}>
      <h2>상품 제공·판매 설정</h2>
      <ActionForm action={saveCourseCommerce} label="상품 안내 저장">
        <input name="id" type="hidden" value={id} />
        <label>
          수강 대상
          <input name="audience" maxLength={300} defaultValue={c.audience} />
        </label>
        <div className="split">
          <label>
            계획 총 차시
            <input
              name="plannedLessons"
              type="number"
              min={0}
              max={1000}
              defaultValue={c.plannedLessons}
            />
          </label>
          <label>
            차시당 분량 (분)
            <input
              name="lessonMinutes"
              type="number"
              min={0}
              max={600}
              defaultValue={c.lessonMinutes}
            />
          </label>
        </div>
        <label>
          교재 안내
          <textarea
            name="materials"
            maxLength={1000}
            defaultValue={c.materials}
          />
        </label>
        <label>
          수료증 안내
          <textarea
            name="certificate"
            maxLength={1000}
            defaultValue={c.certificate}
          />
        </label>
        <label>
          제공 시점·방법
          <textarea
            name="delivery"
            maxLength={1200}
            defaultValue={c.delivery}
          />
        </label>
        <label className="checkbox">
          <input
            name="saleEnabled"
            type="checkbox"
            defaultChecked={c.saleEnabled}
          />
          <span>
            판매 허용 (계획 차시 이상의 모든 본강의 영상이 준비된 경우에만 결제
            가능)
          </span>
        </label>
      </ActionForm>
    </section>
  );
}
