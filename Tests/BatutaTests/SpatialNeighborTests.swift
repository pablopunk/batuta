import CoreGraphics
import Testing
@testable import Batuta

@Suite struct SpatialNeighborTests {
    let topLeft = CGRect(x: 0, y: 0, width: 100, height: 100)
    let topRight = CGRect(x: 110, y: 0, width: 100, height: 100)
    let bottomLeft = CGRect(x: 0, y: 110, width: 100, height: 100)
    let bottomRight = CGRect(x: 110, y: 110, width: 100, height: 100)
    var grid: [CGRect] { [topLeft, topRight, bottomLeft, bottomRight] }

    @Test func downFromTopLeftGoesToBottomLeft() {
        #expect(SpatialNeighbor.index(of: .down, from: topLeft, among: grid, excluding: 0) == 2)
    }

    @Test func rightFromTopLeftGoesToTopRight() {
        #expect(SpatialNeighbor.index(of: .right, from: topLeft, among: grid, excluding: 0) == 1)
    }

    @Test func leftFromBottomRightGoesToBottomLeft() {
        #expect(SpatialNeighbor.index(of: .left, from: bottomRight, among: grid, excluding: 3) == 2)
    }

    @Test func upFromBottomRightGoesToTopRight() {
        #expect(SpatialNeighbor.index(of: .up, from: bottomRight, among: grid, excluding: 3) == 1)
    }

    @Test func noWindowOnThatSideReturnsNil() {
        #expect(SpatialNeighbor.index(of: .up, from: topLeft, among: grid, excluding: 0) == nil)
        #expect(SpatialNeighbor.index(of: .left, from: topLeft, among: grid, excluding: 0) == nil)
    }

    @Test func aWindowThatLinesUpBeatsACloserDiagonalOne() {
        let current = CGRect(x: 0, y: 0, width: 100, height: 100)
        let farAligned = CGRect(x: 0, y: 500, width: 100, height: 100)
        let closeDiagonal = CGRect(x: 150, y: 120, width: 100, height: 100)
        let frames = [current, closeDiagonal, farAligned]
        #expect(SpatialNeighbor.index(of: .down, from: current, among: frames, excluding: 0) == 2)
    }

    @Test func leftFromTelegramSelectsSlackInTheOverlappingLayout() {
        let telegram = CGRect(x: 1040, y: 414, width: 945, height: 637)
        let slack = CGRect(x: 293, y: 361, width: 1007, height: 666)
        let browser = CGRect(x: 991, y: 58, width: 971, height: 625)
        let t3 = CGRect(x: 214, y: 33, width: 1009, height: 616)
        let frames = [t3, slack, browser, telegram]

        #expect(SpatialNeighbor.index(of: .left, from: telegram, among: frames, excluding: 3) == 1)
        #expect(SpatialNeighbor.index(of: .right, from: slack, among: frames, excluding: 1) == 3)
        #expect(SpatialNeighbor.index(of: .up, from: telegram, among: frames, excluding: 3) == 2)
    }

    @Test func theNearestFacingEdgeWinsBetweenAlignedWindows() {
        let current = CGRect(x: 0, y: 0, width: 100, height: 100)
        let wide = CGRect(x: 120, y: 0, width: 300, height: 100)
        let narrow = CGRect(x: 150, y: 0, width: 100, height: 100)

        #expect(SpatialNeighbor.index(of: .right, from: current, among: [current, narrow, wide], excluding: 0) == 2)
    }

    @Test func aWindowOnlySlightlyAheadDoesNotCount() {
        let current = CGRect(x: 0, y: 0, width: 100, height: 100)
        let barelyRight = CGRect(x: 5, y: 0, width: 100, height: 100)
        #expect(SpatialNeighbor.index(of: .right, from: current, among: [current, barelyRight], excluding: 0) == nil)
    }
}
