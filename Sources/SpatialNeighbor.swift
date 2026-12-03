import CoreGraphics

/// Finds the window next to another one in a direction for focus and swaps.
/// Look straight out from the middle of the facing edge first, then consider partial overlap and diagonals.
enum SpatialNeighbor {
    private static let minimumStep: CGFloat = 8

    static func index(of direction: Direction, from current: CGRect, among frames: [CGRect], excluding currentIndex: Int) -> Int? {
        frames.indices
            .filter { $0 != currentIndex && isAhead(frames[$0], of: current, toward: direction) }
            .min { score(frames[$0], from: current, toward: direction) < score(frames[$1], from: current, toward: direction) }
    }

    private static func isAhead(_ candidate: CGRect, of current: CGRect, toward direction: Direction) -> Bool {
        switch direction {
        case .left: candidate.midX < current.midX - minimumStep
        case .right: candidate.midX > current.midX + minimumStep
        case .up: candidate.midY < current.midY - minimumStep
        case .down: candidate.midY > current.midY + minimumStep
        }
    }

    private static func score(_ candidate: CGRect, from current: CGRect, toward direction: Direction) -> (Int, CGFloat, CGFloat, CGFloat) {
        let isHorizontal = direction == .left || direction == .right
        let alongAxis = isHorizontal ? abs(candidate.midX - current.midX) : abs(candidate.midY - current.midY)
        let acrossAxis = isHorizontal ? abs(candidate.midY - current.midY) : abs(candidate.midX - current.midX)
        let currentSpan = isHorizontal ? current.minY...current.maxY : current.minX...current.maxX
        let candidateSpan = isHorizontal ? candidate.minY...candidate.maxY : candidate.minX...candidate.maxX
        let center = isHorizontal ? current.midY : current.midX
        let edgeGap = switch direction {
        case .left: current.minX - candidate.maxX
        case .right: candidate.minX - current.maxX
        case .up: current.minY - candidate.maxY
        case .down: candidate.minY - current.maxY
        }

        if candidateSpan.lowerBound < center && center < candidateSpan.upperBound {
            return (0, max(0, edgeGap), acrossAxis, alongAxis)
        }
        if candidateSpan.lowerBound < currentSpan.upperBound && currentSpan.lowerBound < candidateSpan.upperBound {
            return (1, max(0, edgeGap), acrossAxis, alongAxis)
        }
        return (2, alongAxis, acrossAxis, 0)
    }
}
