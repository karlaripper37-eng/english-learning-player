import Foundation
import Vision

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: swift ocr_subtitle.swift <image_path> [cropTopRatio]\n", stderr)
    exit(1)
}

let imagePath = CommandLine.arguments[1]
let cropTopRatio = CommandLine.arguments.count >= 3 ? (Double(CommandLine.arguments[2]) ?? 0.72) : 0.72
let imageURL = URL(fileURLWithPath: imagePath)

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true
request.recognitionLanguages = ["en-US"]
request.minimumTextHeight = 0.02
request.regionOfInterest = CGRect(x: 0, y: 0, width: 1, height: CGFloat(1 - cropTopRatio))

let handler = VNImageRequestHandler(url: imageURL, options: [:])

do {
    try handler.perform([request])
    let observations = (request.results ?? [])
        .compactMap { observation -> String? in
            let text = observation.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines)
            return text
        }
        .filter { text in
            !text.isEmpty && text.range(of: #"[A-Za-z]"#, options: .regularExpression) != nil
        }

    for line in observations {
        print(line)
    }
} catch {
    fputs("OCR failed: \(error)\n", stderr)
    exit(1)
}
