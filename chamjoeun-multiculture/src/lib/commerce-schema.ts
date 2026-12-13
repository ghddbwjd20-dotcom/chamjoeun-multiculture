import { z } from "zod";
export const policyVersion = "2026-12-06";
export const commerceSchema = z.object({
  audience: z.string().max(300).default(""),
  plannedLessons: z.coerce.number().int().min(0).max(1000).default(0),
  lessonMinutes: z.coerce.number().int().min(0).max(600).default(0),
  materials: z.string().max(1000).default(""),
  certificate: z.string().max(1000).default(""),
  delivery: z
    .string()
    .max(1200)
    .default("결제 승인 후 즉시 나의 강의실에서 수강할 수 있습니다."),
  saleEnabled: z.boolean().default(false),
});
export type Commerce = z.infer<typeof commerceSchema>;
export function commerceData(value: unknown): Commerce {
  const p = commerceSchema.safeParse(value);
  return p.success ? p.data : commerceSchema.parse({});
}
export function refundEstimate(amount: number, started: number, total: number) {
  if (
    ![amount, started, total].every(Number.isSafeInteger) ||
    amount < 0 ||
    started < 0 ||
    total < 0
  )
    throw new Error("환불 계산값이 올바르지 않습니다.");
  if (started === 0) return amount;
  if (total === 0) throw new Error("총 차시를 확인해 주세요.");
  return (
    Math.floor((amount * Math.max(0, total - started)) / (total * 10)) * 10
  );
}
export function paymentConfiguration(
  env: Record<string, string | undefined> = process.env,
) {
  const client = env.TOSS_CLIENT_KEY || env.NEXT_PUBLIC_TOSS_CLIENT_KEY || "";
  const secret = env.TOSS_SECRET_KEY || "";
  const c = /^(test|live)_(g?ck)_/.exec(client),
    s = /^(test|live)_(g?sk)_/.exec(secret);
  const configured = !!(
    c &&
    s &&
    c[1] === s[1] &&
    c[2].startsWith("g") === s[2].startsWith("g")
  );
  return {
    configured,
    mode: (configured ? c![1] : "unconfigured") as
      "test" | "live" | "unconfigured",
    clientKey: client,
  };
}
