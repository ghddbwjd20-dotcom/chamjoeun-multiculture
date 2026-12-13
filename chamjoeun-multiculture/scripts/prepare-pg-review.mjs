// Apply only customer-confirmed public business/product details. Never creates paid lesson placeholders.
import pg from "pg";
if(!process.argv.includes("--apply"))throw new Error("Pass --apply after checking the target DATABASE_URL.");
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const c=await db.connect();
try{
 await c.query("BEGIN");await c.query("SELECT pg_advisory_xact_lock(7042040)");
 const old=(await c.query("SELECT value FROM site_settings WHERE key='contact' FOR UPDATE")).rows[0]?.value;
 if(!old)throw new Error("Contact settings are required.");
 const refundPolicy="수강료 환불액 = 결제한 수강료 − 결제한 수강료 × (수강한 차시 ÷ 총 차시). 위약금은 없으며 환불액의 10원 미만은 버립니다. 수강한 차시는 재생을 시작했거나 내려받은 차시이며 무료 맛보기는 제외합니다.\n할인 묶음상품은 실제 결제금액을 항목별 정가 비율로 배분하여 계산합니다. 기관 사정으로 폐강·3일 이상 시스템 장애가 발생하거나 광고와 다르게 제공된 경우 잔여 금액을 전액 환불합니다. 법령상 더 유리한 기준이 있으면 그 기준을 우선 적용합니다.\n신청: 마이페이지 환불 신청, chamjoeund@gmail.com, 051-558-5629 또는 010-8633-5629. 신청일부터 3영업일 이내 처리·안내하며 카드 결제는 원 승인 취소로 처리합니다. 법무부 지원 무료 과정은 수강료 환불이 없고 본인이 낸 교재비·응시료·발급비만 해당 기준에 따라 검토합니다.";
 const contact={...old,legalName:"참조은다문화 주식회사",representative:"배경숙",businessNumber:"607-86-11559",salesRegistration:"2023-부산동래-0078",address:"부산광역시 동래구 금강로 70, 5층·7층 (온천동, 참조은빌딩)",refundPolicy};
 await c.query("UPDATE site_settings SET value=$1,updated_at=now() WHERE key='contact'",[JSON.stringify(contact)]);
 const commerce={audience:"예비 한국어교원, 다문화 사회 전문가",plannedLessons:30,lessonMinutes:30,materials:"교재 제공 예정입니다. PDF 제공·배송 여부와 제공 방법은 판매 시작 전에 확정하여 안내합니다.",certificate:"과정 수료 기준 충족 시 수료증 제공 예정입니다.",delivery:"본강의 준비 중 · 제공 시작일 미정. 판매 개시 후에는 결제 승인 즉시 나의 강의실에서 수강할 수 있도록 제공할 예정입니다.",saleEnabled:false};
 const description="예비 한국어교원과 다문화 사회 전문가를 위한 한국 문화 읽기 과정입니다.\n강사: 참조은다문화 대표 배경숙.\n제공 예정 구성: 주당 30분 × 3차시, 총 10주·30차시. 수강기간은 판매 개시 후 결제 승인일부터 70일이며 기간 내 집중 수강할 수 있습니다.\n교재 및 수료증 제공 예정. 교재의 제공 방법은 판매 시작 전 확정합니다.\n현재 제공된 영상은 무료 소개·맛보기 영상입니다. 유료 본강의는 아직 등록되지 않았으며 제공 시작일은 미정입니다. 현재 결제·유료 판매를 진행하지 않습니다.";
 const result=await c.query("UPDATE courses SET status='published',title='한국 문화 읽기',category='한국어교육',summary='예비 한국어교원·다문화 사회 전문가를 위한 30차시·10주 온라인 과정 (본강의 준비 중)',instructor='참조은다문화 대표 배경숙',price=150000,duration_days=70,description=$1,commerce=$2 WHERE slug='korean-culture-reading' RETURNING id",[description,JSON.stringify(commerce)]);
 if(!result.rowCount)throw new Error("Expected confirmed course draft was not found; no new product was invented.");
 await c.query("INSERT INTO audit_logs(action,entity_id,detail) VALUES('PG 심사 공개 사업자·상품 정보 반영',$1,$2)",[result.rows[0].id,JSON.stringify({date:"2026-12-06",sources:["고객 제공 사업자등록증2025.pdf","고객 제공 통신판매신고증.pdf"],saleEnabled:false})]);
 await c.query("COMMIT");console.log("Verified public business details and confirmed course description applied. Paid sales remain disabled.");
}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();await db.end();}
