import SwiftUI
#if os(iOS)
import UIKit
#elseif os(macOS)
import AppKit
#endif

/// Compact Modern (teal) schedule sheet used by macOS menu bar + iOS app.
/// Call now / 15 / 30 / 60 / Book — dialer opens only on Call now / Just dial.
public struct ScheduleView: View {
    @EnvironmentObject var queue: QueueStore
    @State public var phone: PhoneNumber
    @State private var label = ""
    @State private var reason = ""
    @State private var detail = ""
    @State private var bookDate = Date().addingTimeInterval(7200)
    @State private var savedRef: String?
    public var onDone: (() -> Void)?

    public init(phone: PhoneNumber, onDone: (() -> Void)? = nil) {
        _phone = State(initialValue: phone)
        self.onDone = onDone
    }

    private let reasons = ["Quote", "Emergency", "Existing job", "Billing", "Reschedule", "Other"]
    @Environment(\.colorScheme) private var scheme
    private var teal: Color { RLTheme.teal(scheme) }

    public var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                RingLaterMark(size: 40)
                VStack(alignment: .leading, spacing: 2) {
                    Text(phone.display).font(.headline)
                    Text("Tap a number. Pick when it rings.")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
            TextField("Who is this? (optional)", text: $label)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(reasons, id: \.self) { r in
                        Button(r) { reason = (reason == r ? "" : r) }
                            .buttonStyle(.bordered)
                            .tint(reason == r ? teal : .gray)
                    }
                }
            }
            TextField("Briefly, what is it about?", text: $detail)
            HStack(spacing: 8) {
                Button("Call now") { save(choice: .now, when: Date(), dial: true) }
                    .buttonStyle(.borderedProminent).tint(teal)
                ForEach([CallChoice.in15, .in30, .in60], id: \.self) { choice in
                    Button(choice.label) {
                        save(choice: choice,
                             when: Date().addingTimeInterval(Double(choice.minutes ?? 0) * 60),
                             dial: false)
                    }.buttonStyle(.bordered)
                }
            }
            DatePicker("Book", selection: $bookDate, in: Date()...)
            Button("Book this time") { save(choice: .book, when: bookDate, dial: false) }
                .buttonStyle(.bordered)
            if let savedRef {
                Text("Receipt \(savedRef) saved. Even a missed call leaves a note.")
                    .font(.caption).foregroundStyle(teal)
            }
            Button("Just dial") { dial() }.font(.caption)
        }
        .padding(20)
        .background(RLTheme.surface(scheme), in: RoundedRectangle(cornerRadius: RLTheme.corner))
        .ringLaterTheme()
        .frame(minWidth: 320)
    }

    private func save(choice: CallChoice, when: Date, dial shouldDial: Bool) {
        var receipt = Receipt(phone: phone, label: label, choice: choice,
                              scheduledFor: when, reason: reason, detail: detail)
        queue.add(receipt)
        savedRef = receipt.ref
        Task {
            let links = await HostedReceiptClient().createManageLinks(for: receipt)
            receipt.manageURL = links.manage
            receipt.callerManageURL = links.caller
            if links.manage != nil { queue.add(receipt) }
        }
        if shouldDial { dial() }
        onDone?()
    }

    private func dial() {
        guard let url = phone.telURL else { return }
        #if os(iOS)
        UIApplication.shared.open(url)
        #elseif os(macOS)
        // RingLater is the tel: handler; hand off to FaceTime explicitly
        // to avoid looping back into ourselves.
        if let facetime = URL(string: "facetime://\(phone.digits)") {
            NSWorkspace.shared.open(facetime)
        } else {
            NSWorkspace.shared.open(url)
        }
        #endif
    }
}
