import Foundation

/// Creates hosted manage links via the existing backend
/// (POST https://ringlater.starterdev.com/api/receipts).
/// Failure degrades to a local-only receipt — never blocks scheduling.
public struct HostedReceiptClient: Sendable {
    public var endpoint = URL(string: "https://ringlater.starterdev.com")!
    public init() {}

    private struct Payload: Encodable {
        let ref: String
        let kind: String
        let recipientNumber: String
        let recipientLabel: String?
        let scheduledFor: String
        let reason: String?
        let detail: String?
    }
    private struct Response: Decodable {
        let manageUrl: String?
        let callerManageUrl: String?
    }

    public func createManageLinks(for receipt: Receipt) async -> (manage: String?, caller: String?) {
        let iso = ISO8601DateFormatter()
        let payload = Payload(
            ref: receipt.ref,
            kind: receipt.choice == .now ? "call-now" : "scheduled",
            recipientNumber: receipt.number,
            recipientLabel: receipt.label.isEmpty ? nil : receipt.label,
            scheduledFor: iso.string(from: receipt.scheduledFor),
            reason: receipt.reason.isEmpty ? nil : receipt.reason,
            detail: receipt.detail.isEmpty ? nil : receipt.detail)
        var request = URLRequest(url: endpoint.appendingPathComponent("api/receipts"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 6
        request.httpBody = try? JSONEncoder().encode(payload)
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let decoded = try? JSONDecoder().decode(Response.self, from: data)
        else { return (nil, nil) }
        // Links must come from the configured endpoint's origin.
        func trusted(_ s: String?) -> String? {
            guard let s, let url = URL(string: s), url.host == endpoint.host else { return nil }
            return s
        }
        return (trusted(decoded.manageUrl), trusted(decoded.callerManageUrl))
    }
}
