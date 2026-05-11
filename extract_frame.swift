import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

if CommandLine.arguments.count < 4 {
    fputs("Usage: swift extract_frame.swift <input> <timeSeconds> <output>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let timeSeconds = Double(CommandLine.arguments[2]) ?? 0
let outputURL = URL(fileURLWithPath: CommandLine.arguments[3])

let asset = AVURLAsset(url: inputURL)
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true

let time = CMTime(seconds: timeSeconds, preferredTimescale: 600)

do {
    let image = try generator.copyCGImage(at: time, actualTime: nil)
    guard let destination = CGImageDestinationCreateWithURL(outputURL as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
        fputs("Failed to create image destination\n", stderr)
        exit(1)
    }
    CGImageDestinationAddImage(destination, image, nil)
    if !CGImageDestinationFinalize(destination) {
        fputs("Failed to write image\n", stderr)
        exit(1)
    }
    print(outputURL.path)
} catch {
    fputs("Frame extraction failed: \(error)\n", stderr)
    exit(1)
}
