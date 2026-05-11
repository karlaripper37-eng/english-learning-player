import { useEffect, useMemo, useRef, useState } from "react";
import type { KeywordDetail, SubtitleItem } from "../types/subtitle";

type SubtitlePanelProps = {
  items: SubtitleItem[];
  currentSubtitle: SubtitleItem;
  analysisExpanded: Record<string, boolean>;
  duration: number;
  onEditSubtitle: (subtitle: SubtitleItem) => void;
  onExportSubtitles: () => void;
  onImportSubtitles: (file: File) => void;
  onJump: (time: number) => void;
  onToggleAnalysis: (id: string) => void;
  onWordClick: (keyword: KeywordDetail, rect: DOMRect) => void;
};

function renderSentence(
  subtitle: SubtitleItem,
  onWordClick: SubtitlePanelProps["onWordClick"],
  active: boolean,
) {
  const parts = subtitle.english.split(/(\b)/);

  return parts.map((part, index) => {
    const keyword = subtitle.keywords.find(({ word }) => word.toLowerCase() === part.toLowerCase());

    if (!keyword) {
      return <span key={`${subtitle.id}-${index}`}>{part}</span>;
    }

    return (
      <button
        key={`${subtitle.id}-${index}`}
        type="button"
        className={`rounded underline decoration-[1.5px] underline-offset-[7px] transition ${
          active ? "decoration-current hover:text-blue-700" : "decoration-slate-500 hover:text-blue-600"
        }`}
        onClick={(event) => {
          event.stopPropagation();
          onWordClick(keyword, event.currentTarget.getBoundingClientRect());
        }}
      >
        {part}
      </button>
    );
  });
}

