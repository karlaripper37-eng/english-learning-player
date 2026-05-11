import Foundation
import Speech

struct OutputSubtitle: Codable {
    let id: String
    let startTime: Double
    let endTime: Double
    let english: String
    let chinese: String
    let keywords: [String]
    let analysis: [String: String]
}

func authorizeSpeech() async -> SFSpeechRecognizerAuthorizationStatus {
    await withCheckedContinuation { continuation in
        SFSpeechRecognizer.requestAuthorization { status in
            continuation.resume(returning: status)
        }
    }
}

func chunkSegments(_ segments: [SFTranscriptionSegment]) -> [OutputSubtitle] {
    guard !segments.isEmpty else { return [] }

    var subtitles: [OutputSubtitle] = []
    var currentWords: [String] = []
    var subtitleStart = segments[0].timestamp
    var subtitleEnd = segments[0].timestamp + segments[0].duration
    var previousEnd = subtitleEnd
    var index = 1

    func flushCurrent() {
        guard !currentWords.isEmpty else { return }
        subtitles.append(
            OutputSubtitle(
                id: "sub-\(String(format: "%03d", index))",
                startTime: subtitleStart,
                endTime: subtitleEnd,
                english: currentWords.joined(separator: " "),
                chinese: "",
                keywords: [],
                analysis: [:]
            )
        )
        index += 1
        currentWords.removeAll(keepingCapacity: true)
    }

    for segment in segments {
        let gap = segment.timestamp - previousEnd
        let needsBreak = gap > 0.65 || currentWords.count >= 12

        if currentWords.isEmpty {
            subtitleStart = segment.timestamp
        } else if needsBreak {
            flushCurrent()
            subtitleStart = segment.timestamp
        }

        currentWords.append(segment.substring.trimmingCharacters(in: .whitespacesAndNewlines))
        subtitleEnd = segment.timestamp + segment.duration
        previousEnd = subtitleEnd
    }

    flushCurrent()
    return subtitles
}

func transcribe(url: URL, localeIdentifier: String) async throws -> [OutputSubtitle] {
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: localeIdentifier)) else {
        throw NSError(domain: "Transcribe", code: 1, userInfo: [NSLocalizedDescriptionKey: "Cannot create recognizer"])
    }

    let request = SFSpeechURLRecognitionRequest(url: url)
    request.shouldReportPartialResults = false
    request.requiresOnDeviceRecognition = false
    request.taskHint = .dictation

    return try await withCheckedThrowingContinuation { continuation in
        var finished = false
        let task = recognizer.recognitionTask(with: request) { result, error in
            if finished { return }

            if let error {
                finished = true
                continuation.resume(throwing: error)
                return
            }

            guard let result, result.isFinal else {
                return
            }

            finished = true
            let subtitles = chunkSegments(result.bestTranscription.segments)
            continuation.resume(returning: subtitles)
        }

        if task.state == .canceling || task.state == .completed {
            finished = true
            continuation.resume(throwing: NSError(domain: "Transcribe", code: 2, userInfo: [NSLocalizedDescriptionKey: "Recognition task ended unexpectedly"]))
        }
    }
}

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: transcribe_audio.swift <source_audio> <output_json>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])

Task {
    let status = await authorizeSpeech()
    guard status == .authorized else {
        fputs("Speech recognition authorization failed with status: \(status.rawValue)\n", stderr)
        exit(1)
    }

    do {
        let subtitles = try await transcribe(url: inputURL, localeIdentifier: "en-US")
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(subtitles)
        try data.write(to: outputURL)
        print("Wrote \(subtitles.count) subtitles to \(outputURL.path)")
        exit(0)
    } catch {
        fputs("Transcription failed: \(error.localizedDescription)\n", stderr)
        exit(1)
    }
}

dispatchMain()
