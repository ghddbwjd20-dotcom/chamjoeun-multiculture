// Generates a Web Push (VAPID) key pair. No external account is needed.
// Prints values once; store them only in the server env files, never in git.
import webpush from "web-push";

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
const subject = process.argv[2] ?? "mailto:운영담당자이메일";
console.log(
  "# 아래 3줄을 운영 .env.production 과 .env.workers 에 같은 값으로 넣으세요.",
);
console.log("# 비공개 값입니다. 채팅·문서·Git에 올리지 마세요.");
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log(`VAPID_SUBJECT=${subject}`);
console.log(
  "# 키를 바꾸면 기존 브라우저 구독은 다시 허용해야 합니다. 한 번 정하면 유지하세요.",
);
