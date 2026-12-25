// Recorta, acelera y comprime una grabación de pantalla para usarla como miniatura.
// Uso: swiftc -O scripts/tools/trim-video.swift -o /tmp/trim-video
//      /tmp/trim-video entrada.mov salida.mp4 inicio fin velocidad x y ancho alto
//   inicio/fin en segundos; x, y, ancho, alto como fracciones (0–1) del cuadro original.
// El resultado no lleva audio.
import AVFoundation
import Foundation

let a = CommandLine.arguments
guard a.count == 10 else { print("Uso: trim-video entrada salida inicio fin velocidad x y ancho alto"); exit(1) }
let input = URL(fileURLWithPath: a[1]), output = URL(fileURLWithPath: a[2])
let start = Double(a[3])!, end = Double(a[4])!, speed = Double(a[5])!
let fx = Double(a[6])!, fy = Double(a[7])!, fw = Double(a[8])!, fh = Double(a[9])!

let asset = AVURLAsset(url: input)
let src = asset.tracks(withMediaType: .video)[0]
let nat = src.naturalSize.applying(src.preferredTransform)
let natW = abs(nat.width), natH = abs(nat.height)

let comp = AVMutableComposition()
let track = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
let range = CMTimeRange(start: CMTime(seconds: start, preferredTimescale: 600), end: CMTime(seconds: end, preferredTimescale: 600))
try track.insertTimeRange(range, of: src, at: .zero)
track.preferredTransform = src.preferredTransform
comp.scaleTimeRange(CMTimeRange(start: .zero, duration: range.duration), toDuration: CMTime(seconds: (end - start) / speed, preferredTimescale: 600))

let scale = 0.5  // los videos de pantalla retina traen el doble de píxeles
let outW = (natW * fw * scale / 2).rounded() * 2, outH = (natH * fh * scale / 2).rounded() * 2
let vc = AVMutableVideoComposition()
vc.renderSize = CGSize(width: outW, height: outH)
vc.frameDuration = CMTime(value: 1, timescale: 24)
let inst = AVMutableVideoCompositionInstruction()
inst.timeRange = CMTimeRange(start: .zero, duration: comp.duration)
let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
layer.setTransform(src.preferredTransform.concatenating(CGAffineTransform(scaleX: scale, y: scale)).concatenating(CGAffineTransform(translationX: -natW * fx * scale, y: -natH * fy * scale)), at: .zero)
inst.layerInstructions = [layer]
vc.instructions = [inst]

try? FileManager.default.removeItem(at: output)
let export = AVAssetExportSession(asset: comp, presetName: AVAssetExportPreset1280x720)!
export.videoComposition = vc
export.outputURL = output
export.outputFileType = .mp4
export.shouldOptimizeForNetworkUse = true
let sem = DispatchSemaphore(value: 0)
export.exportAsynchronously { sem.signal() }
sem.wait()
print(export.status == .completed ? "listo \(Int(outW))x\(Int(outH)) → \(output.path)" : "falló: \(String(describing: export.error))")
