type StudyControlsProps = {
  playbackRate: number;
  isPlaying: boolean;
  readingMode: boolean;
  repeatMode: boolean;
  shadowingMode: boolean;
  trainingMode: boolean;
  activeSubtitleLabel: string;
  currentTimeLabel: string;
  durationLabel: string;
  progressPercent: number;
  onPlaybackRateChange: (value: number) => void;
  onToggleRepeatMode: () => void;
  onToggleReadingMode: () => void;
  onToggleShadowingMode: () => void;
  onToggleTrainingMode: () => void;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
};

function ControlChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`flex min-w-[88px] items-center justify-center text-center transition ${
        active ? "text-blue-600" : "text-slate-500 hover:text-slate-700"
      }`}
      onClick={onClick}
    >
      <span className="text-[13px] leading-5">{label}</span>
    </button>
  );
}

export function StudyControls({
  playbackRate,
  isPlaying,
  readingMode,
  repeatMode,
  shadowingMode,
  trainingMode,
  activeSubtitleLabel,
  currentTimeLabel,
  durationLabel,
  progressPercent,
  onPlaybackRateChange,
  onToggleRepeatMode,
  onToggleReadingMode,
  onToggleShadowingMode,
  onToggleTrainingMode,
  onTogglePlay,
  onPrevious,
  onNext,
}: StudyControlsProps) {
  return (
    <section className="h-[120px] overflow-hidden border-t border-slate-200 bg-white/95 px-6 py-2 backdrop-blur">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] text-slate-400">
            当前句：<span className="font-medium text-slate-700">{activeSubtitleLabel}</span>
          </p>

          <div className="grid w-[min(100%,860px)] grid-cols-5 gap-y-2 text-center text-slate-500">
            <div className="flex flex-col items-center gap-1">
              <label className="text-[12px] text-slate-500">倍速</label>
              <select
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[13px] font-medium text-slate-700 outline-none"
                value={playbackRate}
                onChange={(event) => onPlaybackRateChange(Number(event.target.value))}
              >
                {[0.75, 0.8, 1, 1.25, 1.5, 2].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}x
                  </option>
                ))}
              </select>
            </div>

            <ControlChip label={repeatMode ? "顺序播放" : "顺序播放"} active={repeatMode} onClick={onToggleRepeatMode} />
            <ControlChip label="阅读模式" active={readingMode} onClick={onToggleReadingMode} />
            <ControlChip label="跟读原文" active={shadowingMode} onClick={onToggleShadowingMode} />
            <ControlChip label="单词训练" active={trainingMode} onClick={onToggleTrainingMode} />
          </div>
        </div>

        <div className="mt-1.5">
          <div className="relative h-[3px] rounded-full bg-slate-200">
            <div
              className="absolute left-0 top-0 h-[3px] rounded-full bg-blue-400 transition-[width]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>{currentTimeLabel}</span>
            <span>{durationLabel}</span>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-3 items-center text-slate-700">
          <button
            type="button"
            className="justify-self-start text-[22px] font-light transition hover:text-blue-600"
            onClick={onPrevious}
          >
            |◀
          </button>
          <button
            type="button"
            className="justify-self-center rounded-full bg-slate-700 px-6 py-1.5 text-[17px] text-white transition hover:bg-slate-800"
            onClick={onTogglePlay}
          >
            {isPlaying ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            className="justify-self-end text-[22px] font-light transition hover:text-blue-600"
            onClick={onNext}
          >
            ▶|
          </button>
        </div>
      </div>
    </section>
  );
}
