import { ActionForm } from "@/components/form";
import { MediaField } from "@/components/media-field";
import { query } from "@/lib/db";
import { saveInstructor } from "./actions";

type Instructor = {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string;
  active: boolean;
  courses: number;
};

function InstructorForm({ i }: { i?: Instructor }) {
  return (
    <ActionForm action={saveInstructor} label={i ? "강사 저장" : "강사 등록"}>
      {i && <input type="hidden" name="id" value={i.id} />}
      <label>
        이름
        <input name="name" required maxLength={60} defaultValue={i?.name} />
      </label>
      <label>
        직함·소개 한 줄 (예: 참조은다문화 대표, 다문화 사회 전문가)
        <input name="title" maxLength={100} defaultValue={i?.title} />
      </label>
      <label>
        약력
        <textarea name="bio" rows={5} maxLength={3000} defaultValue={i?.bio} />
      </label>
      <MediaField name="photo" label="사진" defaultValue={i?.photo} />
      {i && (
        <label>
          상태
          <select name="active" defaultValue={i.active ? "on" : "off"}>
            <option value="on">사용</option>
            <option value="off">숨김 (새 과정에서 선택 불가)</option>
          </select>
        </label>
      )}
    </ActionForm>
  );
}

export default async function Page() {
  const list = await query<Instructor>(
    "SELECT i.*,(SELECT count(*)::int FROM courses c WHERE c.instructor_id=i.id) courses FROM instructors i ORDER BY i.active DESC,i.name",
  );
  return (
    <>
      <h2 className="section-title">강사</h2>
      <p className="muted">
        등록한 강사는 교육과정 편집 화면에서 선택할 수 있고, 과정 상세 페이지에
        사진과 약력이 표시됩니다.
      </p>
      <div className="split">
        <section className="info-card">
          <h3>새 강사 등록</h3>
          <InstructorForm />
        </section>
        <div className="stack">
          {list.map((i) => (
            <details className="info-card" key={i.id}>
              <summary>
                <strong>{i.name}</strong> {i.title && `· ${i.title}`} · 연결 과정{" "}
                {i.courses}개 {!i.active && "· 숨김"}
              </summary>
              <InstructorForm i={i} />
            </details>
          ))}
          {!list.length && <p className="muted">등록된 강사가 없습니다.</p>}
        </div>
      </div>
    </>
  );
}
