import argparse
import json
import math
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import OrderedDict
from dataclasses import dataclass
from difflib import SequenceMatcher
from pathlib import Path
from typing import Optional

import cv2
from rapidocr_onnxruntime import RapidOCR

VIDEO_PATH = Path("clean-video.mp4")
OUTPUT_PATH = Path("public/subtitles/english.json")
GUIDE_PATH = Path("public/subtitles/english.json")
SAMPLE_STEP = 0.5
TRANSLATE_SEPARATOR = "\nZXCVSEPZXCV\n"
STOPWORDS = {
    "a",
    "about",
    "all",
    "am",
    "an",
    "and",
    "any",
    "are",
    "as",
    "at",
    "be",
    "been",
    "but",
    "by",
    "can",
    "could",
    "did",
    "do",
    "does",
    "for",
    "from",
    "get",
    "go",
    "gonna",
    "got",
    "had",
    "has",
    "have",
    "he",
    "her",
    "here",
    "him",
    "his",
    "how",
    "i",
    "if",
    "in",
    "into",
    "is",
    "it",
    "its",
    "just",
    "know",
    "like",
    "make",
    "me",
    "more",
    "my",
    "no",
    "not",
    "of",
    "oh",
    "ok",
    "okay",
    "on",
    "one",
    "or",
    "our",
    "out",
    "see",
    "she",
    "so",
    "that",
    "the",
    "their",
    "them",
    "there",
    "they",
    "this",
    "to",
    "up",
    "us",
    "want",
    "was",
    "we",
    "well",
    "were",
    "what",
    "when",
    "who",
    "will",
    "with",
    "would",
    "yeah",
    "you",
    "your",
}
TRANSLATION_OVERRIDES = {
    "Yay!": "太好了！",
    "Jesus!": "天啊！",
    "It's ok.": "没事。",
    "It's okay.": "没事。",
    "Yeah.": "嗯。",
    "There.": "好了。",
    "No more pain.": "不疼了。",
}


@dataclass
class Sample:
    time: float
    text: str


def normalize_text(text: str) -> str:
    text = text.lower()
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"[^a-z0-9 ]+", "", text)
    return text.strip()


def similar_text(left: str, right: str) -> float:
    return SequenceMatcher(None, normalize_text(left), normalize_text(right)).ratio()


def clean_ocr_line(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    text = text.replace("|", " ")
    text = text.replace("’", "'").replace("‘", "'")
    text = text.replace("“", '"').replace("”", '"')
    text = text.replace("—", "-")
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"^[^A-Za-z0-9\"']+", "", text)
    text = re.sub(r"[^A-Za-z0-9?!.,'\":;\-\)\]]+$", "", text)
    text = re.sub(r"\.{2,}", "...", text)
    text = text.replace(" ,", ",").replace(" .", ".").replace(" ?", "?").replace(" !", "!")
    text = re.sub(r"\bI m\b", "I'm", text)
    text = re.sub(r"\bIt s\b", "It's", text)
    text = re.sub(r"\bHe s\b", "He's", text)
    text = re.sub(r"\bShe s\b", "She's", text)
    text = re.sub(r"\bWe re\b", "We're", text)
    text = re.sub(r"\bThey re\b", "They're", text)
    text = re.sub(r"\bsorry\.\s*sorry\b", "sorry", text, flags=re.IGNORECASE)
    if len(re.sub(r"[^A-Za-z]", "", text)) < 2:
        return ""
    return text.strip()


def normalize_multiline_text(text: str) -> str:
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    if not lines:
        return ""
    merged = [lines[0]]
    for line in lines[1:]:
        if re.search(r"\b[a-zA-Z]$", merged[-1]) or (line and line[0].islower()):
            merged[-1] = f"{merged[-1]} {line}".replace("  ", " ")
        else:
            merged.append(line)
    return "\n".join(merged)


