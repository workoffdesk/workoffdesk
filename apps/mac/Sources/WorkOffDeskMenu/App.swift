import AppKit
import SwiftUI
import WorkOffDeskUI

@main
struct WorkOffDeskMenuApp: App {
  @NSApplicationDelegateAdaptor private var delegate: Opening

  var body: some Scene {
    MenuBarExtra {
      MenuView(model: delegate.model)
    } label: {
      Label(model: delegate.model)
    }
    .menuBarExtraStyle(.window)
  }
}

// The icon, drawn again as the model changes: the delegate that holds it is not what changes.
private struct Label: View {
  @ObservedObject var model: Model
  var body: some View { MenuBarLabel(mark: model.mark) }
}

// The app opened, from Finder, the Dock, Launchpad or at login, and opened again while it runs: each time the
// service is started if it is stopped.
@MainActor
final class Opening: NSObject, NSApplicationDelegate, ObservableObject {
  // Watched from the start: the menu is built only when first opened, and the icon must be right before that.
  let model: Model = {
    let model = Model()
    model.watch()
    return model
  }()

  func applicationDidFinishLaunching(_ notification: Notification) {
    Task { await model.opened() }
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
    Task { await model.opened() }
    return false
  }
}
