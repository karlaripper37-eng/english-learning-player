import AVFoundation
import CoreMedia
import Foundation

func fourCCString(_ value: FourCharCode) -> String {
    let bytes: [CChar] = [
        CChar((value >> 24) & 0xff),
        CChar((value >> 16) & 0xff),
        CChar((value >> 8) & 0xff),
        CChar(value & 0xff),
        0
    ]
    return String(cString: bytes)
}

guard CommandLine.arguments.count > 1 else {
    fputs("Usage: inspect_video.swift <path>\n", stderr)
    exit(1)
}

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let asset = AVURLAsset(url: url)

Task {
    do {
        let duration = try await asset.load(.duration)
        let tracks = try await asset.loadTracks(withMediaType: .video)
        print("duration=\(CMTimeGetSeconds(duration))")
        print("video_tracks=\(tracks.count)")

        for (index, track) in tracks.enumerated() {
            let size = try await track.load(.naturalSize)
            let descriptions = try await track.load(.formatDescriptions)
            print("track[\(index)].size=\(Int(size.width))x\(Int(size.height))")

            for format in descriptions {
                let mediaSubType = CMFormatDescriptionGetMediaSubType(format)
                print("track[\(index)].codec=\(fourCCString(mediaSubType))")
            }
        }
        exit(0)
    } catch {
        fputs("inspect failed: \(error)\n", stderr)
        exit(1)
    }
}

dispatchMain()