export function SubtitlePanel({
  items,
  currentSubtitle,
  analysisExpanded,
  duration,
  onEditSubtitle,
  onExportSubtitles,
  onImportSubtitles,
  onJump,
  onToggleAnalysis,
  onWordClick,
}: SubtitlePanelProps) {
  const [tab, setTab] = useState<"transcript" | "notes">("transcript");
  const [showManager, setShowManager] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const importInputRef = useRef<HTMLInputElement>(null);

  const articleMeta = useMemo(() => {
    const englishText = items.map((item) => item.english).join(" ");
    const wordMatches = englishText.match(/[A-Za-z']+/g) ?? [];
    const uniqueWords = new Set(wordMatches.map((word) => word.toLowerCase()));
    const wordsPerMinute =
      duration > 0 ? Math.round((wordMatches.length / Math.max(duration, 1)) * 60) : 0;

    return {
      wordCount: wordMatches.length,
      wordsPerMinute,
      vocabularyCount: uniqueWords.size,
    };
  }, [duration, items]);

  useEffect(() => {
    if (tab !== "transcript") {
      return;
    }

    const activeElement = itemRefs.current[currentSubtitle.id];
    activeElement?.scrollIntoView({
      block: "center",
      behavior: "smooth",
    });
  }, [currentSubtitle.id, tab]);

  return (
    <>
      <section className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
        <div className="h-[52px] shrink-0 border-b border-slate-200 bg-white">
          <div className="flex h-full items-end justify-between px-6 pt-3 lg:px-8">
            <div className="flex items-center gap-8 text-[16px]">
              <button
                type="button"
                className={`border-b-2 pb-3 transition ${
                  tab === "transcript"
                    ? "border-blue-500 font-semibold text-blue-600"
                    : "border-transparent text-slate-400"
                }`}
                onClick={() => setTab("transcript")}
              >
                原文
              </button>
              <button
                type="button"
                className={`border-b-2 pb-3 transition ${
                  tab === "notes"
                    ? "border-blue-500 font-semibold text-blue-600"
                    : "border-transparent text-slate-400"
                }`}
                onClick={() => setTab("notes")}
              >
                笔记
              </button>
            </div>

            <div className="flex items-center gap-4 pb-3 text-sm text-slate-400">
              <span className="hidden sm:inline">流利英语秘籍</span>
              <button
                type="button"
                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                onClick={() => setShowManager(true)}
              >
                全部字幕 / 编辑字幕
              </button>
            </div>
          </div>
        </div>

        {tab === "transcript" ? (
          <div ref={listRef} className="h-full min-h-0 flex-1 overflow-y-auto px-8 pb-6 pt-[26px]">
            <div className="m-0 w-full max-w-none">
              <header className="mb-3">
                <h1 className="mb-3 text-[30px] font-semibold leading-[1.2] tracking-[-0.03em] text-slate-800">
                  Why your English is BETTER than you think
                </h1>
                <p className="text-[13px] text-slate-400">
                  {articleMeta.wordCount}词 · {articleMeta.wordsPerMinute}词/分钟 · 词汇量{articleMeta.vocabularyCount}
                </p>
              </header>

              <div className="grid grid-cols-1 gap-y-3 pb-8 lg:grid-cols-2 lg:gap-x-[72px]">
                {items.map((subtitle) => {
                  const isActive = subtitle.id === currentSubtitle.id;
                  const isExpanded = Boolean(analysisExpanded[subtitle.id]);

                  return (
                    <article
                      key={subtitle.id}
                      ref={(node) => {
                        itemRefs.current[subtitle.id] = node;
                      }}
                      className={`px-0 py-1 transition ${
                        isActive ? "bg-transparent" : "bg-transparent"
                      }`}
                    >
                      <button
                        type="button"
                        className="block w-full text-left"
                        onClick={() => onJump(subtitle.startTime)}
                      >
                        <p
                          className={`whitespace-pre-line font-serif text-[23px] leading-[1.45] tracking-[0.01em] ${
                            isActive ? "text-blue-600" : "text-slate-700"
                          }`}
                        >
                          {renderSentence(subtitle, onWordClick, isActive)}
                        </p>
                        <p className="mt-2 whitespace-pre-line text-[15px] leading-[1.75] text-slate-400">
                          {subtitle.chinese}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            className="text-[14px] text-slate-300 transition hover:text-blue-500"
                            onClick={(event) => {
                              event.stopPropagation();
                              onToggleAnalysis(subtitle.id);
                            }}
                          >
                            解析
                          </button>
                          <button
                            type="button"
                            className="text-[14px] text-slate-300 transition hover:text-blue-500"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditSubtitle(subtitle);
                            }}
                          >
                            编辑
                          </button>
                        </div>
                      </button>

                      {isExpanded ? (
                        <div className="mt-4 rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-500">
                          <p className="font-semibold text-slate-700">语法结构</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.grammar}</p>
                          <p className="mt-3 font-semibold text-slate-700">重点短语</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.phrases.join(" / ")}</p>
                          <p className="mt-3 font-semibold text-slate-700">自然表达</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.naturalExpression}</p>
                          <p className="mt-3 font-semibold text-slate-700">中文解释</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.explanation}</p>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-7 py-7">
            <div className="mx-auto max-w-[1200px] rounded-[24px] border border-slate-200 bg-slate-50 px-6 py-6">
              <p className="text-[22px] font-semibold text-slate-800">学习笔记</p>
              <div className="mt-4 space-y-3 text-[16px] leading-8 text-slate-500">
                <p>1. 当前句会在双栏原文中高亮，并在原文容器内部自动保持上下文可见。</p>
                <p>2. 可点击任意句子跳转视频时间，点击带下划线的重点词查看释义。</p>
                <p>3. 打开“全部字幕 / 编辑字幕”后可导入、导出字幕 JSON 并逐句编辑。</p>
              </div>
            </div>
          </div>
        )}
      </section>

      {showManager ? (
        <>
          <div
            className="fixed inset-0 z-20 bg-slate-950/28 backdrop-blur-[2px]"
            onClick={() => setShowManager(false)}
          />
          <section className="fixed inset-x-6 inset-y-6 z-30 flex min-h-0 flex-col overflow-hidden rounded-[30px] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.18)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-xl font-semibold text-slate-800">全部字幕 / 编辑字幕</p>
                <p className="mt-1 text-sm text-slate-400">完整管理模式支持导入导出和逐句编辑。</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                  onClick={onExportSubtitles}
                >
                  导出字幕 JSON
                </button>
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                  onClick={() => importInputRef.current?.click()}
                >
                  导入字幕 JSON
                </button>
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                  onClick={() => setShowManager(false)}
                >
                  返回阅读
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onImportSubtitles(file);
                    }
                    event.target.value = "";
                  }}
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <div className="space-y-4">
                {items.map((subtitle) => {
                  const isActive = subtitle.id === currentSubtitle.id;
                  const isExpanded = Boolean(analysisExpanded[subtitle.id]);

                  return (
                    <article
                      key={subtitle.id}
                      className={`rounded-[20px] border px-5 py-5 transition ${
                        isActive ? "border-blue-200 bg-blue-50/70" : "border-slate-100 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex gap-4">
                        <div className="flex-1">
                          <button
                            type="button"
                            className="block w-full text-left"
                            onClick={() => onJump(subtitle.startTime)}
                          >
                            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">
                              {subtitle.startTime.toFixed(1)}s - {subtitle.endTime.toFixed(1)}s
                            </div>
                            <p className="mt-3 font-serif text-[28px] leading-[1.65] text-slate-800">
                              {renderSentence(subtitle, onWordClick, isActive)}
                            </p>
                            <p className="mt-2 text-[16px] leading-8 text-slate-400">{subtitle.chinese}</p>
                          </button>
                        </div>
                        <div className="flex shrink-0 items-start gap-2">
                          <button
                            type="button"
                            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                            onClick={() => onEditSubtitle(subtitle)}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:text-blue-600"
                            onClick={() => onToggleAnalysis(subtitle.id)}
                          >
                            解析
                          </button>
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="mt-4 rounded-[18px] bg-white px-4 py-4 text-sm text-slate-500 shadow-sm">
                          <p className="font-semibold text-slate-700">语法结构</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.grammar}</p>
                          <p className="mt-3 font-semibold text-slate-700">重点短语</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.phrases.join(" / ")}</p>
                          <p className="mt-3 font-semibold text-slate-700">自然表达</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.naturalExpression}</p>
                          <p className="mt-3 font-semibold text-slate-700">中文解释</p>
                          <p className="mt-1 leading-6">{subtitle.analysis.explanation}</p>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
