"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  editablePath,
  type EditorConfig,
  type EditorBlock,
  type ElementEdit,
} from "@/lib/site-editor-schema";

export type EditorTarget = {
  key: string;
  label: string;
  kind: "text" | "image" | "section" | "layout";
  shared: boolean;
  text?: string;
  src?: string;
  alt?: string;
  href?: string;
  canOrder?: boolean;
  /** Colours and background picture as rendered now, for the editor panel. */
  current?: { color?: string; background?: string; backgroundImage?: string };
};
type Target = EditorTarget & {
  element: HTMLElement;
  node?: Text;
  original: {
    text?: string;
    src?: string;
    srcset?: string;
    alt?: string;
    href?: string;
    style: string;
    hidden: boolean;
  };
};

function pathOf(node: Element, root: Element): string {
  if (node === root) return "root";
  if (node.hasAttribute("data-cms-id"))
    return `id-${node.getAttribute("data-cms-id")}`;
  const parent = node.parentElement;
  if (!parent || !root.contains(parent)) return node.tagName.toLowerCase();
  return `${pathOf(parent, root)}/${node.tagName.toLowerCase()}${Array.from(parent.children).indexOf(node)}`;
}
const blocked =
  "form,button,svg,script,style,video,audio,[data-cms-off],.ref-slide-controls,.ref-card-top,.course-grid,.news-grid,.site-promotions,.contact-widgets";
function hex(value: string) {
  const m = value.match(
    /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/,
  );
  if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return undefined;
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
}
/** What the element looks like now: own text colour, and the first
 * non-transparent background found on it or its ancestors. */
