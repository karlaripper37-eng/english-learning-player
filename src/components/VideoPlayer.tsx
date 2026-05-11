import type { RefObject } from "react";

type VideoPlayerProps = {
  src: string;
  videoRef: RefObject<HTMLVideoElement>;
  onTimeUpdate: (currentTime: number) => void;
  onLoadedMetadata: (duration: number) => void;
  onPlayingChange: (isPlaying: boolean) => void;
};

export function VideoPlayer({
  src,
  videoRef,
  onTimeUpdate,
  onLoadedMetadata,
  onPlayingChange,
}: VideoPlayerProps) {
  return (
    <section className="h-full max-h-[420px] min-h-[260px] w-full overflow-hidden bg-black">
      <div className="flex h-full w-full items-center justify-center overflow-hidden bg-black">
        <video
          ref={videoRef}
          className="block h-full w-full bg-black object-contain"
          controls
          playsInline
          preload="metadata"
          src={src}
          onLoadedMetadata={(event) => onLoadedMetadata(event.currentTarget.duration)}
          onTimeUpdate={(event) => onTimeUpdate(event.currentTarget.currentTime)}
          onPlay={() => onPlayingChange(true)}
          onPause={() => onPlayingChange(false)}
          onEnded={() => onPlayingChange(false)}
        >
          Your browser does not support the video tag.
        </video>
      </div>
    </section>
  );
}
