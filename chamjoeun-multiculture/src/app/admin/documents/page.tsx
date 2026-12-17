import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { Modal } from "@/components/modal";
import { saveTemplate, issueQualification, revokeDocument } from "./actions";
export default async function Page() {
  await requireAdmin();
  const templates = await query(
    "SELECT * FROM document_templates ORDER BY kind",
  );
  const documents = await query(
    "SELECT d.*,u.name,c.title FROM issued_documents d JOIN users u ON u.id=d.user_id JOIN courses c ON c.id=d.course_id ORDER BY issued_at DESC LIMIT 100",
  );
  const completed = await query(
    "SELECT e.user_id,e.course_id,u.name,u.email,c.title FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id WHERE e.status='completed' ORDER BY e.completed_at DESC LIMIT 100",
  );
  const date = (v: Date) =>
    new Date(v).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
  return (
    <>
      <h2 className="section-title">수료증·자격증 양식</h2>
      <p className="muted">
        지금 저장된 양식을 예시 이름으로 보여 줍니다. 바꾸려면 양식 수정을
        누르세요. 저장한 양식은 이후 발급하는 문서부터 적용됩니다.
      </p>
      <div className="document-templates">
        {templates.map((t) => {
          const name = t.kind === "completion" ? "수료증" : "자격증";
          return (
            <section className="info-card document-template" key={t.id}>
              <div className="document-template-head">
                <h3>
                  {name} 양식 <small>v{t.version}</small>
                </h3>
                <span className={`status-pill${t.active ? "" : " off"}`}>
                  {t.active ? "발급 사용 중" : "발급 중지"}
                </span>
              </div>
              <iframe
                className="document-preview"
                title={`${name} 양식 미리보기`}
                src={`/api/admin/document-preview/${t.kind}?v=${t.version}#toolbar=0&navpanes=0&view=FitH`}
              />
              <dl className="admin-detail-list">
                <dt>문서 제목</dt>
                <dd>{t.title}</dd>
                <dt>발급기관</dt>
                <dd>{t.issuer}</dd>
                <dt>직인</dt>
                <dd>{t.stamp_png ? "등록됨" : "미등록"}</dd>
              </dl>
              <div className="row-actions">
                <Modal
                  label="양식 수정"
                  title={`${name} 양식 수정`}
                  buttonClassName="button primary"
                >
                  <ActionForm action={saveTemplate} label="양식 저장">
                    <input name="id" type="hidden" value={t.id} />
                    <label>
                      문서 제목
                      <input
                        name="title"
                        defaultValue={t.title}
                        maxLength={30}
                        required
                      />
                    </label>
                    <label>
                      발급기관
                      <input
                        name="issuer"
                        defaultValue={t.issuer}
                        maxLength={60}
                        required
                      />
                    </label>
                    <label>
                      발급 문구
                      <textarea
                        name="footer"
                        defaultValue={t.footer}
                        maxLength={300}
                        required
                      />
                    </label>
                    <label className="checkbox">
                      <input type="checkbox" name="removeStamp" />
                      <span>저장된 직인 제거</span>
                    </label>
                    <label>
                      직인 PNG (256KB 이하, 최대 1024×1024)
                      <input type="file" name="stamp" accept="image/png" />
                    </label>
                    <p>{t.stamp_png ? "직인 등록됨" : "직인 미등록"}</p>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={t.active}
                      />
                      <span>현재 양식으로 발급 허용</span>
                    </label>
                  </ActionForm>
                </Modal>
                <a
                  className="button outline"
                  href={`/api/admin/document-preview/${t.kind}?v=${t.version}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  크게 보기 ↗
                </a>
              </div>
            </section>
          );
        })}
      </div>
      <h2 className="section-title" style={{ marginTop: 40 }}>
        자격증 발급 대상
      </h2>
      <p className="muted">수료한 수강생에게 자격증을 발급할 수 있습니다.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>수강생</th>
              <th>이메일</th>
              <th>과정</th>
              <th>발급</th>
            </tr>
          </thead>
          <tbody>
            {completed.map((e) => (
              <tr key={`${e.user_id}:${e.course_id}`}>
                <td>{e.name}</td>
                <td>{e.email}</td>
                <td>{e.title}</td>
                <td>
                  <Modal
                    label="자격증 발급"
                    title={`자격증 발급 · ${e.name}`}
                    description={e.title}
                    size="small"
                    buttonClassName="button outline small"
                  >
                    <ActionForm action={issueQualification} label="자격증 발급">
                      <input type="hidden" name="userId" value={e.user_id} />
                      <input
                        type="hidden"
                        name="courseId"
                        value={e.course_id}
                      />
                      <label>
                        발급 기준 확인·사유
                        <input
                          name="reason"
                          minLength={5}
                          maxLength={1000}
                          required
                        />
                      </label>
                    </ActionForm>
                  </Modal>
                </td>
              </tr>
            ))}
            {!completed.length && (
              <tr>
                <td colSpan={4} className="muted">
                  수료한 수강생이 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="admin-toolbar" style={{ marginTop: 40 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          발급 이력
        </h2>
        <a className="button outline small" href="/api/admin/export/documents">
          발급내역 CSV 내려받기
        </a>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>발급번호</th>
              <th>문서</th>
              <th>수강생</th>
              <th>과정</th>
              <th>발급일</th>
              <th>PDF</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => (
              <tr key={d.id}>
                <td>{d.document_number}</td>
                <td>{d.kind === "completion" ? "수료증" : "자격증"}</td>
                <td>{d.name}</td>
                <td>{d.title}</td>
                <td>{date(d.issued_at)}</td>
                <td>
                  {!d.revoked_at && (
                    <a
                      href={`/api/documents/${d.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      열기 ↗
                    </a>
                  )}
                </td>
                <td>
                  {d.revoked_at ? (
                    <span className="status-pill warn">취소됨</span>
                  ) : (
                    <Modal
                      label="발급 취소"
                      title={`발급 취소 · ${d.document_number}`}
                      description={`${d.name} · ${d.title}`}
                      size="small"
                      buttonClassName="button outline small"
                    >
                      <ActionForm action={revokeDocument} label="발급 취소">
                        <input name="id" type="hidden" value={d.id} />
                        <label>
                          사유
                          <input name="reason" minLength={5} required />
                        </label>
                      </ActionForm>
                    </Modal>
                  )}
                </td>
              </tr>
            ))}
            {!documents.length && (
              <tr>
                <td colSpan={7} className="muted">
                  아직 발급한 문서가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