function rendered(element: HTMLElement): EditorTarget["current"] {
  const own = getComputedStyle(element);
  let background: string | undefined;
  let backgroundImage: string | undefined;
  for (
    let node: HTMLElement | null = element;
    node && !background;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node);
    background = hex(style.backgroundColor);
    if (node === element && style.backgroundImage.startsWith("url("))
      backgroundImage = style.backgroundImage
        .slice(4, -1)
        .replace(/^["']|["']$/g, "");
  }
  return {
    color: hex(own.color),
    background: background ?? "#ffffff",
    backgroundImage,
  };
}
const describe = (target: Target): EditorTarget => {
  const { key, kind, label, shared, text, src, alt, href, canOrder } = target;
  return { key, kind, label, shared, text, src, alt, href, canOrder };
};

export function SiteEditorRuntime({
  published,
  administrator,
}: {
  published: EditorConfig;
  administrator: boolean;
}) {
  const pathname = usePathname();
  const [draft, setDraft] = useState<EditorConfig | null>(null);
  useEffect(() => {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return;
    // Header, footer and common design edits apply on every public page;
    // page body edits and the editing bridge only on editor-supported pages.
    const pageEditable = editablePath(pathname);
    const editing =
      pageEditable &&
      administrator &&
      new URLSearchParams(location.search).has("cms-editor") &&
      window.parent !== window;
    let config = published;
    let targets: Target[] = [];
    let selectedKey: string | null = null;
    let interactive = editing;
    const known = new WeakMap<Node, Map<EditorTarget["kind"], Target>>();
    const mobile = matchMedia("(max-width: 767px)");
    const themeBefore = document.documentElement.getAttribute("style") ?? "";
    const bodyFont = document.body.style.fontFamily;
    const send = (message: object) => {
      if (editing) window.parent.postMessage(message, location.origin);
    };
    const outline = document.createElement("div");
    outline.setAttribute("data-cms-off", "");
    outline.style.cssText =
      "position:fixed;pointer-events:none;border:2px solid #2463eb;background:#2463eb12;z-index:2147483647;display:none";
    if (editing) document.body.append(outline);
    function mark(element?: HTMLElement) {
      if (!element) {
        outline.style.display = "none";
        return;
      }
      const r = element.getBoundingClientRect();
      Object.assign(outline.style, {
        display: "block",
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
      });
    }
    function scan() {
      targets = [];
      const roots = [
        pageEditable ? document.querySelector("main#main") : null,
        document.querySelector("header.site-header"),
        document.querySelector("body > footer"),
      ].filter(Boolean) as HTMLElement[];
      for (const root of roots) {
        const shared = root.tagName !== "MAIN";
        const prefix = shared ? root.tagName.toLowerCase() : "page";
        const register = (
          element: HTMLElement,
          kind: EditorTarget["kind"],
          node?: Text,
          textIndex?: number,
        ) => {
          const identity = node ?? element;
          let target = known.get(identity)?.get(kind);
          if (!target) {
            const text = node?.nodeValue ?? undefined;
            const src =
              kind === "image"
                ? (element.getAttribute("src") ?? "")
                : undefined;
            const heading = element.querySelector("h1,h2,h3")?.textContent;
            target = {
              key: `${prefix}:${pathOf(element, root)}${node ? `/t${textIndex}` : `/${kind}`}`,
              kind,
              shared,
              element,
              node,
              text,
              src,
              alt:
                kind === "image"
                  ? (element.getAttribute("alt") ?? "")
                  : undefined,
              href:
                element.tagName === "A"
                  ? (element.getAttribute("href") ?? "")
                  : undefined,
              label: `${kind === "section" ? "섹션 · " : kind === "layout" ? "배치 · " : kind === "image" ? "사진 · " : ""}${(text?.trim() || heading || element.getAttribute("alt") || element.getAttribute("aria-label") || element.className || element.tagName).slice(0, 75)}`,
              canOrder:
                kind === "section" &&
                !!element.parentElement &&
                Array.from(element.parentElement.children).every(
                  (c) => c.tagName === "SECTION" || c.tagName === "DIALOG",
                ),
              original: {
                text,
                src,
                srcset: element.getAttribute("srcset") ?? undefined,
                alt: element.getAttribute("alt") ?? undefined,
                href: element.getAttribute("href") ?? undefined,
                style: element.getAttribute("style") ?? "",
                hidden: Boolean(element.hidden),
              },
            };
            const kinds = known.get(identity) ?? new Map();
            kinds.set(kind, target);
            known.set(identity, kinds);
          }
          targets.push(target);
        };
        for (const element of [
          root,
          ...root.querySelectorAll<HTMLElement>("*"),
        ]) {
          if (element.closest(blocked)) continue;
          if (element.tagName === "IMG") register(element, "image");
          if (!shared && element.tagName === "SECTION")
            register(element, "section");
          if (
            !shared &&
            (getComputedStyle(element).display === "grid" ||
              known.get(element)?.has("layout")) &&
            element.children.length > 1
          )
            register(element, "layout");
          Array.from(element.childNodes).forEach((node, index) => {
            if (
              node.nodeType === Node.TEXT_NODE &&
              (node.nodeValue?.trim() || known.has(node))
            )
              register(element, "text", node as Text, index);
          });
        }
      }
    }
    function applyStyle(element: HTMLElement, style: ElementEdit["style"]) {
      if (!style) return;
      for (const [key, value] of Object.entries(style)) {
        if (key === "columns") {
          element.classList.add("cms-column-layout");
          element.style.setProperty("--cms-columns", String(value));
        } else if (key === "backgroundImage") {
          element.style.setProperty(
            "background-image",
            `url("${String(value).replace(/["\\]/g, "")}")`,
            "important",
          );
          element.style.setProperty("background-size", "cover", "important");
          element.style.setProperty(
            "background-position",
            "center",
            "important",
          );
        } else
          element.style.setProperty(
            key.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`),
            typeof value === "number" ? `${value}px` : value,
            "important",
          );
      }
    }
    const reorderedParents = new Map<HTMLElement, string>();
    function apply() {
      observer.disconnect();
      reorderedParents.forEach((style, parent) =>
        parent.setAttribute("style", style),
      );
      reorderedParents.clear();
      document.documentElement.setAttribute("style", themeBefore);
      document.body.style.fontFamily = bodyFont;
      Object.entries(config.theme).forEach(([name, value]) => {
        if (name === "font")
          document.body.style.fontFamily =
            value === "serif"
              ? '"Noto Serif KR", Georgia, serif'
              : '"Noto Sans KR", Arial, sans-serif';
        else if (value)
          document.documentElement.style.setProperty(`--${name}`, value);
      });
      // Restore attributes once per element before layering each text/section override.
      const restored = new Set<HTMLElement>();
      for (const t of targets) {
        if (!restored.has(t.element)) {
          t.element.setAttribute("style", t.original.style);
          t.element.hidden = t.original.hidden;
          t.element.classList.remove("cms-column-layout");
          restored.add(t.element);
        }
        const change = (
          t.shared ? config.shared : config.pages[pathname]?.elements
        )?.[t.key];
        if (t.node) t.node.nodeValue = change?.text ?? t.original.text ?? "";
        if (t.kind === "image") {
          t.element.setAttribute("src", change?.src ?? t.original.src ?? "");
          t.element.setAttribute("alt", change?.alt ?? t.original.alt ?? "");
          if (change?.src) t.element.removeAttribute("srcset");
          else if (t.original.srcset)
            t.element.setAttribute("srcset", t.original.srcset);
        }
        if (t.original.href !== undefined)
          t.element.setAttribute("href", t.original.href);
      }
      for (const t of targets) {
        const change = (
          t.shared ? config.shared : config.pages[pathname]?.elements
        )?.[t.key];
        if (!change) continue;
        if (change.text?.includes("\n"))
          t.element.style.whiteSpace = "pre-line";
        if (change.href !== undefined && t.element.tagName === "A")
          t.element.setAttribute("href", change.href);
        if (change.hidden !== undefined) {
          t.element.hidden = change.hidden;
          if (change.hidden)
            t.element.style.setProperty("display", "none", "important");
        }
        applyStyle(t.element, change.style);
        if (mobile.matches) applyStyle(t.element, change.mobile);
        if (
          change.order !== undefined &&
          t.canOrder &&
          t.element.parentElement
        ) {
          const parent = t.element.parentElement;
          if (!reorderedParents.has(parent))
            reorderedParents.set(parent, parent.getAttribute("style") ?? "");
          parent.style.display = "flex";
          parent.style.flexDirection = "column";
          t.element.style.order = String(change.order);
        }
      }
      mark(targets.find((t) => t.key === selectedKey)?.element);
      if (pageEditable)
        observer.observe(document.querySelector("main#main")!, {
          childList: true,
          subtree: true,
        });
    }
    const observer = new MutationObserver(() => {
      scan();
      apply();
      send({
        type: "cms:targets",
        path: pathname,
        targets: targets.map(describe),
      });
    });
    function choose(t: Target) {
      selectedKey = t.key;
      mark(t.element);
      send({
        type: "cms:select",
        target: { ...describe(t), current: rendered(t.element) },
      });
    }
    function click(event: MouseEvent) {
      if (!(event.target instanceof HTMLElement)) return;
      if (!interactive) {
        const anchor = event.target.closest("a");
        const changed =
          anchor &&
          targets
            .map((t) => ({
              t,
              edit: (t.shared
                ? config.shared
                : config.pages[pathname]?.elements)?.[t.key],
            }))
            .find(({ t, edit }) => t.element === anchor && edit?.href);
        if (
          changed?.edit?.href &&
          event.button === 0 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          event.stopPropagation();
          if (anchor?.target === "_blank")
            window.open(changed.edit.href, "_blank", "noopener,noreferrer");
          else location.assign(changed.edit.href);
        }
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const candidates = targets.filter(
        (t) =>
          t.element === event.target ||
          t.element.contains(event.target as Node),
      );
      const exact = candidates.filter((t) => t.element === event.target);
      // Pictures are often covered by a gradient or caption layer, so look
      // for an image right under the pointer before falling back.
      const underPointer = document
        .elementsFromPoint(event.clientX, event.clientY)
        .find(
          (el) =>
            el.tagName === "IMG" && Number(getComputedStyle(el).opacity) > 0,
        );
      const pictured = underPointer
        ? targets.find((t) => t.element === underPointer && t.kind === "image")
        : undefined;
      const target =
        exact.find((t) => t.kind === "image") ??
        (exact.some((t) => t.kind === "text") ? undefined : pictured) ??
        exact.find((t) => t.kind === "text") ??
        exact[0] ??
        candidates.at(-1);
      if (target) choose(target);
    }
    function message(event: MessageEvent) {
      if (
        !editing ||
        event.origin !== location.origin ||
        event.source !== window.parent ||
        !event.data
      )
        return;
      if (event.data.type === "cms:config") {
        config = event.data.config;
        interactive = event.data.interactive !== false;
        setDraft(config);
        apply();
      }
      if (event.data.type === "cms:choose") {
        const t = targets.find((t) => t.key === event.data.key);
        if (t) {
          t.element.scrollIntoView({ block: "center", behavior: "smooth" });
          choose(t);
        }
      }
    }
    scan();
    apply();
    send({ type: "cms:ready", path: pathname, targets: targets.map(describe) });
    document.addEventListener("click", click, true);
    window.addEventListener("message", message);
    mobile.addEventListener("change", apply);
    const reposition = () =>
      mark(targets.find((t) => t.key === selectedKey)?.element);
    window.addEventListener("scroll", reposition, true);
    return () => {
      observer.disconnect();
      outline.remove();
      for (const t of targets) {
        if (t.node) t.node.nodeValue = t.original.text ?? "";
        t.element.setAttribute("style", t.original.style);
        t.element.hidden = t.original.hidden;
        t.element.classList.remove("cms-column-layout");
        if (t.kind === "image") {
          t.element.setAttribute("src", t.original.src ?? "");
          t.element.setAttribute("alt", t.original.alt ?? "");
          if (t.original.srcset)
            t.element.setAttribute("srcset", t.original.srcset);
        }
        if (t.original.href !== undefined)
          t.element.setAttribute("href", t.original.href);
      }
      reorderedParents.forEach((style, parent) =>
        parent.setAttribute("style", style),
      );
      document.removeEventListener("click", click, true);
      window.removeEventListener("message", message);
      mobile.removeEventListener("change", apply);
      window.removeEventListener("scroll", reposition, true);
      document.documentElement.setAttribute("style", themeBefore);
      document.body.style.fontFamily = bodyFont;
    };
  }, [pathname, published, administrator]);
  if (!editablePath(pathname)) return null;
  const blocks = (draft ?? published).pages[pathname]?.blocks ?? [];
  return (
    <div className="cms-added-sections" data-cms-off>
      {blocks
        .filter((b) => !b.hidden)
        .map((block) => (
          <AddedSection key={block.id} block={block} />
        ))}
    </div>
  );
}

function AddedSection({ block }: { block: EditorBlock }) {
  return (
    <section
      className={`cms-added-section cms-${block.layout}`}
      style={{ background: block.background, color: block.color }}
    >
      <div className="cms-added-inner">
        {block.image && (
          <img src={block.image} alt={block.alt} loading="lazy" />
        )}
        <div>
          <h2>{block.title}</h2>
          <p>{block.body}</p>
          {block.link && (
            <a className="button primary" href={block.link}>
              {block.linkText || "자세히 보기"}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