def extract_english_text(frame, ocr: RapidOCR) -> str:
    height = frame.shape[0]
    crop = frame[int(height * 0.72) :, :, :]
    result, _ = ocr(crop)
    if not result:
        return ""

    english_lines = []
    ordered = sorted(result, key=lambda item: min(point[1] for point in item[0]))
    for box, text, score in ordered:
        if score < 0.5:
            continue
        if not re.search(r"[A-Za-z]", text):
            continue
        cleaned = clean_ocr_line(text)
        if not cleaned:
            continue
        if len(cleaned) <= 2 and cleaned.upper() == cleaned:
            continue
        english_lines.append(cleaned)

    if not english_lines:
        return ""

    deduped = []
    for line in english_lines:
        if not deduped or normalize_text(deduped[-1]) != normalize_text(line):
            deduped.append(line)
    return normalize_multiline_text("\n".join(deduped).strip())


def candidate_score(text: str) -> tuple[int, int, int]:
    letters = len(re.findall(r"[A-Za-z]", text))
    punctuation = len(re.findall(r"[,.?!]", text))
    starts_upper = int(bool(text) and text[0].isupper())
    return (letters + punctuation * 2, starts_upper, -text.count("|"))


def stabilize_samples(samples: list[Sample]) -> list[Sample]:
    stabilized = samples[:]
    for index in range(1, len(stabilized) - 1):
        prev_text = stabilized[index - 1].text
        current_text = stabilized[index].text
        next_text = stabilized[index + 1].text

        if not prev_text and next_text and similar_text(current_text, next_text) > 0.9:
            stabilized[index] = Sample(stabilized[index].time, next_text)
            continue

        if prev_text and not current_text and similar_text(prev_text, next_text) > 0.9:
            stabilized[index] = Sample(stabilized[index].time, prev_text)
            continue

        if prev_text and next_text and similar_text(prev_text, next_text) > 0.9 and similar_text(current_text, prev_text) < 0.55:
            stabilized[index] = Sample(stabilized[index].time, prev_text)

    return stabilized


def samples_to_segments(samples: list[Sample], sample_step: float) -> list[dict]:
    segments: list[dict] = []
    current_text = ""
    start_time = 0.0
    last_time = 0.0

    def flush(end_time: float):
        nonlocal current_text, start_time, last_time
        if not current_text:
            return
        text = current_text.strip()
        if text:
            segments.append(
                {
                    "startTime": round(max(0.0, start_time), 2),
                    "endTime": round(max(start_time + 0.4, end_time), 2),
                    "english": text,
                }
            )
        current_text = ""
        start_time = 0.0
        last_time = 0.0

    for sample in samples:
        text = sample.text.strip()
        if current_text and text and similar_text(current_text, text) > 0.88:
            last_time = sample.time
            if len(normalize_text(text)) > len(normalize_text(current_text)):
                current_text = text
            continue

        if current_text and not text:
            flush(last_time + sample_step / 2)
            continue

        if not current_text and text:
            current_text = text
            start_time = max(0.0, sample.time - sample_step / 2)
            last_time = sample.time
            continue

        if current_text and text:
            flush(last_time + sample_step / 2)
            current_text = text
            start_time = max(0.0, sample.time - sample_step / 2)
            last_time = sample.time

    if current_text:
        flush(last_time + sample_step / 2)

    merged: list[dict] = []
    for segment in segments:
        if (
            merged
            and segment["startTime"] - merged[-1]["endTime"] <= sample_step + 0.05
            and similar_text(segment["english"], merged[-1]["english"]) > 0.9
        ):
            merged[-1]["endTime"] = segment["endTime"]
            if len(segment["english"]) > len(merged[-1]["english"]):
                merged[-1]["english"] = segment["english"]
            continue
        merged.append(segment)

    return merged


def fetch_translation(text: str, source: str, target: str) -> str:
    url = (
        "https://translate.googleapis.com/translate_a/single"
        f"?client=gtx&sl={source}&tl={target}&dt=t&q={urllib.parse.quote(text)}"
    )
    with urllib.request.urlopen(url, timeout=30) as response:
        payload = json.loads(response.read().decode("utf-8"))
    return "".join(part[0] for part in payload[0])


