import {
  BookOpenCheck,
  CalendarCheck,
  ClipboardCheck,
  Compass,
  FileSearch,
  GraduationCap,
  Handshake,
  MessagesSquare,
  PackageCheck,
  PhoneCall,
  Receipt,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

// 단계 문구의 핵심어로 아이콘을 고른다. 먼저 맞는 규칙이 쓰인다.
const rules: [RegExp, LucideIcon][] = [
  [/전화|문의/, PhoneCall],
  [/견적/, Receipt],
  [/일정|협의/, CalendarCheck],
  [/공급|납품/, PackageCheck],
  [/이수|기준/, BookOpenCheck],
  [/참여 절차|절차|방법|안내/, Compass],
  [/대상|조건/, UserCheck],
  [/과정|기간|필요 확인|확인/, FileSearch],
  [/연결/, Handshake],
  [/학습|프로그램 참여|참여/, GraduationCap],
  [/상담/, MessagesSquare],
];
const iconFor = (step: string) =>
  rules.find(([re]) => re.test(step))?.[1] ?? ClipboardCheck;

/** 이용 안내·이용 흐름 등 01~04 단계 블록. */
export function ProcessSteps({
  title,
  steps,
  note,
}: {
  title: string;
  steps: string[];
  note?: string;
}) {
  return (
    <div className="process-block">
      <h3>{title}</h3>
      <ol>
        {steps.map((step, i) => {
          const Icon = iconFor(step);
          return (
            <li key={step}>
              <span className="process-icon" aria-hidden="true">
                <Icon size={24} strokeWidth={1.7} />
              </span>
              <div>
                <span>STEP {String(i + 1).padStart(2, "0")}</span>
                <strong>{step}</strong>
              </div>
            </li>
          );
        })}
      </ol>
      {note && <p>{note}</p>}
    </div>
  );
}
