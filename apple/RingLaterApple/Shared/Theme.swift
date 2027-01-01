import SwiftUI

/// Compact Modern theme — adaptive light/dark, matching the extension
/// and website. Light: #f8fbfa bg, #0f766e teal, #14201d ink.
/// Dark: #0b2226 bg, #2dd4bf teal, #eef6f3 ink. Amber #f59e0b is the
/// picked-moment dot in both. Colorsets in Assets.xcassets carry the
/// same values for UIKit/AppKit surfaces.
enum RLTheme {
    static func teal(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0.18, green: 0.83, blue: 0.75)   // #2dd4bf
                        : Color(red: 0.06, green: 0.46, blue: 0.43)   // #0f766e
    }
    static func background(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0.04, green: 0.13, blue: 0.15)   // #0b2226
                        : Color(red: 0.97, green: 0.98, blue: 0.98)   // #f8fbfa
    }
    static func surface(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0.07, green: 0.18, blue: 0.20)   // #122e33
                        : .white
    }
    static let amber = Color(red: 0.96, green: 0.62, blue: 0.04)     // #f59e0b
    static let corner: CGFloat = 14
}

/// User appearance choice, persisted; .system follows the OS.
enum AppearanceChoice: String, CaseIterable, Identifiable {
    case system, light, dark
    var id: String { rawValue }
    var label: String { rawValue.capitalized }
    var colorScheme: ColorScheme? {
        switch self { case .system: return nil; case .light: return .light; case .dark: return .dark }
    }
}

struct AppearancePicker: View {
    @AppStorage("rl.appearance") private var choice = AppearanceChoice.system.rawValue
    var body: some View {
        Picker("Appearance", selection: $choice) {
            ForEach(AppearanceChoice.allCases) { Text($0.label).tag($0.rawValue) }
        }
        .pickerStyle(.segmented)
    }
}

extension View {
    /// Apply stored appearance + Compact Modern tint/background.
    func ringLaterTheme() -> some View {
        modifier(RingLaterThemeModifier())
    }
}

private struct RingLaterThemeModifier: ViewModifier {
    @AppStorage("rl.appearance") private var choice = AppearanceChoice.system.rawValue
    @Environment(\.colorScheme) private var systemScheme
    func body(content: Content) -> some View {
        let scheme = AppearanceChoice(rawValue: choice)?.colorScheme ?? systemScheme
        content
            .preferredColorScheme(AppearanceChoice(rawValue: choice)?.colorScheme)
            .tint(RLTheme.teal(scheme))
            .background(RLTheme.background(scheme))
    }
}

/// Ring-clock logo mark drawn in SwiftUI (matches app icon).
struct RingLaterMark: View {
    var size: CGFloat = 36
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.24)
                .fill(LinearGradient(colors: [Color(red: 0.08, green: 0.54, blue: 0.49),
                                              Color(red: 0.04, green: 0.35, blue: 0.33)],
                                     startPoint: .topLeading, endPoint: .bottomTrailing))
            Circle().trim(from: 0.11, to: 0.89)
                .stroke(.white, style: StrokeStyle(lineWidth: size * 0.10, lineCap: .round))
                .rotationEffect(.degrees(90))
                .padding(size * 0.19)
            Path { p in
                p.move(to: CGPoint(x: size * 0.50, y: size * 0.32))
                p.addLine(to: CGPoint(x: size * 0.50, y: size * 0.50))
                p.addLine(to: CGPoint(x: size * 0.63, y: size * 0.59))
            }.stroke(.white, style: StrokeStyle(lineWidth: size * 0.09, lineCap: .round, lineJoin: .round))
            Circle().fill(RLTheme.amber)
                .overlay(Circle().stroke(.white, lineWidth: size * 0.03))
                .frame(width: size * 0.15, height: size * 0.15)
                .offset(x: size * 0.31)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}
