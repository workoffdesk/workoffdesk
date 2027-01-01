# Opening the menu bar app starts the service

## Why

The menu bar app showed a stopped service and waited for Start to be clicked. Someone who opens WorkOffDesk
from Finder, Launchpad or the Dock wants it running; that is what opening an app means. The app also had no
icon of its own, so there was no WorkOffDesk to find and open, only a blank one.

## What must hold

Once the app is opened, by launching it or by opening it again while it runs, an installed service runs.
Nothing else starts it: the status asked every minute, and the menu opening, never do. So Stop in the menu
keeps the service stopped until the app is opened again.

## Ways it could break, and what happens

| Case | Then |
| --- | --- |
| Opened, service stopped | `workoffdesk start`, then the status asked again |
| Opened, service running | nothing is started |
| Opened, `workoffdesk` not installed | nothing; the menu shows how to install |
| Opened, the status cannot be read (the CLI fails) | nothing is started; the menu shows the error. A status read earlier is not trusted |
| Opened again while a start is under way, or twice at once | one start |
| Start fails | the menu shows why, as a click on Start does |
| Stop clicked, a minute passes, the menu opens | still stopped |
| Opened at login (Open at Login) | as any opening: launchd loads the service at login anyway, so this only matters after a Stop |

## Design

- `Model.opened()` asks the status; when it was read and says stopped, it runs `start` through `perform`, the
  path the Start button takes, which already refuses a second command while one is under way.
- The app tells the model from its `NSApplicationDelegate`: `applicationDidFinishLaunching` and
  `applicationShouldHandleReopen`, the events macOS sends when the app is opened and opened again. The model
  is created by the delegate so both reach the same one.
- `build-app.sh` gives the app an icon: the iPhone app's (`apps/mobile/assets/icon.png`), drawn at the size
  and with the corners of a macOS icon by `apps/mac/scripts/app-icon.swift`, into `AppIcon.icns`.

## Tests

In `MenuViewTests`, against the stand-in CLI that logs each run: opened stopped starts once and reads the
status again; opened running starts nothing; a refresh of a stopped service starts nothing; no CLI does
nothing; a status that cannot be read, after one that said stopped, starts nothing; opened twice at once
starts once.
