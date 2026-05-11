import AVFoundation
import Foundation

guard CommandLine.arguments.count > 1 else {
    fputs("Usage: swift list_media_tracks.swift <path>\n", stderr)
    exit(1)
}

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let asset = AVURLAsset(url: url)

func printTracks(_ tracks: [AVAssetTrack], label: String) async throws {
    print("\(label)=\(tracks.count)")
    for (index, track) in tracks.enumerated() {
        let extendedLanguageTag = try? await track.load(.extendedLanguageTag)
        print("  [\(index)] mediaType=\(track.mediaType.rawValue) lang=\(extendedLanguageTag ?? "-")")
    }
}

Task {
    do {
        try await printTracks(asset.loadTracks(withMediaType: .video), label: "video")
        try await printTracks(asset.loadTracks(withMediaType: .audio), label: "audio")
        try await printTracks(asset.loadTracks(withMediaType: .subtitle), label: "subtitle")
        try await printTracks(asset.loadTracks(withMediaType: .text), label: "text")
        try await printTracks(asset.loadTracks(withMediaType: .closedCaption), label: "closedCaption")
        exit(0)
    } catch {
        fputs("track listing failed: \(error)\n", stderr)
        exit(1)
    }
}

dispatchMain()
