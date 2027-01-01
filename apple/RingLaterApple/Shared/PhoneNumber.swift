import Foundation

/// Phone parsing shared by macOS + iOS. Mirrors lib.js rules:
/// emergency + NANP N11 service codes are NEVER intercepted.
public struct PhoneNumber: Equatable, Codable, Sendable {
    public let raw: String
    public let digits: String
    public let display: String
    public let isEmergency: Bool

    public static let emergencyCodes: Set<String> = [
        "911", "112", "999", "000", "111", "110", "119", "118", "108", "100", "101", "102",
        "211", "311", "411", "511", "611", "711", "811",
    ]

    public init?(rawInput: String) {
        var body = rawInput.trimmingCharacters(in: .whitespacesAndNewlines)
        if body.lowercased().hasPrefix("tel:") { body = String(body.dropFirst(4)) }
        if let semi = body.firstIndex(of: ";") { body = String(body[..<semi]) }
        body = body.removingPercentEncoding ?? body
        let plus = body.hasPrefix("+")
        let digits = body.filter(\.isNumber)
        guard !digits.isEmpty else { return nil }
        self.raw = rawInput
        self.digits = digits
        self.isEmergency = Self.emergencyCodes.contains(digits)
        self.display = Self.format(digits: digits, plus: plus)
    }

    public var telURL: URL? { URL(string: "tel:\(digits)") }

    static func format(digits: String, plus: Bool) -> String {
        let d = Array(digits)
        if d.count == 10 {
            return "(\(String(d[0..<3]))) \(String(d[3..<6]))-\(String(d[6..<10]))"
        }
        if d.count == 11, d.first == "1" {
            return "+1 (\(String(d[1..<4]))) \(String(d[4..<7]))-\(String(d[7..<11]))"
        }
        return plus ? "+\(digits)" : digits
    }

    /// First plausible number in shared/pasted text (share sheet + paste).
    public static func extract(from text: String) -> PhoneNumber? {
        let pattern = #"\+?[\d][\d\s().-]{5,}\d"#
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return nil }
        let range = NSRange(text.startIndex..., in: text)
        for match in regex.matches(in: text, range: range) {
            guard let r = Range(match.range, in: text) else { continue }
            if let parsed = PhoneNumber(rawInput: String(text[r])),
               (7...15).contains(parsed.digits.count) || parsed.isEmergency {
                return parsed
            }
        }
        return nil
    }
}
