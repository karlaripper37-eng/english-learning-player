import { useEffect, useMemo, useRef, useState } from "react";
import { SubtitleEditorPanel } from "./components/SubtitleEditorPanel";
import { SubtitlePanel } from "./components/SubtitlePanel";
import { StudyControls } from "./components/StudyControls";
import { VideoPlayer } from "./components/VideoPlayer";
import { WordCard } from "./components/WordCard";
import { WordTrainingPanel } from "./components/WordTrainingPanel";
import { VIDEO_URL } from "./config/media";
import type { KeywordDetail, RawSubtitleItem, SubtitleItem } from "./types/subtitle";

const SUBTITLE_STORAGE_KEY = "english-learning-player.subtitles.v2";

type WordModalState = {
  open: boolean;
  keyword: KeywordDetail | null;
  position: { x: number; y: number } | null;
};

type TrainingState = {
  open: boolean;
  subtitle: SubtitleItem | null;
  keywordIndex: number;
  revealed: boolean;
  masteredWords: string[];
};

function formatTime(value: number) {
  const totalSeconds = Math.max(0, Math.floor(value));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function normalizeSubtitle(raw: RawSubtitleItem, index: number): SubtitleItem {
  return {
    id: raw.id || `sub-${String(index + 1).padStart(3, "0")}`,
    startTime: Number(raw.startTime) || 0,
    endTime: Number(raw.endTime) || 0,
    english: raw.english || "",
    chinese: raw.chinese ?? "",
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    analysis: {
      grammar: raw.analysis?.grammar ?? "",
      phrases: Array.isArray(raw.analysis?.phrases) ? raw.analysis.phrases : [],
      naturalExpression: raw.analysis?.naturalExpression ?? "",
      explanation: raw.analysis?.explanation ?? "",
    },
  };
}

function normalizeSubtitleCollection(rawItems: RawSubtitleItem[]) {
  return rawItems
    .map((item, index) => normalizeSubtitle(item, index))
    .filter((item) => item.english && /[A-Za-z]/.test(item.english) && item.endTime > item.startTime)
    .sort((left, right) => left.startTime - right.startTime);
}

function serializeSubtitles(items: SubtitleItem[]): RawSubtitleItem[] {
  return items.map((item) => ({
    id: item.id,
    startTime: item.startTime,
    endTime: item.endTime,
    english: item.english,
    chinese: item.chinese,
    keywords: item.keywords,
    analysis: item.analysis,
  }));
}

function findCurrentSubtitleIndex(items: SubtitleItem[], time: number) {
  if (items.length === 0) {
    return -1;
  }

  if (time <= items[0].startTime) {
    return 0;
  }

  for (let index = 0; index < items.length; index += 1) {
    const current = items[index];
    const next = items[index + 1];

    if (time >= current.startTime && time <= current.endTime) {
      return index;
    }

    if (next && time > current.endTime && time < next.startTime) {
      const distanceToCurrent = Math.abs(time - current.endTime);
      const distanceToNext = Math.abs(next.startTime - time);
      return distanceToCurrent <= distanceToNext ? index : index + 1;
    }
  }

  return items.length - 1;
}

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [subtitleItems, setSubtitleItems] = useState<SubtitleItem[]>([]);
  const [subtitleLoading, setSubtitleLoading] = useState(true);
  const [subtitleError, setSubtitleError] = useState("");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [readingMode, setReadingMode] = useState(false);
  const [repeatMode, setRepeatMode] = useState(false);
  const [shadowingMode, setShadowingMode] = useState(false);
  const [editorSubtitle, setEditorSubtitle] = useState<SubtitleItem | null>(null);
  const [wordModal, setWordModal] = useState<WordModalState>({
    open: false,
    keyword: null,
    position: null,
  });
  const [analysisExpanded, setAnalysisExpanded] = useState<Record<string, boolean>>({});
  const [trainingState, setTrainingState] = useState<TrainingState>({
    open: false,
    subtitle: null,
    keywordIndex: 0,
    revealed: false,
    masteredWords: [],
  });

  const currentSubtitleIndex = useMemo(
    () => findCurrentSubtitleIndex(subtitleItems, currentTime),
    [currentTime, subtitleItems],
  );

  const activeSubtitle = currentSubtitleIndex >= 0 ? subtitleItems[currentSubtitleIndex] : null;
  const activeSubtitleLabel =
    activeSubtitle || subtitleItems[0]
      ? `${formatTime((activeSubtitle ?? subtitleItems[0]).startTime)} · ${(activeSubtitle ?? subtitleItems[0]).english}`
      : "字幕未加载";
  const currentTrainingKeyword = trainingState.subtitle?.keywords[trainingState.keywordIndex] ?? null;
  const subtitleCoverage = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

  const persistSubtitles = (items: SubtitleItem[]) => {
    localStorage.setItem(SUBTITLE_STORAGE_KEY, JSON.stringify(serializeSubtitles(items)));
  };

  const applySubtitleItems = (items: SubtitleItem[]) => {
    setSubtitleItems(items);
    persistSubtitles(items);
    setSubtitleError("");
  };

  useEffect(() => {
    let cancelled = false;

    async function loadSubtitles() {
      setSubtitleLoading(true);
      setSubtitleError("");

      try {
        const response = await fetch("/subtitles/english.json");
        if (!response.ok) {
          throw new Error(`Failed to load subtitles: ${response.status}`);
        }

        const data = (await response.json()) as RawSubtitleItem[];
        if (!Array.isArray(data)) {
          throw new Error("Subtitle file is not an array.");
        }

        const storedValue = localStorage.getItem(SUBTITLE_STORAGE_KEY);
        let normalized = normalizeSubtitleCollection(data);

        if (storedValue) {
          try {
            normalized = normalizeSubtitleCollection(JSON.parse(storedValue) as RawSubtitleItem[]);
          } catch {
            localStorage.removeItem(SUBTITLE_STORAGE_KEY);
          }
        }

        if (cancelled) {
          return;
        }

        setSubtitleItems(normalized);
        setAnalysisExpanded({});
        setTrainingState({
          open: false,
          subtitle: normalized[0] ?? null,
          keywordIndex: 0,
          revealed: false,
          masteredWords: [],
        });
      } catch (error) {
        if (cancelled) {
          return;
        }

        setSubtitleError(error instanceof Error ? error.message : "Unknown subtitle loading error.");
      } finally {
        if (!cancelled) {
          setSubtitleLoading(false);
        }
      }
    }

    void loadSubtitles();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!videoRef.current) {
      return;
    }

    videoRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const close = () =>
      setWordModal({
        open: false,
        keyword: null,
        position: null,
      });

    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("resize", close);
    };
  }, []);

  useEffect(() => {
    if (!activeSubtitle) {
      return;
    }

    setTrainingState((current) => ({
      open: current.open,
      subtitle: activeSubtitle,
      keywordIndex:
        current.subtitle?.id === activeSubtitle.id
          ? Math.min(current.keywordIndex, Math.max(activeSubtitle.keywords.length - 1, 0))
          : 0,
      revealed: current.subtitle?.id === activeSubtitle.id ? current.revealed : false,
      masteredWords: current.subtitle?.id === activeSubtitle.id ? current.masteredWords : [],
    }));
  }, [activeSubtitle]);

  useEffect(() => {
    if (!videoRef.current || !activeSubtitle) {
      return;
    }

    if (shadowingMode && currentTime >= activeSubtitle.endTime) {
      videoRef.current.pause();
      videoRef.current.currentTime = activeSubtitle.startTime;
      setCurrentTime(activeSubtitle.startTime);
      setIsPlaying(false);
      return;
    }

    if (repeatMode && !shadowingMode && currentTime >= activeSubtitle.endTime) {
      videoRef.current.currentTime = activeSubtitle.startTime;
      setCurrentTime(activeSubtitle.startTime);
      void videoRef.current.play();
      setIsPlaying(true);
    }
  }, [activeSubtitle, currentTime, repeatMode, shadowingMode]);

  const jumpToTime = (time: number) => {
    if (!videoRef.current) {
      return;
    }

    videoRef.current.currentTime = time;
    setCurrentTime(time);
    if (shadowingMode) {
      videoRef.current.pause();
      setIsPlaying(false);
      return;
    }

    void videoRef.current.play();
    setIsPlaying(true);
  };

  const togglePlay = () => {
    if (!videoRef.current) {
      return;
    }

    if (videoRef.current.paused) {
      if (shadowingMode && activeSubtitle) {
        videoRef.current.currentTime = activeSubtitle.startTime;
        setCurrentTime(activeSubtitle.startTime);
      }
      void videoRef.current.play();
      setIsPlaying(true);
      return;
    }

    videoRef.current.pause();
    setIsPlaying(false);
  };

  const goToRelativeSentence = (direction: -1 | 1) => {
    const normalizedIndex = currentSubtitleIndex >= 0 ? currentSubtitleIndex : 0;
    const nextIndex = Math.min(Math.max(normalizedIndex + direction, 0), subtitleItems.length - 1);
    const target = subtitleItems[nextIndex];

    if (target) {
      jumpToTime(target.startTime);
    }
  };

  const toggleShadowingMode = () => {
    const nextValue = !shadowingMode;
    setShadowingMode(nextValue);

    if (!videoRef.current) {
      return;
    }

    if (nextValue) {
      videoRef.current.pause();
      setIsPlaying(false);
      if (activeSubtitle) {
        videoRef.current.currentTime = activeSubtitle.startTime;
        setCurrentTime(activeSubtitle.startTime);
      }
    }
  };

  const toggleTrainingMode = () => {
    setTrainingState((current) => ({
      open: !current.open,
      subtitle: activeSubtitle ?? current.subtitle,
      keywordIndex: 0,
      revealed: false,
      masteredWords: current.subtitle?.id === activeSubtitle?.id ? current.masteredWords : [],
    }));
  };

  const moveTrainingKeyword = (direction: -1 | 1) => {
    setTrainingState((current) => {
      const totalKeywords = current.subtitle?.keywords.length ?? 0;
      if (totalKeywords === 0) {
        return current;
      }

      return {
        ...current,
        keywordIndex: (current.keywordIndex + direction + totalKeywords) % totalKeywords,
        revealed: false,
      };
    });
  };

  const toggleRevealTrainingAnswer = () => {
    setTrainingState((current) => ({
      ...current,
      revealed: !current.revealed,
    }));
  };

  const markTrainingWordKnown = () => {
    if (!currentTrainingKeyword) {
      return;
    }

    setTrainingState((current) => ({
      ...current,
      masteredWords: current.masteredWords.includes(currentTrainingKeyword.word)
        ? current.masteredWords
        : [...current.masteredWords, currentTrainingKeyword.word],
      revealed: true,
    }));
  };

  const handleSaveSubtitle = (subtitleId: string, payload: RawSubtitleItem) => {
    const updatedItems = normalizeSubtitleCollection(
      subtitleItems.map((item) =>
        item.id === subtitleId
          ? {
              ...payload,
              id: subtitleId,
            }
          : {
              ...item,
              analysis: item.analysis,
            },
      ),
    );

    applySubtitleItems(updatedItems);
    setEditorSubtitle(updatedItems.find((item) => item.id === subtitleId) ?? null);
  };

  const handleExportSubtitles = () => {
    const blob = new Blob([JSON.stringify(serializeSubtitles(subtitleItems), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "edited-subtitles.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubtitles = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as RawSubtitleItem[];
      if (!Array.isArray(parsed)) {
        throw new Error("Imported subtitle JSON must be an array.");
      }

      const normalized = normalizeSubtitleCollection(parsed);
      applySubtitleItems(normalized);
      setAnalysisExpanded({});
      setEditorSubtitle(null);
      setTrainingState({
        open: false,
        subtitle: normalized[0] ?? null,
        keywordIndex: 0,
        revealed: false,
        masteredWords: [],
      });
    } catch (error) {
      setSubtitleError(error instanceof Error ? error.message : "字幕导入失败。");
    }
  };

  return (
    <div className="grid h-[100dvh] w-screen overflow-hidden bg-white text-ink [grid-template-rows:minmax(260px,40dvh)_1fr_120px]">
      <main className="contents">
        <VideoPlayer
          src={VIDEO_URL}
          videoRef={videoRef}
          onTimeUpdate={setCurrentTime}
          onLoadedMetadata={setDuration}
          onPlayingChange={setIsPlaying}
        />

        <section className="min-h-0 overflow-hidden bg-white">
          {subtitleLoading ? (
            <section className="flex h-full items-center justify-center bg-white px-6 py-8">
              <p className="text-lg font-semibold text-ink">正在加载真实字幕...</p>
            </section>
          ) : subtitleError ? (
            <section className="flex h-full items-center justify-center bg-rose-50 px-6 py-8">
              <div>
                <p className="text-lg font-semibold text-rose-700">字幕加载或导入失败</p>
                <p className="mt-2 text-sm leading-6 text-rose-600">{subtitleError}</p>
              </div>
            </section>
          ) : subtitleItems.length === 0 || !activeSubtitle ? (
            <section className="flex h-full items-center justify-center bg-white px-6 py-8">
              <div>
                <p className="text-lg font-semibold text-ink">没有可显示的字幕</p>
                <p className="mt-2 text-sm leading-6 text-slate">请导入有效字幕 JSON，或检查字幕源文件内容。</p>
              </div>
            </section>
          ) : (
            <SubtitlePanel
              items={subtitleItems}
              currentSubtitle={activeSubtitle}
              analysisExpanded={analysisExpanded}
              duration={duration}
              onEditSubtitle={setEditorSubtitle}
              onExportSubtitles={handleExportSubtitles}
              onImportSubtitles={(file) => {
                void handleImportSubtitles(file);
              }}
              onJump={jumpToTime}
              onToggleAnalysis={(id) =>
                setAnalysisExpanded((current) => ({
                  ...current,
                  [id]: !current[id],
                }))
              }
              onWordClick={(keyword, rect) =>
                setWordModal({
                  open: true,
                  keyword,
                  position: {
                    x: rect.left,
                    y: rect.bottom + 12,
                  },
                })
              }
            />
          )}
        </section>

        <div className="h-[120px] overflow-hidden">
          <StudyControls
            playbackRate={playbackRate}
            isPlaying={isPlaying}
            readingMode={readingMode}
            repeatMode={repeatMode}
            shadowingMode={shadowingMode}
            trainingMode={trainingState.open}
            activeSubtitleLabel={activeSubtitleLabel}
            currentTimeLabel={formatTime(currentTime)}
            durationLabel={formatTime(duration)}
            progressPercent={subtitleCoverage}
            onPlaybackRateChange={setPlaybackRate}
            onToggleRepeatMode={() => setRepeatMode((value) => !value)}
            onToggleReadingMode={() => setReadingMode((value) => !value)}
            onToggleShadowingMode={toggleShadowingMode}
            onToggleTrainingMode={toggleTrainingMode}
            onTogglePlay={togglePlay}
            onPrevious={() => goToRelativeSentence(-1)}
            onNext={() => goToRelativeSentence(1)}
          />
        </div>
      </main>

      <SubtitleEditorPanel
        subtitle={editorSubtitle}
        onClose={() => setEditorSubtitle(null)}
        onSave={handleSaveSubtitle}
      />

      {trainingState.open && trainingState.subtitle ? (
        <WordTrainingPanel
          subtitle={trainingState.subtitle}
          currentKeyword={currentTrainingKeyword}
          currentIndex={trainingState.keywordIndex}
          total={Math.max(trainingState.subtitle.keywords.length, 1)}
          revealed={trainingState.revealed}
          masteredWords={trainingState.masteredWords}
          onClose={toggleTrainingMode}
          onReveal={toggleRevealTrainingAnswer}
          onNext={() => moveTrainingKeyword(1)}
          onPrevious={() => moveTrainingKeyword(-1)}
          onMarkKnown={markTrainingWordKnown}
        />
      ) : null}

      {wordModal.open && wordModal.keyword && wordModal.position ? (
        <>
          <div
            className="fixed inset-0 z-20 bg-transparent"
            onClick={() =>
              setWordModal({
                open: false,
                keyword: null,
                position: null,
              })
            }
          />
          <WordCard
            keyword={wordModal.keyword}
            position={wordModal.position}
            onClose={() =>
              setWordModal({
                open: false,
                keyword: null,
                position: null,
              })
            }
          />
        </>
      ) : null}
    </div>
  );
}

export default App;
