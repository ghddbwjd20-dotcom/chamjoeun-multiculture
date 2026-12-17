import { requireAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { MediaField } from "@/components/media-field";
import { query } from "@/lib/db";
import { Modal } from "@/components/modal";
import { saveInstructor, deleteInstructor } from "./actions";

type Instructor = {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string;
  active: boolean;
  courses: number;
  course_titles: string[] | null;
  created_at: Date;
};

function InstructorForm({ i }: { i?: Instructor }) {
  return (
    <ActionForm
      action={saveInstructor}
      label={i ? "강사 저장" : "강사 등록"}
      resetOnSuccess={!i}
    >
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
  await requireAdmin();
  const list = await query<Instructor>(
    `SELECT i.*,
       (SELECT count(*)::int FROM courses c WHERE c.instructor_id=i.id) courses,
       (SELECT array_agg(c.title ORDER BY c.title) FROM courses c WHERE c.instructor_id=i.id) course_titles
     FROM instructors i ORDER BY i.active DESC,i.name`,
  );
  return (
    <>
      <h2 className="section-title">강사</h2>
      <div className="admin-toolbar">
        <p className="muted">
          등록한 강사는 교육과정 편집에서 선택할 수 있고, 과정 상세 페이지에
          사진과 약력이 표시됩니다. 이름을 누르면 상세 정보를 볼 수 있습니다.
        </p>
        <Modal label="+ 새 강사 등록" title="새 강사 등록">
          <InstructorForm />
        </Modal>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 64 }}>사진</th>
              <th>이름</th>
              <th>직함·소개</th>
              <th>연결 과정</th>
              <th>상태</th>
              <th>등록일</th>
            </tr>
          </thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.photo ? (
                    <img className="admin-thumb" src={i.photo} alt="" />
                  ) : (
                    <span className="admin-thumb" aria-hidden="true" />
                  )}
                </td>
                <td>
                  <Modal
                    label={i.name}
                    title={`강사 정보 · ${i.name}`}
                    buttonClassName="link-button"
                    size="large"
                  >
                    <dl className="admin-detail-list">
                      <dt>직함·소개</dt>
                      <dd>{i.title || "-"}</dd>
                      <dt>연결 과정</dt>
                      <dd>
                        {i.course_titles?.length
                          ? i.course_titles.join(", ")
                          : "없음"}
                      </dd>
                      <dt>약력</dt>
                      <dd>{i.bio || "-"}</dd>
                    </dl>
                    <h3>정보 수정</h3>
                    <InstructorForm i={i} />
                    <h3>강사 삭제</h3>
                    <ActionForm action={deleteInstructor} label="강사 삭제">
                      <input type="hidden" name="id" value={i.id} />
                      <label className="checkbox">
                        <input name="confirm" type="checkbox" required />
                        <span>
                          삭제하면 되돌릴 수 없습니다. 연결된 과정 {i.courses}
                          개에서 강사 정보가 빠집니다.
                        </span>
                      </label>
                    </ActionForm>
                  </Modal>
                </td>
                <td>{i.title || "-"}</td>
                <td>{i.courses}개</td>
                <td>
                  <span className={`status-pill${i.active ? "" : " off"}`}>
                    {i.active ? "사용" : "숨김"}
                  </span>
                </td>
                <td>
                  {new Date(i.created_at).toLocaleDateString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={6} className="muted">
                  등록된 강사가 없습니다. 오른쪽 위 새 강사 등록을 눌러
                  추가하세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
