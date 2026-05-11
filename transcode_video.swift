import AVFoundation
import Foundation

guard CommandLine.arguments.count > 2 else {
    fputs("Usage: transcode_video.swift <source> <output>\n", stderr)
    exit(1)
}

let sourceURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])
let asset = AVURLAsset(url: sourceURL)

Task {
    guard let exportSession = AVAssetExportSession(
        asset: asset,
        presetName: AVAssetExportPreset1920x1080
    ) else {
        fputs("Could not create export session.\n", stderr)
        exit(1)
    }

    if FileManager.default.fileExists(atPath: outputURL.path) {
        try? FileManager.default.removeItem(at: outputURL)
    }

    exportSession.outputURL = outputURL
    exportSession.outputFileType = .mp4
    exportSession.shouldOptimizeForNetworkUse = true

    await exportSession.export()

    switch exportSession.status {
    case .completed:
        print("completed")
        exit(0)
    case .failed:
        fputs("export failed: \(exportSession.error?.localizedDescription ?? "unknown error")\n", stderr)
        exit(1)
    case .cancelled:
        fputs("export cancelled\n", stderr)
        exit(1)
    default:
        fputs("export ended with status: \(exportSession.status.rawValue)\n", stderr)
        exit(1)
    }
}

dispatchMain()
