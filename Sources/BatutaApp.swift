import SwiftUI
import AppKit

@main
struct BatutaApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @ObservedObject private var configStore = ConfigStore.shared

    var body: some Scene {
        MenuBarExtra(isInserted: configStore.binding(\.showMenuBarIcon)) {
            AppPanelView(onQuit: { NSApplication.shared.terminate(nil) })
        } label: {
            Image(nsImage: .menuBarIcon)
        }
        .menuBarExtraStyle(.window)
        .windowResizability(.contentMinSize)
        .defaultSize(width: 320, height: 250)
    }
}

@MainActor
extension NSImage {
    static let menuBarIcon: NSImage = {
        let image = bundledMenuBarIcon ?? symbolMenuBarIconForUnbundledRuns
        image.isTemplate = true
        image.accessibilityDescription = "Batuta"
        return image
    }()

    private static var bundledMenuBarIcon: NSImage? {
        guard let image = Bundle.main.image(forResource: "MenuBarIconTemplate") else { return nil }
        image.size = NSSize(width: 18, height: 18)
        return image
    }

    private static var symbolMenuBarIconForUnbundledRuns: NSImage {
        NSImage(systemSymbolName: "macwindow.on.rectangle", accessibilityDescription: "Batuta") ?? NSImage()
    }
}