def batch_translate(texts: list[str], source: str = "en", target: str = "zh-CN", batch_size: int = 20) -> dict[str, str]:
    mapping: dict[str, str] = {}
    for start_index in range(0, len(texts), batch_size):
        chunk = texts[start_index : start_index + batch_size]
        merged = TRANSLATE_SEPARATOR.join(chunk)
        translated = fetch_translation(merged, source=source, target=target)
        parts = translated.split("ZXCVSEPZXCV")
        if len(parts) != len(chunk):
            parts = [fetch_translation(text, source=source, target=target) for text in chunk]
        for original, translated_text in zip(chunk, parts):
            mapping[original] = translated_text.strip()
        time.sleep(0.2)
    return mapping


def naturalize_translation(english: str, chinese: str) -> str:
    if english in TRANSLATION_OVERRIDES:
        return TRANSLATION_OVERRIDES[english]
    chinese = chinese.replace(" ，", "，").replace(" 。", "。").replace(" ？", "？").replace(" ！", "！")
    chinese = chinese.replace("我没有耐心", "我对").replace("无用的东西", "没用的事")
    chinese = chinese.replace("你还好吗？", "你没事吧？")
    chinese = chinese.replace("在家吗？", "在家没有。")
    chinese = chinese.strip()
    return chinese


def choose_keywords(text: str) -> list[str]:
    words = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", text)
    ordered = []
    for word in words:
        lowered = word.lower()
        if lowered in STOPWORDS or len(lowered) < 4:
            continue
        if lowered not in [item.lower() for item in ordered]:
            ordered.append(word)
    if not ordered:
        return []
    return ordered[:1]


def build_analysis(english: str, chinese: str, keywords: list[str]) -> dict:
    stripped = english.replace("\n", " ").strip()
    if stripped.endswith("?"):
        grammar = "疑问句，适合注意句尾升调和重音位置。"
    elif stripped.startswith("-"):
        grammar = "对话句，适合练习口语里的接话节奏。"
    else:
        grammar = "陈述句，适合连读、停顿和语调模仿。"
    return {
        "grammar": grammar,
        "phrases": keywords,
        "naturalExpression": stripped,
        "explanation": chinese,
    }


