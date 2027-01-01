import Foundation
import Combine
import UserNotifications

/// Local queue shared by app + share extension via App Group container
/// (group.com.starterdev.ringlater). Falls back to Documents before the
/// App Group entitlement exists — scaffold runs unsigned in Simulator.
@MainActor
public final class QueueStore: ObservableObject {
    @Published public private(set) var receipts: [Receipt] = []
    public static let appGroup = "group.com.starterdev.ringlater"

    private var fileURL: URL {
        let base = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: Self.appGroup)
            ?? FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("ringlater-queue.json")
    }

    public init() { load() }

    public var upcoming: [Receipt] {
        receipts.filter { $0.scheduledFor > Date().addingTimeInterval(-3600) }
            .sorted { $0.scheduledFor < $1.scheduledFor }
    }

    public func add(_ receipt: Receipt) {
        receipts.removeAll { $0.id == receipt.id }
        receipts.insert(receipt, at: 0)
        receipts = Array(receipts.prefix(200))
        save()
        scheduleReminders(for: receipt)
    }

    public func cancel(_ receipt: Receipt) {
        receipts.removeAll { $0.id == receipt.id }
        save()
        UNUserNotificationCenter.current().removePendingNotificationRequests(
            withIdentifiers: ["rl-soon-\(receipt.id)", "rl-due-\(receipt.id)"])
    }

    /// T-5 + due local notifications. Needs user authorization (asked in UI);
    /// silently does nothing if denied — queue still shows the call.
    public func scheduleReminders(for receipt: Receipt) {
        guard receipt.choice != .now else { return }
        let center = UNUserNotificationCenter.current()
        for (suffix, when, title) in [
            ("soon", receipt.scheduledFor.addingTimeInterval(-300), "Call in 5 minutes"),
            ("due", receipt.scheduledFor, "Time to call"),
        ] where when > Date() {
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = "\(receipt.label.isEmpty ? receipt.display : receipt.label) · \(receipt.display) · \(receipt.ref)"
            content.sound = .default
            content.userInfo = ["number": receipt.number, "ref": receipt.ref]
            let trigger = UNCalendarNotificationTrigger(
                dateMatching: Calendar.current.dateComponents(
                    [.year, .month, .day, .hour, .minute], from: when), repeats: false)
            center.add(UNNotificationRequest(
                identifier: "rl-\(suffix)-\(receipt.id)", content: content, trigger: trigger))
        }
    }

    private func load() {
        guard let data = try? Data(contentsOf: fileURL),
              let decoded = try? JSONDecoder().decode([Receipt].self, from: data)
        else { return }
        receipts = decoded
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(receipts) else { return }
        try? data.write(to: fileURL, options: .atomic)
    }
}
