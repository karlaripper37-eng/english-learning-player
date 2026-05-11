import json
import os
import shutil
import sys
from pathlib import Path

import imageio_ffmpeg

ffmpeg_executable = Path(imageio_ffmpeg.get_ffmpeg_exe())
ffmpeg_bin_dir = Path("/private/tmp/codex-whisper-bin")
ffmpeg_bin_dir.mkdir(parents=True, exist_ok=True)
ffmpeg_link = ffmpeg_bin_dir / "ffmpeg"
if ffmpeg_link.exists() or ffmpeg_link.is_symlink():
    ffmpeg_link.unlink()
shutil.copy2(ffmpeg_executable, ffmpeg_link)
ffmpeg_link.chmod(0o755)
os.environ["PATH"] = f"{ffmpeg_bin_dir}:{os.environ.get('PATH', '')}"

import whisper  # noqa: E402


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: scripts_transcribe_whisper.py <audio_path> <output_json>", file=sys.stderr)
        return 1

    audio_path = Path(sys.argv[1]).resolve()
    output_path = Path(sys.argv[2]).resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    model = whisper.load_model("tiny.en", download_root="/private/tmp/codex-whisper-models")
    result = model.transcribe(
        str(audio_path),
        language="en",
        task="transcribe",
        fp16=False,
        verbose=False,
        condition_on_previous_text=True,
    )

    subtitles = []
    for index, segment in enumerate(result.get("segments", []), start=1):
      english = " ".join(str(segment.get("text", "")).strip().split())
      if not english:
          continue
      subtitles.append(
          {
              "id": f"sub-{index:03d}",
              "startTime": round(float(segment["start"]), 2),
              "endTime": round(float(segment["end"]), 2),
              "english": english,
              "chinese": "",
              "keywords": [],
              "analysis": {},
          }
      )

    with output_path.open("w", encoding="utf-8") as file:
        json.dump(subtitles, file, ensure_ascii=False, indent=2)

    print(f"Wrote {len(subtitles)} subtitles to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
