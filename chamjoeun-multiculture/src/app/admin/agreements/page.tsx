import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatAgreementDate } from "@/lib/agreements";
import { Modal } from "@/components/modal";

export default async function Page() {
  await requireAdmin();
  const agreements = await query(`SELECT a.*,p.title,p.published,p.deleted_at,
    (SELECT jsonb_agg(jsonb_build_object('id',d.id,'name',d.original_name,'bytes',d.size_bytes) ORDER BY d.source_path)
     FROM agreement_documents d WHERE d.agreement_id=a.id) documents
    FROM agreements a JOIN posts p ON p.id=a.post_id ORDER BY a.signed_on DESC,a.source_key`);
  return (
    <>
      <h2 className="section-title">업무협약 원본·검수</h2>
      <p className="muted">
        협약명을 누르면 원본·사진 목록과 검수 내용을 볼 수 있습니다. 원본과 행사
        사진은 관리자만 내려받을 수 있습니다.
      </p>
      <div className="table-wrap" style={{ marginTop: 24 }}>
        <table className="agreement-table">
          <thead>
            <tr>
              <th>협약일</th>
              <th>협약명</th>
              <th>협약 당사자</th>
              <th>자료</th>
              <th>공개</th>
              <th>검수</th>
            </tr>
          </thead>
          <tbody>
            {agreements.map((agreement) => {
              const documents: { id: string; name: string; bytes: number }[] =
                agreement.documents ?? [];
              const open = agreement.published && !agreement.deleted_at;
              return (
                <tr key={agreement.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {formatAgreementDate(agreement.signed_on)}
                  </td>
                  <td>
                    <Modal
                      label={agreement.title}
                      title={agreement.title}
                      description={`협약일 ${formatAgreementDate(agreement.signed_on)}`}
                      buttonClassName="link-button"
                      size="large"
                    >
                      <dl className="admin-detail-list">
                        <dt>협약 당사자</dt>
                        <dd>{agreement.parties.join(" / ")}</dd>
                        <dt>요약 공개</dt>
                        <dd>{open ? "공개" : "비공개"}</dd>
                        <dt>검수 상태</dt>
                        <dd>
                          {agreement.review_status === "needs_review"
                            ? "확인 필요"
                            : "자료 대조 완료"}
                        </dd>
                        {agreement.review_note && (
                          <>
                            <dt>검수 메모</dt>
                            <dd>{agreement.review_note}</dd>
                          </>
                        )}
                      </dl>
                      <h3>원본·사진 {documents.length}개</h3>
                      {documents.length ? (
                        <div className="table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>파일명</th>
                                <th>크기</th>
                                <th>내려받기</th>
                              </tr>
                            </thead>
                            <tbody>
                              {documents.map((document) => (
                                <tr key={document.id}>
                                  <td>{document.name}</td>
                                  <td>
                                    {(document.bytes / 1024 ** 2).toFixed(1)}MB
                                  </td>
                                  <td>
                                    <a
                                      href={`/api/admin/agreements/${document.id}`}
                                      download
                                    >
                                      내려받기
                                    </a>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="muted">등록된 파일이 없습니다.</p>
                      )}
                      <div className="row-actions" style={{ marginTop: 16 }}>
                        <Link
                          className="button primary"
                          href={`/admin/posts/${agreement.post_id}`}
                        >
                          요약·공개 여부 편집
                        </Link>
                        {open && (
                          <Link
                            className="button outline"
                            href={`/news/${agreement.post_id}`}
                            target="_blank"
                          >
                            공개 글 보기 ↗
                          </Link>
                        )}
                      </div>
                    </Modal>
                  </td>
                  <td>{agreement.parties.join(" / ")}</td>
                  <td>{documents.length}개</td>
                  <td>
                    <span className={`status-pill${open ? "" : " off"}`}>
                      {open ? "공개" : "비공개"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`status-pill${agreement.review_status === "needs_review" ? " warn" : ""}`}
                    >
                      {agreement.review_status === "needs_review"
                        ? "확인 필요"
                        : "대조 완료"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {!agreements.length && (
              <tr>
                <td colSpan={6} className="muted">
                  등록된 협약 자료가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
