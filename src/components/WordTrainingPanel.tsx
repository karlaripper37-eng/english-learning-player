import type { KeywordDetail, SubtitleItem } from "../types/subtitle";

type WordTrainingPanelProps = {
  subtitle: SubtitleItem;
  currentKeyword: KeywordDetail | null;
  currentIndex: number;
  total: number;
  revealed: boolean;
  masteredWords: string[];
  onClose: () => void;
  onReveal: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onMarkKnown: () => void;
};

export function WordTrainingPanel({
  subtitle,
  currentKeyword,
  currentIndex,
  total,
  revealed,
  masteredWords,
  onClose,
  onReveal,
  onNext,
  onPrevious,
  onMarkKnown,
}: WordTrainingPanelProps) {
  return (
    <>
      <div className="fixed inset-0 z-20 bg-slate-950/20 backdrop-blur-[2px]" onClick={onClose} />
      <section className="fixed inset-y-8 right-8 z-30 flex w-[400px] flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-lg font-semibold text-ink">单词训练</p>
            <p className="mt-1 text-xs text-mist">
              第 {currentIndex + 1} / {total} 个单词
            </p>
          </div>
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1 text-xs font-medium text-slate transition hover:border-accent hover:text-accent"
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <div className="border-b border-line bg-paper px-5 py-4">
          <p className="text-xs uppercase tracking-[0.2em] text-mist">
            {subtitle.startTime.toFixed(0)}s - {subtitle.endTime.toFixed(0)}s
          </p>
          <p className="mt-2 text-sm leading-6 text-ink">{subtitle.english}</p>
          <p className="mt-1 text-sm leading-6 text-mist">{subtitle.chinese}</p>
        </div>

        <div className="flex-1 px-5 py-5">
          {currentKeyword ? (
            <div className="flex h-full flex-col">
              <div className="rounded-[28px] border border-line bg-[linear-gradient(180deg,_#f8fbff,_#eef4ff)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold text-ink">{currentKeyword.word}</p>
                    <p className="mt-1 text-sm text-mist">{currentKeyword.phonetic}</p>
                  </div>
                  {masteredWords.includes(currentKeyword.word) ? (
                    <span className="rounded-full bg-accentSoft px-3 py-1 text-xs font-medium text-accent">
                      已掌握
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 space-y-3 text-sm leading-6 text-slate">
                  {revealed ? (
                    <>
                      <p>
                        <span className="font-semibold text-ink">释义：</span>
                        {currentKeyword.meaning}
                      </p>
                      <p>
                        <span className="font-semibold text-ink">例句：</span>
                        {currentKeyword.example}
                      </p>
                      <p>
                        <span className="font-semibold text-ink">翻译：</span>
                        {currentKeyword.exampleTranslation}
                      </p>
                    </>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-line bg-white/80 px-4 py-4 text-center text-slate">
                      先回想这个单词的意思，再点击“显示答案”。
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-slate transition hover:border-accent hover:text-accent"
                  onClick={onPrevious}
                >
                  上一个
                </button>
                <button
                  type="button"
                  className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate"
                  onClick={onReveal}
                >
                  {revealed ? "隐藏答案" : "显示答案"}
                </button>
                <button
                  type="button"
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-slate transition hover:border-accent hover:text-accent"
                  onClick={onMarkKnown}
                >
                  标记掌握
                </button>
                <button
                  type="button"
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-slate transition hover:border-accent hover:text-accent"
                  onClick={onNext}
                >
                  下一个
                </button>
              </div>

              <div className="mt-5 rounded-3xl border border-line bg-paper px-4 py-4 text-sm text-slate">
                <p className="font-semibold text-ink">训练建议</p>
                <p className="mt-2 leading-6">
                  先想中文，再尝试回忆音标和例句。能完整说出例句时，再标记掌握。
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-line bg-paper px-5 py-8 text-center text-sm text-slate">
              当前句没有关键词，切到下一句继续训练。
            </div>
          )}
        </div>
      </section>
    </>
  );
}