def scan_video(max_duration: Optional[float] = None) -> list[dict]:
    cap = cv2.VideoCapture(str(VIDEO_PATH))
    if not cap.isOpened():
        raise RuntimeError(f"Unable to open video: {VIDEO_PATH}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    duration = frame_count / fps if frame_count else 0
    if max_duration is not None:
        duration = min(duration, max_duration)

    ocr = RapidOCR()
    samples: list[Sample] = []
    total_steps = max(1, math.ceil(duration / SAMPLE_STEP))

    for step_index in range(total_steps):
        timestamp = round(step_index * SAMPLE_STEP, 2)
        cap.set(cv2.CAP_PROP_POS_MSEC, timestamp * 1000)
        ok, frame = cap.read()
        if not ok:
            continue
        text = extract_english_text(frame, ocr)
        samples.append(Sample(timestamp, text))
        if step_index % 100 == 0:
            print(f"scanned {timestamp:.1f}s / {duration:.1f}s", flush=True)

    cap.release()
    return samples_to_segments(stabilize_samples(samples), SAMPLE_STEP)


def refine_segments(segments: list[dict]) -> list[dict]:
    cap = cv2.VideoCapture(str(VIDEO_PATH))
    if not cap.isOpened():
        return segments

    ocr = RapidOCR()
    refined: list[dict] = []
    for index, segment in enumerate(segments):
        duration = max(0.5, segment["endTime"] - segment["startTime"])
        sample_points = [
            segment["startTime"] + duration * 0.18,
            segment["startTime"] + duration * 0.5,
            segment["startTime"] + duration * 0.82,
        ]
        candidates = [segment["english"]]
        for point in sample_points:
            cap.set(cv2.CAP_PROP_POS_MSEC, point * 1000)
            ok, frame = cap.read()
            if not ok:
                continue
            text = extract_english_text(frame, ocr)
            if text:
                candidates.append(text)

        compatible = [candidate for candidate in candidates if similar_text(candidate, segment["english"]) > 0.45]
        pool = compatible or [segment["english"]]
        best = max(pool, key=candidate_score)
        if (
            refined
            and best
            and best[0].islower()
            and segment["startTime"] - refined[-1]["endTime"] <= 0.8
            and refined[-1]["english"].endswith(("...", "—", "-"))
        ):
            best = segment["english"]

        refined.append(
            {
                "startTime": segment["startTime"],
                "endTime": segment["endTime"],
                "english": best,
            }
        )

        if index % 100 == 0:
            print(f"refined {index + 1} / {len(segments)}")

    cap.release()
    deduped: list[dict] = []
    for segment in refined:
        if (
            deduped
            and segment["startTime"] - deduped[-1]["endTime"] <= 0.75
            and similar_text(segment["english"], deduped[-1]["english"]) > 0.92
        ):
            deduped[-1]["endTime"] = segment["endTime"]
            continue
        deduped.append(segment)
    return deduped


def ocr_from_guided_segments() -> list[dict]:
    guide_items = json.loads(GUIDE_PATH.read_text(encoding="utf-8"))
    return ocr_subset(guide_items, 0, len(guide_items))


def ocr_subset(guide_items: list[dict], start_index: int, end_index: int) -> list[dict]:
    subset = guide_items[start_index:end_index]
    cap = cv2.VideoCapture(str(VIDEO_PATH))
    if not cap.isOpened():
        raise RuntimeError(f"Unable to open video: {VIDEO_PATH}")

    ocr = RapidOCR()
    collected: list[dict] = []

    for index, item in enumerate(subset, start=start_index):
        start_time = float(item.get("startTime", 0))
        end_time = float(item.get("endTime", 0))
        duration = max(0.45, end_time - start_time)
        sample_ratios = [0.1, 0.45, 0.8] if duration >= 1.6 else [0.25, 0.7]
        sample_points = [start_time + duration * ratio for ratio in sample_ratios]
        candidates = []
        for point in sample_points:
            cap.set(cv2.CAP_PROP_POS_MSEC, point * 1000)
            ok, frame = cap.read()
            if not ok:
                continue
            text = extract_english_text(frame, ocr)
            candidates.append(text)

        if not any(candidates):
            fallback = clean_ocr_line(str(item.get("english", "")))
            if fallback:
                collected.append(
                    {
                        "startTime": round(start_time, 2),
                        "endTime": round(end_time, 2),
                        "english": fallback,
                    }
                )
            continue

        boundaries = [start_time]
        for left, right in zip(sample_points, sample_points[1:]):
            boundaries.append(round((left + right) / 2, 2))
        boundaries.append(end_time)

        chunk_segments = []
        for sample_index, text in enumerate(candidates):
            english = text.strip()
            if not english:
                continue
            if chunk_segments and similar_text(chunk_segments[-1]["english"], english) > 0.9:
                chunk_segments[-1]["endTime"] = boundaries[sample_index + 1]
                if candidate_score(english) > candidate_score(chunk_segments[-1]["english"]):
                    chunk_segments[-1]["english"] = english
                continue
            chunk_segments.append(
                {
                    "startTime": round(boundaries[sample_index], 2),
                    "endTime": round(boundaries[sample_index + 1], 2),
                    "english": english,
                }
            )

        if not chunk_segments:
            fallback = clean_ocr_line(str(item.get("english", "")))
            if fallback:
                chunk_segments.append(
                    {
                        "startTime": round(start_time, 2),
                        "endTime": round(end_time, 2),
                        "english": fallback,
                    }
                )

        collected.extend(chunk_segments)

        if (index - start_index + 1) % 25 == 0:
            print(f"ocr guided {index + 1} / {end_index}", flush=True)

    cap.release()

    merged: list[dict] = []
    for segment in collected:
        if (
            merged
            and segment["startTime"] - merged[-1]["endTime"] <= 0.75
            and similar_text(segment["english"], merged[-1]["english"]) > 0.92
        ):
            merged[-1]["endTime"] = segment["endTime"]
            if candidate_score(segment["english"]) > candidate_score(merged[-1]["english"]):
                merged[-1]["english"] = segment["english"]
            continue
        merged.append(segment)

    return merged


def build_output(segments: list[dict]) -> list[dict]:
    english_texts = list(OrderedDict((segment["english"], None) for segment in segments).keys())
    chinese_map = batch_translate(english_texts)

    keyword_words = list(
        OrderedDict(
            (word.lower(), word)
            for segment in segments
            for word in choose_keywords(segment["english"])
        ).values()
    )
    keyword_translation_map = batch_translate(keyword_words) if keyword_words else {}

    output = []
    for index, segment in enumerate(segments, start=1):
        english = segment["english"]
        chinese = naturalize_translation(english, chinese_map.get(english, ""))
        keyword_list = []
        for word in choose_keywords(english):
            keyword_list.append(
                {
                    "word": word,
                    "phonetic": "",
                    "meaning": naturalize_translation(word, keyword_translation_map.get(word, "")),
                    "example": english.replace("\n", " "),
                    "exampleTranslation": chinese.replace("\n", " "),
                }
            )

        output.append(
            {
                "id": f"sub-{index:04d}",
                "startTime": segment["startTime"],
                "endTime": segment["endTime"],
                "english": english,
                "chinese": chinese,
                "keywords": keyword_list,
                "analysis": build_analysis(english, chinese, [item["word"] for item in keyword_list]),
            }
        )

    return output


def merge_segment_lists(segment_lists: list[list[dict]]) -> list[dict]:
    combined = sorted((segment for segments in segment_lists for segment in segments), key=lambda item: item["startTime"])
    merged: list[dict] = []
    for segment in combined:
        if not segment.get("english"):
            continue
        if (
            merged
            and segment["startTime"] - merged[-1]["endTime"] <= 0.75
            and similar_text(segment["english"], merged[-1]["english"]) > 0.92
        ):
            merged[-1]["endTime"] = max(merged[-1]["endTime"], segment["endTime"])
            if candidate_score(segment["english"]) > candidate_score(merged[-1]["english"]):
                merged[-1]["english"] = segment["english"]
            continue
        merged.append(segment)
    return merged


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["full", "ocr", "finalize"], default="full")
    parser.add_argument("--start", type=int, default=0)
    parser.add_argument("--end", type=int, default=-1)
    parser.add_argument("--output", type=str, default="")
    parser.add_argument("--chunks", nargs="*", default=[])
    args = parser.parse_args()

    if args.mode == "ocr":
        guide_items = json.loads(GUIDE_PATH.read_text(encoding="utf-8"))
        end_index = len(guide_items) if args.end < 0 else min(args.end, len(guide_items))
        segments = ocr_subset(guide_items, args.start, end_index)
        output_path = Path(args.output or f"/private/tmp/subtitles-{args.start}-{end_index}.json")
        output_path.write_text(json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {len(segments)} OCR segments to {output_path}")
        return

    if args.mode == "finalize":
        if not args.chunks:
            raise ValueError("Finalize mode requires --chunks")
        segment_lists = [json.loads(Path(chunk).read_text(encoding="utf-8")) for chunk in args.chunks]
        output = build_output(merge_segment_lists(segment_lists))
        OUTPUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {len(output)} subtitles to {OUTPUT_PATH}")
        return

    output = build_output(ocr_from_guided_segments())
    OUTPUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(output)} subtitles to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
