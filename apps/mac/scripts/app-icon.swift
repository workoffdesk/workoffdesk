// Draws a square image as a macOS app icon: on a 1024 canvas, an 824 square with rounded corners, as Apple's
// icon grid has it. Usage: swift app-icon.swift <in.png> <out.png>
import AppKit

let args = CommandLine.arguments
guard args.count == 3, let source = NSImage(contentsOfFile: args[1]) else {
  FileHandle.standardError.write("usage: app-icon.swift <in.png> <out.png>\n".data(using: .utf8)!)
  exit(1)
}
let canvas = 1024, body: CGFloat = 824, radius: CGFloat = 185.4
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: canvas, pixelsHigh: canvas, bitsPerSample: 8, samplesPerPixel: 4,
  hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let inset = (CGFloat(canvas) - body) / 2
let rect = NSRect(x: inset, y: inset, width: body, height: body)
NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius).addClip()
source.draw(in: rect)
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))
