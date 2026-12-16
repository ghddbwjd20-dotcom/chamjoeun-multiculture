"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  editorPages,
  emptyEditorConfig,
  type EditorConfig,
  type EditorDocument,
  type ElementEdit,
  type EditorBlock,
} from "@/lib/site-editor-schema";
import type { EditorTarget } from "@/components/site-editor-runtime";
import { saveEditor } from "@/app/admin/editor/actions";

export function SiteEditor({ initial }: { initial: EditorDocument }) {
  const [doc, setDoc] = useState(initial);
  const [config, setConfig] = useState(initial.draft);
  const [page, setPage] = useState<string>("/");
  const [width, setWidth] = useState("desktop");
  const [interactive, setInteractive] = useState(true);
  const [targets, setTargets] = useState<EditorTarget[]>([]);
  const [selected, setSelected] = useState<EditorTarget | null>(null);
  const [tab, setTab] = useState("content");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [past, setPast] = useState<EditorConfig[]>([]);
  const [future, setFuture] = useState<EditorConfig[]>([]);
  const iframe = useRef<HTMLIFrameElement>(null);
  const configRef = useRef(config);
  configRef.current = config;
  const dirty = JSON.stringify(config) !== JSON.stringify(doc.draft);
  const unpublished = JSON.stringify(config) !== JSON.stringify(doc.published);
  const send = useCallback(
    () =>
      iframe.current?.contentWindow?.postMessage(
        { type: "cms:config", config: configRef.current, interactive },
        location.origin,
      ),
    [interactive],
  );
  useEffect(() => {
    if (ready) send();
  }, [config, ready, send]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== iframe.current?.contentWindow
      )
        return;
      if (event.data?.type === "cms:ready" && event.data.path === page) {
        setTargets(event.data.targets);
        setReady(true);
        send();
      }
      if (event.data?.type === "cms:targets" && event.data.path === page)
        setTargets(event.data.targets);
      if (event.data?.type === "cms:select") {
        setSelected(event.data.target);
        setTab("content");
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [page, send]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change(next: EditorConfig) {
    setPast((prev) => [...prev.slice(-39), config]);
    setFuture([]);
    setConfig(next);
    setNotice("");
  }
  function edit(patch: Partial<ElementEdit>) {
    if (!selected) return;
    const next = structuredClone(config);
    const elements = selected.shared
      ? next.shared
      : (next.pages[page] ??= { elements: {}, blocks: [] }).elements;
    elements[selected.key] = { ...elements[selected.key], ...patch };
    change(next);
  }
  function resetSelected() {
    if (!selected) return;
    const next = structuredClone(config);
    delete (selected.shared ? next.shared : (next.pages[page]?.elements ?? {}))[
      selected.key
    ];
    change(next);
  }
  function patchBlock(id: string, patch: Partial<EditorBlock>) {
    const next = structuredClone(config);
    next.pages[page].blocks = next.pages[page].blocks.map((b) =>
      b.id === id ? { ...b, ...patch } : b,
    );
    change(next);
  }
  async function upload(file: File | undefined, done: (url: string) => void) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setNotice("사진은 5MB 이하로 선택해 주세요.");
      return;
    }
    setBusy(true);
    setNotice("사진 업로드 중…");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/site-media", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      done(result.url);
      setNotice(
        "사진이 업로드되었습니다. 공개 반영 전까지 방문자 화면은 바뀌지 않습니다.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "업로드에 실패했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function persist(
    operation: "draft" | "publish" | "restore",
    restoreId?: string,
  ) {
    setBusy(true);
    setNotice("");
    try {
      const result = await saveEditor(
        config,
        doc.revision,
        operation,
        restoreId,
      );
      if (result.error) {
        setNotice(result.error);
        return;
      }
      if (result.document) {
        setDoc(result.document);
        setConfig(result.document.draft);
        setPast([]);
        setFuture([]);
        setNotice(
          operation === "publish"
            ? "사이트에 공개 반영했습니다."
            : operation === "restore"
              ? "이전 공개 버전을 초안으로 복원했습니다. 확인 후 공개 반영하세요."
              : "초안을 저장했습니다. 방문자 화면에는 아직 반영되지 않습니다.",
        );
      }
    } catch {
      setNotice("저장하지 못했습니다. 로그인 상태와 연결을 확인해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  const value = selected
    ? ((selected.shared ? config.shared : config.pages[page]?.elements)?.[
        selected.key
      ] ?? {})
    : {};
  const style = (width === "mobile" ? value.mobile : value.style) ?? {};
  function styleChange(patch: ElementEdit["style"]) {
    edit(
      width === "mobile"
        ? { mobile: { ...style, ...patch } }
        : { style: { ...style, ...patch } },
    );
  }
  return (
    <div className="site-editor">
      <div className="editor-toolbar">
        <div>
          <h1>사이트 화면 편집</h1>
          <p>
            글·사진을 누르거나 항목 목록에서 골라 수정하세요. 저장 → 미리보기 →
            공개 반영 순서로 진행합니다.
          </p>
        </div>
        <div className="editor-actions">
          <button
            disabled={busy || !past.length}
            onClick={() => {
              setFuture([config, ...future]);
              setConfig(past.at(-1)!);
              setPast(past.slice(0, -1));
            }}
          >
            되돌리기
          </button>
          <button
            disabled={busy || !future.length}
            onClick={() => {
              setPast([...past, config]);
              setConfig(future[0]);
              setFuture(future.slice(1));
            }}
          >
            다시 실행
          </button>
          <button disabled={busy} onClick={() => persist("draft")}>
            초안 저장
          </button>
          <button
            className="editor-primary"
            disabled={busy || !unpublished}
            onClick={() => persist("publish")}
          >
            공개 반영
          </button>
        </div>
      </div>
      <div className="editor-status" role="status" aria-live="polite">
        {notice ||
          `${dirty ? "저장하지 않은 수정 내용이 있습니다." : "초안 저장 상태입니다."} ${unpublished ? "공개되지 않은 변경 사항이 있습니다." : "현재 공개 화면과 같습니다."}`}
      </div>
      <div className="editor-body">
        <aside className="editor-panel" aria-label="화면 편집 도구">
          <label>
            편집할 페이지
            <select
              value={page}
              onChange={(e) => {
                setPage(e.target.value);
                setSelected(null);
                setTargets([]);
                setReady(false);
              }}
            >
              {editorPages.map(([path, name]) => (
                <option key={path} value={path}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="editor-tabs">
            {[
              ["content", "글·사진"],
              ["blocks", "섹션 추가"],
              ["theme", "공통 디자인"],
              ["history", "이전 버전"],
            ].map(([id, label]) => (
              <button
                aria-pressed={tab === id}
                key={id}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "content" && (
            <>
              <label>
                수정 항목
                <select
                  value={selected?.key ?? ""}
                  onChange={(e) => {
                    const target = targets.find(
                      (t) => t.key === e.target.value,
                    );
                    setSelected(target ?? null);
                    iframe.current?.contentWindow?.postMessage(
                      { type: "cms:choose", key: e.target.value },
                      location.origin,
                    );
                  }}
                >
                  <option value="">화면에서 선택하거나 목록에서 찾기</option>
                  {targets.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.shared ? "[공통] " : ""}
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              {!selected ? (
                <p>
                  사진, 제목, 본문, 섹션, 격자 배치를 선택할 수 있습니다. 숨긴
                  항목은 이 목록에서 다시 선택해 노출할 수 있습니다. 강좌·게시글
                  데이터와 문의 폼은 해당 관리 메뉴에서 수정하세요.
                </p>
              ) : (
                <>
                  <h2>{selected.label}</h2>
                  {selected.shared && (
                    <p className="editor-hint">
                      머리글·바닥글 수정은 모든 안내 페이지에 공통 적용됩니다.
                    </p>
                  )}
                  {selected.kind === "text" && (
                    <label>
                      글 내용
                      <textarea
                        rows={5}
                        maxLength={12000}
                        value={value.text ?? selected.text ?? ""}
                        onChange={(e) => edit({ text: e.target.value })}
                      />
                    </label>
                  )}
                  {selected.kind === "image" && (
                    <>
                      <img
                        className="editor-thumbnail"
                        src={value.src ?? selected.src}
                        alt="현재 선택한 사진"
                      />
                      <label>
                        사진 교체 (JPG·PNG·WebP, 5MB 이하)
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={busy}
                          onChange={(e) =>
                            upload(e.target.files?.[0], (url) =>
                              edit({ src: url }),
                            )
                          }
                        />
                      </label>
                      <label>
                        사진 설명 (대체 텍스트)
                        <input
                          value={value.alt ?? selected.alt ?? ""}
                          maxLength={300}
                          onChange={(e) => edit({ alt: e.target.value })}
                        />
                      </label>
                      <label>
                        사진 맞춤
                        <select
                          value={style.objectFit ?? "cover"}
                          onChange={(e) =>
                            styleChange({
                              objectFit: e.target.value as "cover" | "contain",
                            })
                          }
                        >
                          <option value="cover">영역 채우기</option>
                          <option value="contain">사진 전체 보이기</option>
                        </select>
                      </label>
                    </>
                  )}
                  {selected.href !== undefined && (
                    <label>
                      이동 링크
                      <input
                        value={value.href ?? selected.href}
                        onChange={(e) => edit({ href: e.target.value })}
                      />
                      <small>
                        사이트 경로(/about), https 주소, mailto:, tel: 사용 가능
                      </small>
                    </label>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={value.hidden ?? false}
                      onChange={(e) => edit({ hidden: e.target.checked })}
                    />{" "}
                    이 항목 숨기기
                  </label>
                  {selected.canOrder && (
                    <label>
                      섹션 순서 (작은 숫자가 먼저)
                      <input
                        type="number"
                        min={-100}
                        max={100}
                        value={value.order ?? 0}
                        onChange={(e) =>
                          edit({ order: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                  <fieldset>
                    <legend>
                      {width === "mobile"
                        ? "모바일 전용 스타일"
                        : "기본 스타일 (PC·모바일 공통)"}
                    </legend>
                    <label>
                      글자 크기 (px)
                      <input
                        type="number"
                        min={12}
                        max={96}
                        placeholder="기본값 유지"
                        value={style.fontSize ?? ""}
                        onChange={(e) =>
                          styleChange({
                            fontSize: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                          })
                        }
                      />
                    </label>
                    <label>
                      글자 굵기
                      <select
                        value={style.fontWeight ?? ""}
                        onChange={(e) =>
                          styleChange({
                            fontWeight: (e.target.value ||
                              undefined) as NonNullable<
                              ElementEdit["style"]
                            >["fontWeight"],
                          })
                        }
                      >
                        <option value="">기본값 유지</option>
                        {["400", "500", "600", "700", "800"].map((v) => (
                          <option value={v} key={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      정렬
                      <select
                        value={style.textAlign ?? ""}
                        onChange={(e) =>
                          styleChange({
                            textAlign: (e.target.value || undefined) as
                              "left" | "center" | "right" | undefined,
                          })
                        }
                      >
                        <option value="">기본값 유지</option>
                        <option value="left">왼쪽</option>
                        <option value="center">가운데</option>
                        <option value="right">오른쪽</option>
                      </select>
                    </label>
                    <Color
                      label="글자 색"
                      value={style.color}
                      current={selected.current?.color}
                      onChange={(color) => styleChange({ color })}
                    />
                    <Color
                      label="배경 색"
                      value={style.backgroundColor}
                      current={selected.current?.background}
                      onChange={(backgroundColor) =>
                        styleChange({ backgroundColor })
                      }
                    />
                    {(selected.kind === "section" ||
                      selected.kind === "layout" ||
                      style.backgroundImage ||
                      selected.current?.backgroundImage) && (
                      <div className="editor-bg-image">
                        <span>배경 사진</span>
                        {(style.backgroundImage ??
                          selected.current?.backgroundImage) && (
                          <img
                            className="editor-thumbnail"
                            src={
                              style.backgroundImage ??
                              selected.current?.backgroundImage
                            }
                            alt="현재 배경 사진"
                          />
                        )}
                        <label>
                          {style.backgroundImage ||
                          selected.current?.backgroundImage
                            ? "배경 사진 교체"
                            : "배경 사진 넣기"}{" "}
                          (JPG·PNG·WebP, 5MB 이하)
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={busy}
                            onChange={(e) =>
                              upload(e.target.files?.[0], (url) =>
                                styleChange({ backgroundImage: url }),
                              )
                            }
                          />
                        </label>
                        {style.backgroundImage && (
                          <button
                            type="button"
                            onClick={() =>
                              styleChange({ backgroundImage: undefined })
                            }
                          >
                            배경 사진 원래대로
                          </button>
                        )}
                      </div>
                    )}
                    {selected.kind === "section" && (
                      <label>
                        위·아래 여백 (px)
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={style.paddingBlock ?? ""}
                          placeholder="기본값 유지"
                          onChange={(e) =>
                            styleChange({
                              paddingBlock: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            })
                          }
                        />
                      </label>
                    )}
                    {selected.kind === "layout" && (
                      <>
                        <label>
                          한 줄에 놓을 항목 수
                          <select
                            value={style.columns ?? ""}
                            onChange={(e) =>
                              styleChange({
                                columns: e.target.value
                                  ? Number(e.target.value)
                                  : undefined,
                              })
                            }
                          >
                            <option value="">기본 배치</option>
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n} value={n}>
                                {n}열
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          항목 사이 간격 (px)
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={style.gap ?? ""}
                            onChange={(e) =>
                              styleChange({
                                gap: e.target.value
                                  ? Number(e.target.value)
                                  : undefined,
                              })
                            }
                          />
                        </label>
                      </>
                    )}
                    <label>
                      모서리 둥글기 (px)
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={style.borderRadius ?? ""}
                        onChange={(e) =>
                          styleChange({
                            borderRadius: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                          })
                        }
                      />
                    </label>
                  </fieldset>
                  <button onClick={resetSelected}>
                    이 항목을 기본 디자인으로 초기화
                  </button>
                </>
              )}
            </>
          )}
          {tab === "theme" && (
            <>
              <p>
                전체 안내 페이지의 기본 색과 글꼴입니다. 개별 항목에 지정한
                스타일이 우선합니다.
              </p>
              {(
                [
                  ["blue", "강조 색"],
                  ["navy", "주요 제목 색"],
                  ["ink", "본문 색"],
                  ["muted", "보조 글 색"],
                ] as const
              ).map(([key, label]) => (
                <Color
                  key={key}
                  label={label}
                  value={config.theme[key]}
                  current={themeDefaults[key]}
                  onChange={(value) =>
                    change({
                      ...config,
                      theme: { ...config.theme, [key]: value },
                    })
                  }
                />
              ))}
              <label>
                글꼴
                <select
                  value={config.theme.font ?? "sans"}
                  onChange={(e) =>
                    change({
                      ...config,
                      theme: {
                        ...config.theme,
                        font: e.target.value as "sans" | "serif",
                      },
                    })
                  }
                >
                  <option value="sans">고딕 계열</option>
                  <option value="serif">명조 계열</option>
                </select>
              </label>
              <button onClick={() => change({ ...config, theme: {} })}>
                공통 디자인 초기화
              </button>
            </>
          )}
          {tab === "blocks" && (
            <>
              <p>
                추가 섹션은 선택한 페이지 본문 아래에 표시됩니다. 추가
                섹션끼리는 순서를 바꿀 수 있습니다.
              </p>
              {(config.pages[page]?.blocks ?? []).map((b, index, list) => (
                <details key={b.id} className="editor-block">
                  <summary>
                    {index + 1}. {b.title || "새 섹션"}
                    {b.hidden ? " (숨김)" : ""}
                  </summary>
                  <label>
                    제목
                    <input
                      value={b.title}
                      maxLength={200}
                      onChange={(e) =>
                        patchBlock(b.id, { title: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    본문
                    <textarea
                      rows={4}
                      value={b.body}
                      maxLength={8000}
                      onChange={(e) =>
                        patchBlock(b.id, { body: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    배치
                    <select
                      value={b.layout}
                      onChange={(e) =>
                        patchBlock(b.id, {
                          layout: e.target.value as EditorBlock["layout"],
                        })
                      }
                    >
                      <option value="text">글 중심</option>
                      <option value="image-left">사진 왼쪽·글 오른쪽</option>
                      <option value="image-right">글 왼쪽·사진 오른쪽</option>
                      <option value="banner">강조 배너</option>
                    </select>
                  </label>
                  {b.image && (
                    <img
                      className="editor-thumbnail"
                      src={b.image}
                      alt={b.alt}
                    />
                  )}
                  <label>
                    사진 업로드
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy}
                      onChange={(e) =>
                        upload(e.target.files?.[0], (image) =>
                          patchBlock(b.id, { image }),
                        )
                      }
                    />
                  </label>
                  {b.image && (
                    <button onClick={() => patchBlock(b.id, { image: "" })}>
                      사진 제거
                    </button>
                  )}
                  <label>
                    사진 설명
                    <input
                      value={b.alt}
                      maxLength={300}
                      onChange={(e) =>
                        patchBlock(b.id, { alt: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    버튼 문구
                    <input
                      value={b.linkText}
                      maxLength={80}
                      onChange={(e) =>
                        patchBlock(b.id, { linkText: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    버튼 이동 링크
                    <input
                      value={b.link}
                      onChange={(e) =>
                        patchBlock(b.id, { link: e.target.value })
                      }
                    />
                  </label>
                  <Color
                    label="배경 색"
                    value={b.background}
                    onChange={(background) =>
                      patchBlock(b.id, { background: background ?? "#ffffff" })
                    }
                  />
                  <Color
                    label="글자 색"
                    value={b.color}
                    onChange={(color) =>
                      patchBlock(b.id, { color: color ?? "#192c43" })
                    }
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={b.hidden}
                      onChange={(e) =>
                        patchBlock(b.id, { hidden: e.target.checked })
                      }
                    />{" "}
                    섹션 숨기기
                  </label>
                  <div className="editor-actions">
                    <button
                      disabled={!index}
                      onClick={() => {
                        const next = structuredClone(config);
                        [
                          next.pages[page].blocks[index - 1],
                          next.pages[page].blocks[index],
                        ] = [list[index], list[index - 1]];
                        change(next);
                      }}
                    >
                      위로
                    </button>
                    <button
                      disabled={index === list.length - 1}
                      onClick={() => {
                        const next = structuredClone(config);
                        [
                          next.pages[page].blocks[index],
                          next.pages[page].blocks[index + 1],
                        ] = [list[index + 1], list[index]];
                        change(next);
                      }}
                    >
                      아래로
                    </button>
                    <button
                      onClick={() => {
                        const next = structuredClone(config);
                        next.pages[page].blocks.splice(index, 1);
                        change(next);
                      }}
                    >
                      삭제
                    </button>
                  </div>
                </details>
              ))}
              <button
                disabled={(config.pages[page]?.blocks.length ?? 0) >= 30}
                onClick={() => {
                  const next = structuredClone(config);
                  (next.pages[page] ??= {
                    elements: {},
                    blocks: [],
                  }).blocks.push({
                    id: crypto.randomUUID(),
                    title: "새로운 소식을 전합니다",
                    body: "여기에 안내 내용을 입력해 주세요.",
                    image: "",
                    alt: "",
                    link: "",
                    linkText: "자세히 보기",
                    layout: "text",
                    background: "#f2f6fb",
                    color: "#192c43",
                    hidden: false,
                  });
                  change(next);
                }}
              >
                + 섹션 추가
              </button>
            </>
          )}
          {tab === "history" && (
            <>
              <p>
                공개 반영 직전 화면을 최근 15회 보관합니다. 복원은 초안에만
                적용됩니다.
              </p>
              {doc.publishedAt && (
                <p>
                  최근 공개:{" "}
                  {new Date(doc.publishedAt).toLocaleString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}
                </p>
              )}
              {doc.history.length ? (
                doc.history.map((h) => (
                  <div className="editor-block" key={h.id}>
                    <p>
                      {new Date(h.at).toLocaleString("ko-KR", {
                        timeZone: "Asia/Seoul",
                      })}{" "}
                      공개 직전 화면
                    </p>
                    <small>작업자: {h.by}</small>
                    <button
                      disabled={busy}
                      onClick={() => persist("restore", h.id)}
                    >
                      이 버전을 초안으로 가져오기
                    </button>
                  </div>
                ))
              ) : (
                <p>아직 보관된 이전 공개 버전이 없습니다.</p>
              )}
              <button onClick={() => change(structuredClone(doc.published))}>
                현재 공개 화면을 초안으로 가져오기
              </button>
              <button onClick={() => change(emptyEditorConfig())}>
                전체 편집 내용을 기본 화면으로 초기화
              </button>
            </>
          )}
        </aside>
        <section className="editor-preview" aria-label="사이트 미리보기">
          <div className="editor-preview-tools">
            <div>
              {[
                ["desktop", "PC"],
                ["tablet", "태블릿"],
                ["mobile", "모바일"],
              ].map(([id, title]) => (
                <button
                  key={id}
                  aria-pressed={width === id}
                  onClick={() => setWidth(id)}
                >
                  {title}
                </button>
              ))}
            </div>
            <button
              aria-pressed={!interactive}
              onClick={() => setInteractive(!interactive)}
            >
              {interactive ? "실제 동작 미리보기" : "항목 선택 모드로 돌아가기"}
            </button>
            <a href={page} target="_blank" rel="noopener noreferrer">
              공개 화면 ↗
            </a>
          </div>
          {!ready && (
            <p role="status">
              미리보기를 불러오는 중입니다. 표시되지 않으면 로그인 상태를
              확인하고 새로고침해 주세요.
            </p>
          )}
          <div className="editor-canvas">
            <iframe
              ref={iframe}
              title="편집 중인 사이트 미리보기"
              src={`${page}?cms-editor=1`}
              style={{
                width:
                  width === "mobile" ? 390 : width === "tablet" ? 820 : 1280,
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

// Rendered defaults of the public site's theme variables (globals.css).
const themeDefaults = {
  blue: "#356491",
  navy: "#142d49",
  ink: "#1c3046",
  muted: "#616d7b",
} as const;
function Color({
  label,
  value,
  current,
  fallback = "#ffffff",
  onChange,
}: {
  label: string;
  value?: string;
  /** The colour as currently rendered, shown when nothing is set. */
  current?: string;
  fallback?: string;
  onChange: (value: string | undefined) => void;
}) {
  const shown = value ?? current ?? fallback;
  return (
    <label>
      {label}
      <span className="editor-color">
        <input
          type="color"
          value={shown}
          onChange={(e) => onChange(e.target.value)}
        />
        <span>
          {value ? value : current ? `${current} (지금 색)` : "기본값 유지"}
        </span>
        {value && (
          <button type="button" onClick={() => onChange(undefined)}>
            원래대로
          </button>
        )}
      </span>
    </label>
  );
}
