import Foundation

public enum CallChoice: String, Codable, Sendable {
    case now, in15 = "15", in30 = "30", in60 = "60", book

    public var minutes: Int? {
        switch self {
        case .in15: return 15
        case .in30: return 30
        case .in60: return 60
        case .now, .book: return nil
        }
    }
    public var label: String {
        switch self {
        case .now: return "Call now"
        case .in15: return "In 15"
        case .in30: return "In 30"
        case .in60: return "In 1 hr"
        case .book: return "Book"
        }
    }
}

/// One scheduled call + its receipt. Same shape the hosted backend accepts
/// (web/lib/validation.ts) so manage links work identically.
public struct Receipt: Identifiable, Codable, Equatable, Sendable {
    public var id: String
    public var ref: String
    public var number: String
    public var display: String
    public var label: String
    public var choice: CallChoice
    public var scheduledFor: Date
    public var createdAt: Date
    public var reason: String
    public var detail: String
    public var manageURL: String?
    public var callerManageURL: String?
    public var outcome: String?

    public init(phone: PhoneNumber, label: String = "", choice: CallChoice,
                scheduledFor: Date, reason: String = "", detail: String = "") {
        self.id = UUID().uuidString
        self.ref = Self.makeRef()
        self.number = phone.digits
        self.display = phone.display
        self.label = label
        self.choice = choice
        self.scheduledFor = scheduledFor
        self.createdAt = Date()
        self.reason = reason
        self.detail = detail
    }

    /// RL-XXXX, unambiguous alphabet (no 0/O/1/I/L) — matches lib.js makeRef.
    public static func makeRef() -> String {
        let alphabet = Array("ABCDEFGHJKMNPQRSTUVWXYZ23456789")
        return "RL-" + String((0..<4).map { _ in alphabet.randomElement()! })
    }
}
