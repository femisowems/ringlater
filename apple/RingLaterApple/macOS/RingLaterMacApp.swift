import SwiftUI
import AppKit
import CoreServices

/// macOS containing app: menu-bar queue + system tel: handler.
/// Declares CFBundleURLTypes=[tel] in Info.plist; user must choose
/// RingLater as default (button below / FaceTime Settings) — macOS
/// never silently steals the handler, and Zoom/Teams compete for it.
@main
struct RingLaterMacApp: App {
    @StateObject private var queue = QueueStore()
    @StateObject private var telRouter = TelRouter()

    var body: some Scene {
        MenuBarExtra("RingLater", systemImage: "phone.badge.clock") {
            MenuContent()
                .environmentObject(queue)
                .environmentObject(telRouter)
        }
        .menuBarExtraStyle(.window)

        Window("RingLater", id: "schedule") {
            if let phone = telRouter.pending {
                ScheduleView(phone: phone) { telRouter.pending = nil }
                    .environmentObject(queue)
            } else {
                Text("Tap a phone number, or paste one from the menu bar.")
                    .padding(24)
            }
        }
        .windowResizability(.contentSize)
    }
}

@MainActor
final class TelRouter: ObservableObject {
    @Published var pending: PhoneNumber?

    init() {
        // tel: URLs delivered by LaunchServices.
        NSAppleEventManager.shared().setEventHandler(
            self, andSelector: #selector(handleURLEvent(_:withReply:)),
            forEventClass: AEEventClass(kInternetEventClass),
            andEventID: AEEventID(kAEGetURL))
    }

    @objc func handleURLEvent(_ event: NSAppleEventDescriptor,
                              withReply reply: NSAppleEventDescriptor) {
        guard let urlString = event.paramDescriptor(forKeyword: keyDirectObject)?.stringValue,
              let phone = PhoneNumber(rawInput: urlString) else { return }
        if phone.isEmergency {
            // Never intercept: hand straight to FaceTime/dialer.
            if let url = URL(string: "facetime://\(phone.digits)") {
                NSWorkspace.shared.open(url)
            }
            return
        }
        pending = phone
        NSApp.activate(ignoringOtherApps: true)
    }

    /// Ask LaunchServices to make RingLater the default tel: handler.
    /// macOS may show a confirmation; FaceTime Settings can undo it.
    func makeDefaultTelHandler() {
        LSSetDefaultHandlerForURLScheme(
            "tel" as CFString,
            Bundle.main.bundleIdentifier! as CFString)
    }

    var currentTelHandler: String {
        (LSCopyDefaultHandlerForURLScheme("tel" as CFString)?
            .takeRetainedValue() as String?) ?? "unknown"
    }
}

struct MenuContent: View {
    @EnvironmentObject var queue: QueueStore
    @EnvironmentObject var telRouter: TelRouter
    @Environment(\.openWindow) private var openWindow
    @State private var pasteText = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 8) { RingLaterMark(size: 28); Text("RingLater").font(.headline) }
            Text("Tap a number. Pick when it rings.")
                .font(.caption).foregroundStyle(.secondary)

            if queue.upcoming.isEmpty {
                Text("No upcoming calls.").font(.caption).foregroundStyle(.secondary)
            } else {
                ForEach(queue.upcoming) { receipt in
                    HStack {
                        VStack(alignment: .leading) {
                            Text(receipt.label.isEmpty ? receipt.display : receipt.label)
                            Text("\(receipt.scheduledFor.formatted(date: .abbreviated, time: .shortened)) · \(receipt.ref)")
                                .font(.caption).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Button("Cancel") { queue.cancel(receipt) }.font(.caption)
                    }
                }
            }

            Divider()
            HStack {
                TextField("Paste a number…", text: $pasteText)
                Button("Schedule") {
                    if let phone = PhoneNumber.extract(from: pasteText) ?? PhoneNumber(rawInput: pasteText) {
                        telRouter.pending = phone
                        openWindow(id: "schedule")
                    }
                }
            }
            Text("Default tel: handler: \(telRouter.currentTelHandler)")
                .font(.caption2).foregroundStyle(.secondary)
            Button("Make RingLater the default for tel: links") {
                telRouter.makeDefaultTelHandler()
            }
            AppearancePicker()
            Button("Quit RingLater") { NSApp.terminate(nil) }
        }
        .padding(16)
        .ringLaterTheme()
        .frame(width: 340)
    }
}
