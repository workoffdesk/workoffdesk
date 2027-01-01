import XCTest
import WorkOffDeskKit
@testable import WorkOffDeskUI

// Opening the app leaves an installed service running; nothing else starts it. The stand-in CLI keeps the
// service's state in a file (`running`, `stopped`, or `broken` for a status it cannot read), which `start`
// sets to running, and logs each run's arguments, a line each.
@MainActor
final class OpenedTests: XCTestCase {
  private var dir: URL!
  private var state: String { dir.appendingPathComponent("state").path }
  private var log: String { dir.appendingPathComponent("log").path }

  override func setUpWithError() throws {
    dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
  }

  private func cli(_ initial: String) throws -> CLI {
    try initial.write(toFile: state, atomically: true, encoding: .utf8)
    let path = dir.appendingPathComponent("workoffdesk").path
    let status = { (running: Bool) in
      #"{"checks":[],"version":"3.0.0","build":null,"release":null,"home":"/tmp/wod","origin":null,"port":7681,"running":\#(running),"problems":[]}"#
    }
    try """
    #!/bin/sh
    echo "$*" >> '\(log)'
    s=$(cat '\(state)')
    case "$1" in
      start) echo running > '\(state)'; exit 0 ;;
      status)
        [ "$s" = broken ] && { echo 'config.json is not JSON' >&2; exit 1; }
        [ "$s" = running ] && echo '\(status(true))' || echo '\(status(false))' ;;
    esac
    """.write(toFile: path, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: path)
    return CLI(path: path)
  }

  private var runs: [String] { ((try? String(contentsOfFile: log, encoding: .utf8)) ?? "").split(separator: "\n").map(String.init) }

  func testOpeningStartsAStoppedServiceAndReadsItsStatusAgain() async throws {
    let fake = try cli("stopped")
    let model = Model(find: { fake })
    await model.opened()
    XCTAssertEqual(runs.filter { $0 != "account --json" }, ["status --json", "start", "status --json"])
    XCTAssertEqual(model.status?.running, true)
  }

  func testOpeningLeavesARunningServiceAlone() async throws {
    let fake = try cli("running")
    let model = Model(find: { fake })
    await model.opened()
    XCTAssertEqual(model.status?.running, true)
    XCTAssertFalse(runs.contains("start"), "\(runs)")
  }

  func testNothingButOpeningStartsIt() async throws {
    let fake = try cli("stopped")
    let model = Model(find: { fake })
    await model.refresh()
    await model.refresh()
    XCTAssertEqual(model.status?.running, false)
    XCTAssertEqual(runs, ["status --json", "status --json"])
  }

  func testOpeningWithNoCLIStartsNothing() async {
    let model = Model(find: { nil })
    await model.opened()
    XCTAssertNil(model.status)
  }

  func testOpeningWhenTheStatusCannotBeReadStartsNothingEvenAfterOneSaidStopped() async throws {
    let fake = try cli("stopped")
    let model = Model(find: { fake })
    await model.refresh()
    XCTAssertEqual(model.status?.running, false)
    try "broken".write(toFile: state, atomically: true, encoding: .utf8)
    await model.opened()
    XCTAssertEqual(model.error, "config.json is not JSON")
    XCTAssertFalse(runs.contains("start"), "\(runs)")
  }

  func testOpenedTwiceAtOnceStartsOnce() async throws {
    let fake = try cli("stopped")
    let model = Model(find: { fake })
    async let first: Void = model.opened()
    async let second: Void = model.opened()
    _ = await (first, second)
    XCTAssertEqual(runs.filter { $0 == "start" }.count, 1, "\(runs)")
    XCTAssertEqual(model.status?.running, true)
  }
}
