import UIKit
import SwiftUI
import UniformTypeIdentifiers

/// Share Extension: Share → RingLater from any app with a number in text.
/// Writes into the shared App Group queue via QueueStore.
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        loadSharedText { [weak self] text in
            DispatchQueue.main.async { self?.present(text: text) }
        }
    }

    private func loadSharedText(completion: @escaping (String) -> Void) {
        guard let item = extensionContext?.inputItems.first as? NSExtensionItem,
              let provider = item.attachments?.first else { completion(""); return }
        if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) { value, _ in
                completion((value as? String) ?? "")
            }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
            provider.loadItem(forTypeIdentifier: UTType.url.identifier) { value, _ in
                completion((value as? URL)?.absoluteString ?? "")
            }
        } else {
            completion(item.attributedContentText?.string ?? "")
        }
    }

    private func present(text: String) {
        let queue = QueueStore()
        let root: AnyView
        if let phone = PhoneNumber.extract(from: text), !phone.isEmergency {
            root = AnyView(
                ScheduleView(phone: phone) { [weak self] in
                    self?.extensionContext?.completeRequest(returningItems: nil)
                }.environmentObject(queue))
        } else {
            root = AnyView(VStack(spacing: 12) {
                Text("No phone number found in that share.")
                Button("Close") { [weak self] in
                    self?.extensionContext?.completeRequest(returningItems: nil)
                }
            }.padding(24))
        }
        let host = UIHostingController(rootView: root)
        addChild(host)
        host.view.frame = view.bounds
        host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(host.view)
        host.didMove(toParent: self)
    }
}
