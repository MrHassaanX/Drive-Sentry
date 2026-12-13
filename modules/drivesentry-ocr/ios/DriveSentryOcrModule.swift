import ExpoModulesCore
import Vision
import ImageIO
import PDFKit

public class DriveSentryOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DriveSentryOcr")
    AsyncFunction("recognize") { (value: String) throws -> String in
      guard let url = URL(string: value), url.isFileURL else {
        throw NSError(domain: "DriveSentryOcr", code: 1,
          userInfo: [NSLocalizedDescriptionKey: "Choose a readable document from this device."])
      }
      if url.pathExtension.lowercased() == "pdf" {
        guard let document = PDFDocument(url: url), document.pageCount > 0, document.pageCount <= 12 else {
          throw NSError(domain: "DriveSentryOcr", code: 2,
            userInfo: [NSLocalizedDescriptionKey: "Choose a readable PDF with 12 pages or fewer."])
        }
        return try (0..<document.pageCount).compactMap { index -> String? in
          guard let page = document.page(at: index) else { return nil }
          if let text = page.string, !text.isEmpty { return text }
          let bounds = page.bounds(for: .mediaBox)
          guard bounds.width > 0, bounds.height > 0, bounds.width * bounds.height <= 32_000_000,
            let image = page.thumbnail(of: CGSize(width: min(2400, bounds.width * 2), height: min(3200, bounds.height * 2)), for: .mediaBox).cgImage else { return nil }
          let request = VNRecognizeTextRequest()
          request.recognitionLevel = .accurate
          request.recognitionLanguages = ["en-US"]
          try VNImageRequestHandler(cgImage: image).perform([request])
          return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
        }.joined(separator: "\n")
      }
      guard
        let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
        let width = props[kCGImagePropertyPixelWidth] as? Int,
        let height = props[kCGImagePropertyPixelHeight] as? Int,
        width > 0, height > 0, Double(width) * Double(height) <= 32_000_000
      else {
        throw NSError(domain: "DriveSentryOcr", code: 1,
          userInfo: [NSLocalizedDescriptionKey: "Choose a readable local image under 32 megapixels."])
      }
      let orientation = (props[kCGImagePropertyOrientation] as? UInt32)
        .flatMap(CGImagePropertyOrientation.init(rawValue:)) ?? .up
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.recognitionLanguages = ["en-US"]
      try VNImageRequestHandler(url: url, orientation: orientation).perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
  }
}
