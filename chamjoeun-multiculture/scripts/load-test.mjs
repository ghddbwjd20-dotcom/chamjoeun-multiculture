// Simulates N concurrent viewers pulling a video at a given bitrate.
// Usage: node scripts/load-test.mjs <url> [viewers=50] [seconds=60] [kbps=1400]
// Use the public preview video or a test lesson. Against a non-local host,
// pass --confirm and run it at an agreed quiet time: it creates real load and R2 egress.
const [url, viewersArg, secondsArg, kbpsArg] = process.argv
  .slice(2)
  .filter((a) => !a.startsWith("--"));
if (!url) {
  console.error(
    "사용법: node scripts/load-test.mjs <영상URL> [동시시청=50] [초=60] [kbps=1400] [--confirm]",
  );
  process.exit(1);
}
const host = new URL(url).hostname;
if (
  !["localhost", "127.0.0.1"].includes(host) &&
  !process.argv.includes("--confirm")
) {
  console.error(
    "운영 주소 부하 테스트는 --confirm 을 붙여 의도적으로 실행해 주세요.",
  );
  process.exit(1);
}
const viewers = Number(viewersArg ?? 50);
const seconds = Number(secondsArg ?? 60);
const chunk = Math.round((Number(kbpsArg ?? 1400) * 1000) / 8) * 4; // 4 seconds of video per request
const latencies = [];
let errors = 0,
  bytes = 0,
  stalls = 0;
const end = Date.now() + seconds * 1000;
async function viewer(index) {
  let offset = index * chunk;
  while (Date.now() < end) {
    const started = performance.now();
    try {
      const res = await fetch(url, {
        headers: { Range: `bytes=${offset}-${offset + chunk - 1}` },
      });
      const body = await res.arrayBuffer();
      if (res.status === 416) {
        offset = 0;
        continue;
      }
      if (!res.ok) throw new Error(String(res.status));
      bytes += body.byteLength;
      offset += body.byteLength;
    } catch {
      errors++;
    }
    const ms = performance.now() - started;
    latencies.push(ms);
    if (ms > 4000) stalls++; // took longer than the 4s of video it delivers
    await new Promise((r) => setTimeout(r, Math.max(0, 4000 - ms)));
  }
}
console.log(`동시 ${viewers}명, ${seconds}초, ${url}`);
await Promise.all(Array.from({ length: viewers }, (_, i) => viewer(i)));
latencies.sort((a, b) => a - b);
const pct = (p) =>
  Math.round(
    latencies[
      Math.min(latencies.length - 1, Math.floor(latencies.length * p))
    ] ?? 0,
  );
console.table({
  요청수: latencies.length,
  오류: errors,
  "끊김 위험(4초 초과)": stalls,
  "p50(ms)": pct(0.5),
  "p95(ms)": pct(0.95),
  "전송량(MB)": Math.round(bytes / 1048576),
  "평균 Mbps": Math.round(((bytes * 8) / seconds / 1e6) * 10) / 10,
});
process.exit(errors || stalls ? 1 : 0);
