import SwiftUI

/// A setting that built-in shortcuts are made from, so a fixed shortcut can point at where to change it.
enum ShortcutSource {
    case navigate, move, directionKeys
}

@MainActor
final class ShortcutSourceHighlight: ObservableObject {
    static let shared = ShortcutSourceHighlight()
    private static let duration: TimeInterval = 1.2

    @Published private(set) var sources = Set<ShortcutSource>()
    private var generation = 0

    func flash(_ sources: Set<ShortcutSource>) {
        generation += 1
        let flashGeneration = generation
        withAnimation(.easeOut(duration: 0.15)) { self.sources = sources }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.duration) { [weak self] in
            guard let self, flashGeneration == self.generation else { return }
            withAnimation(.easeInOut(duration: 0.4)) { self.sources = [] }
        }
    }
}

private struct ShortcutSourceBackground: ViewModifier {
    let source: ShortcutSource
    @ObservedObject private var highlight = ShortcutSourceHighlight.shared

    func body(content: Content) -> some View {
        content.background(
            RoundedRectangle(cornerRadius: 8)
                .fill(Color.accentColor.opacity(highlight.sources.contains(source) ? 0.25 : 0))
                .padding(.horizontal, -6)
                .padding(.vertical, -3)
        )
    }
}

extension View {
    func highlightsWhenFlashed(_ source: ShortcutSource) -> some View {
        modifier(ShortcutSourceBackground(source: source))
    }
}
