import SwiftUI
import UIKit
import UserNotifications

/// iOS companion: queue + paste/share scheduling + reminders.
/// Honest limit: iOS does not let a normal app intercept tel: taps in
/// other apps. The Safari extension covers Safari; elsewhere the user
/// shares/pastes the number here. Default-calling-app status needs a
/// real VoIP service (CallKit/LiveCommunicationKit entitlement) — not
/// claimed by this scaffold.
@main
struct RingLaterIOSApp: App {
    @StateObject private var queue = QueueStore()
    var body: some Scene {
        WindowGroup {
            CompanionView().environmentObject(queue)
        }
    }
}

struct CompanionView: View {
    @EnvironmentObject var queue: QueueStore
    @State private var pasteText = ""
    @State private var scheduling: PhoneNumber?
    @State private var notice: String?

    var body: some View {
        NavigationStack {
            List {
                Section("Schedule a call") {
                    TextField("Paste a number, e.g. (403) 555-0148", text: $pasteText)
                        .keyboardType(.phonePad)
                    Button("Paste from clipboard") {
                        pasteText = UIPasteboard.general.string ?? ""
                        openScheduler()
                    }
                    Button("Pick when it rings") { openScheduler() }
                        .disabled(pasteText.isEmpty)
                    if let notice { Text(notice).font(.caption).foregroundStyle(.secondary) }
                    Text("Tip: in Safari, enable the RingLater extension and tap numbers there. In other apps, Share → RingLater.")
                        .font(.caption).foregroundStyle(.secondary)
                }
                Section("Upcoming") {
                    if queue.upcoming.isEmpty {
                        Text("No upcoming calls.").foregroundStyle(.secondary)
                    }
                    ForEach(queue.upcoming) { receipt in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(receipt.label.isEmpty ? receipt.display : receipt.label)
                            Text("\(receipt.scheduledFor.formatted(date: .abbreviated, time: .shortened)) · \(receipt.ref)")
                                .font(.caption).foregroundStyle(.secondary)
                            if let manage = receipt.callerManageURL, let url = URL(string: manage) {
                                Link("Open manage link", destination: url).font(.caption)
                            }
                        }
                        .swipeActions {
                            Button("Cancel", role: .destructive) { queue.cancel(receipt) }
                            if let url = URL(string: "tel:\(receipt.number)") {
                                Link("Call", destination: url)
                            }
                        }
                    }
                }
                Section("Appearance") { AppearancePicker() }
                Section {
                    Button("Allow reminder notifications") {
                        UNUserNotificationCenter.current()
                            .requestAuthorization(options: [.alert, .sound]) { _, _ in }
                    }
                }
            }
            .navigationTitle("RingLater")
            .ringLaterTheme()
            .sheet(item: Binding(
                get: { scheduling.map { IdentifiedPhone(phone: $0) } },
                set: { scheduling = $0?.phone })) { item in
                ScheduleView(phone: item.phone) { scheduling = nil }
                    .environmentObject(queue)
            }
        }
    }

    private func openScheduler() {
        guard let phone = PhoneNumber.extract(from: pasteText)
                ?? PhoneNumber(rawInput: pasteText) else {
            notice = "That doesn't look like a phone number."
            return
        }
        if phone.isEmergency {
            notice = "Emergency/service numbers dial directly — RingLater never intercepts them."
            if let url = phone.telURL { UIApplication.shared.open(url) }
            return
        }
        notice = nil
        scheduling = phone
    }
}

private struct IdentifiedPhone: Identifiable {
    let phone: PhoneNumber
    var id: String { phone.digits }
}
