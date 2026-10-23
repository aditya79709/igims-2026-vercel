import Foundation
import Vision
import ImageIO

var failed = false
for path in CommandLine.arguments.dropFirst() {
    let request = VNDetectBarcodesRequest()
    request.symbologies = [.qr]
    do {
        try VNImageRequestHandler(url: URL(fileURLWithPath: path)).perform([request])
        let payloads = (request.results ?? []).compactMap { $0.payloadStringValue }
        if payloads.isEmpty { print("FAIL no readable QR: \(path)"); failed = true }
        else {
            for payload in payloads {
                if payload != "https://www.cognitoresources.in.net/pass/f6ff99e0-e610-4466-961d-91bc9d49da60" {
                    print("FAIL mismatched QR"); failed = true
                }
            }
            print("PASS QR matches private reference: \(URL(fileURLWithPath: path).lastPathComponent)")
        }
    } catch { print("FAIL \(error)"); failed = true }
}
exit(failed ? 1 : 0)
