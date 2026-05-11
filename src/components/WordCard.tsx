import type { KeywordDetail } from "../types/subtitle";

type WordCardProps = {
  keyword: KeywordDetail;
  position: { x: number; y: number };
  onClose: () => void;
};

export function WordCard({ keyword, position, onClose }: WordCardProps) {
  return (
    <div
      className="fixed z-30 w-[320px] rounded-3xl border border-line bg-white p-5 shadow-soft"
      style={{
        left: `${Math.min(position.x, window.innerWidth - 352)}px`,
        top: `${position.y}px`,
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xl font-semibold text-ink">{keyword.word}</p>
          <p className="mt-1 text-sm text-mist">{keyword.phonetic}</p>
        </div>
        <button
          type="button"
          className="rounded-full border border-line px-3 py-1 text-xs font-medium text-slate transition hover:border-accent hover:text-accent"
          onClick={onClose}
        >
          关闭
        </button>
      </div>
      <div className="mt-4 space-y-3 text-sm leading-6 text-slate">
        <p>
          <span className="font-semibold text-ink">中文释义：</span>
          {keyword.meaning}
        </p>
        <p>
          <span className="font-semibold text-ink">英文例句：</span>
          {keyword.example}
        </p>
        <p>
          <span className="font-semibold text-ink">中文例句翻译：</span>
          {keyword.exampleTranslation}
        </p>
      </div>
    </div>
  );
}
