import CoreGraphics
import Foundation

/// The window order stages were last tiled in. Coming back to a stage with the same windows needs no tiling,
/// which also keeps any size the person changed by hand. Every window keeps its place in one sequence, so windows
/// that joined, left or moved to another stage never reorder the ones that stayed. Both survive restarts of Batuta.
@MainActor
enum StageOrders {
    private static let sequenceKey = "stageOrderSequence"
    private static let tiledStagesKey = "stageOrderTiledStages"
    private static let rememberedWindowLimit = 300
    private static let rememberedStageLimit = 50

    static var defaults: UserDefaults = .standard
    private static var sequence: [CGWindowID] = loadSequence()
    private static var tiledStages: [[CGWindowID]] = loadTiledStages()

    static func remember(_ windows: [StageWindow]) {
        let ids = windows.map(\.id)
        let idSet = Set(ids)
        sequence = Array((sequence.filter { !idSet.contains($0) } + ids).suffix(rememberedWindowLimit))
        tiledStages.removeAll { !idSet.isDisjoint(with: $0) }
        tiledStages = Array((tiledStages + [ids]).suffix(rememberedStageLimit))
        save()
    }

    static func swap(_ first: CGWindowID, _ second: CGWindowID) {
        guard let a = sequence.firstIndex(of: first), let b = sequence.firstIndex(of: second) else { return }
        sequence.swapAt(a, b)
        save()
    }

    static func isTiledAlready(_ windows: [StageWindow]) -> Bool {
        let idSet = Set(windows.map(\.id))
        return tiledStages.contains { Set($0) == idSet }
    }

    static func ordered(_ windows: [StageWindow]) -> [StageWindow] {
        let place = Dictionary(sequence.enumerated().map { ($1, $0) }, uniquingKeysWith: { first, _ in first })
        let known = windows.compactMap { window in place[window.id].map { (window, $0) } }.sorted { $0.1 < $1.1 }.map(\.0)
        return known + windows.filter { place[$0.id] == nil }
    }

    static func forgetEverything() {
        sequence = []
        tiledStages = []
        save()
    }

    private static func save() {
        defaults.set(sequence.map(Int.init), forKey: sequenceKey)
        defaults.set(tiledStages.map { $0.map(Int.init) }, forKey: tiledStagesKey)
    }

    private static func loadSequence() -> [CGWindowID] {
        (defaults.array(forKey: sequenceKey) as? [Int])?.map(CGWindowID.init) ?? []
    }

    private static func loadTiledStages() -> [[CGWindowID]] {
        (defaults.array(forKey: tiledStagesKey) as? [[Int]])?.map { $0.map(CGWindowID.init) } ?? []
    }
}
