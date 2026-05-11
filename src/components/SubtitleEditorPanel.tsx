import { useEffect, useState } from "react";
import type { RawSubtitleItem, SubtitleItem } from "../types/subtitle";

type SubtitleEditorPanelProps = {
  subtitle: SubtitleItem | null;
  onClose: () => void;
  onSave: (subtitleId: string, payload: RawSubtitleItem) => void;
};

type FormState = {
  startTime: string;
  endTime: string;
  english: string;
  chinese: string;
  keywords: string;
  analysis: string;
};

function createFormState(subtitle: SubtitleItem): FormState {
  return {
    startTime: String(subtitle.startTime),
    endTime: String(subtitle.endTime),
    english: subtitle.english,
    chinese: subtitle.chinese,
    keywords: JSON.stringify(subtitle.keywords, null, 2),
    analysis: JSON.stringify(subtitle.analysis, null, 2),
  };
}

export function SubtitleEditorPanel({
  subtitle,
  onClose,
  onSave,
}: SubtitleEditorPanelProps) {
  const [formState, setFormState] = useState<FormState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!subtitle) {
      setFormState(null);
      setError("");
      return;
    }

    setFormState(createFormState(subtitle));
    setError("");
  }, [subtitle]);

  if (!subtitle || !formState) {
    return null;
  }

  const updateField = (field: keyof FormState, value: string) => {
    setFormState((current) => (current ? { ...current, [field]: value } : current));
  };

  const handleSave = () => {
    const startTime = Number(formState.startTime);
    const endTime = Number(formState.endTime);

    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
      setError("请确认开始和结束时间为有效数字，且结束时间大于开始时间。");
      return;
    }

    try {
      const keywords = JSON.parse(formState.keywords) as RawSubtitleItem["keywords"];
      const analysis = JSON.parse(formState.analysis) as RawSubtitleItem["analysis"];

      if (!Array.isArray(keywords)) {
        throw new Error("keywords must be an array");
      }

      onSave(subtitle.id, {
        id: subtitle.id,
        startTime,
        endTime,
        english: formState.english.trim(),
        chinese: formState.chinese.trim(),
        keywords,
        analysis,
      });
      setError("");
    } catch {
      setError("`keywords` 和 `analysis` 需要是合法 JSON。");
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="fixed inset-y-4 right-4 z-40 flex w-[min(520px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-lg font-semibold text-ink">编辑字幕</p>
            <p className="mt-1 text-xs text-mist">修改后会立即更新页面并写入本地缓存。</p>
          </div>
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1 text-xs font-medium text-slate transition hover:border-accent hover:text-accent"
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-ink">startTime</span>
              <input
                type="number"
                step="0.01"
                className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-accent"
                value={formState.startTime}
                onChange={(event) => updateField("startTime", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">endTime</span>
              <input
                type="number"
                step="0.01"
                className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-accent"
                value={formState.endTime}
                onChange={(event) => updateField("endTime", event.target.value)}
              />
            </label>
          </div>

          <label className="mt-4 block">
            <span className="text-sm font-medium text-ink">english</span>
            <textarea
              rows={4}
              className="mt-2 w-full rounded-3xl border border-line bg-paper px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-accent"
              value={formState.english}
              onChange={(event) => updateField("english", event.target.value)}
            />
          </label>

          <label className="mt-4 block">
            <span className="text-sm font-medium text-ink">chinese</span>
            <textarea
              rows={4}
              className="mt-2 w-full rounded-3xl border border-line bg-paper px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-accent"
              value={formState.chinese}
              onChange={(event) => updateField("chinese", event.target.value)}
            />
          </label>

          <label className="mt-4 block">
            <span className="text-sm font-medium text-ink">keywords</span>
            <textarea
              rows={10}
              className="mt-2 w-full rounded-3xl border border-line bg-paper px-4 py-3 font-mono text-xs leading-6 text-ink outline-none transition focus:border-accent"
              value={formState.keywords}
              onChange={(event) => updateField("keywords", event.target.value)}
            />
          </label>

          <label className="mt-4 block">
            <span className="text-sm font-medium text-ink">analysis</span>
            <textarea
              rows={10}
              className="mt-2 w-full rounded-3xl border border-line bg-paper px-4 py-3 font-mono text-xs leading-6 text-ink outline-none transition focus:border-accent"
              value={formState.analysis}
              onChange={(event) => updateField("analysis", event.target.value)}
            />
          </label>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
              {error}
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-line px-5 py-4">
          <button
            type="button"
            className="rounded-full border border-line px-4 py-2 text-sm font-medium text-slate transition hover:border-accent hover:text-accent"
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate"
            onClick={handleSave}
          >
            保存字幕
          </button>
        </div>
      </aside>
    </>
  );
}
