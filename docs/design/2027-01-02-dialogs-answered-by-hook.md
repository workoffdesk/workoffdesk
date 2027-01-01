# Claude's questions and plans answered through its hook

## Why

The phone answers Claude's questions (`AskUserQuestion`) and its plan (`ExitPlanMode`) by pressing keys in
the terminal: the card is read off the screen (`parseChoices`) and a tap becomes arrows, Space and Enter
(`ClaudeScreen.choose`, `tick`). Keys land on whatever the screen shows by then, and a screen drawn in a way
the reader does not expect sends the wrong ones. Claude Code's `PermissionRequest` hook, which already
carries the phone's answers to permission prompts (2026-10-06-agent-adapters-design.md), can now answer
these two as well. 2026-10-06-screen-to-structured-sources.md lists them (rows 2 and 3) as "probe"; this
is that probe and what follows from it.

## What the probe showed

Claude Code 2.1.358, an interactive session in its own tmux with a hook that logs what it gets and answers
from a file:

| # | Case | Result |
|---|---|---|
| 1 | `PermissionRequest` for `AskUserQuestion` | Fires (after `PreToolUse`), with the questions as Claude wrote them. |
| 2 | Reply `allow` with `updatedInput` = the input plus `answers: { [question]: answer }` | Taken: the terminal prints "Answered Claude's questions" and Claude gets the answers. Several ticked options are their labels joined by `", "`; an answer of one's own is its text. |
| 3 | The hook held while the dialog is on screen | The dialog stays drawn and can be answered at the Mac; a reply from the hook later closes it. |
| 4 | Answered at the Mac while held | `PostToolUse` comes with the input and its `answers`; the held hook is not stopped until its timeout. |
| 5 | Esc at the Mac while held | The hook is stopped at once (SIGTERM); the terminal says "Declined to answer". |
| 6 | Two questions: the first answered by keys, then one hook reply with both answers | Taken; the terminal prints both. |
| 7 | `ExitPlanMode`: `deny` with a `message` | The dialog closes and Claude takes the message as what to change in the plan. |
| 8 | `ExitPlanMode`: `allow` with `updatedPermissions: [{ type: 'setMode', mode, destination: 'session' }]` | Claude goes on in that mode (`auto` and `default` tried), as the dialog's "Yes, and use auto mode" and "Yes, manually approve edits" do. |

## Design

The rule: an answer to a dialog Claude Code holds a hook open for goes through the hook; keys are pressed
only for what the hook cannot say.

- **Nothing changes on the phone.** The card is still read off the screen and the phone still posts a pick
  to `/choices` (`index` and `label`, with `text` for an answer of one's own, or `ticked` and `labels`). The
  server decides how to send it. An older phone works unchanged.
- **The dialog's hook is held** (`PermissionAsks.holdDialog`) instead of answered with nothing at once, with
  the tool and its input. It is not an ask: the phone shows the screen's card, not a permission card. It
  ends as a permission prompt's hook does: answered from here, stopped by Claude Code (Esc at the Mac, or
  answered there and timed out), at the end of the turn (`endAll`), or when `PostToolUse` or
  `PostToolUseFailure` for the same tool comes (answered at the Mac). The input of `PostToolUse` has the
  answers added, or is empty for a plan, so the dialog is matched by its tool, not its input.
- **A pick becomes a hook reply** (`dialogReply`, a pure function of the held dialog, the card on screen
  and the pick) when the card is the dialog's:
  - A question is the one whose text ends the card's context, with its options' labels, in order, those
    of the card's options other than the one for an answer of one's own. A pick of an option answers with
    its label, of the one for an answer of one's own with the text typed, and ticks with the ticked labels
    joined by `", "` (ticking the option for an answer of one's own has no text to send: keys).
  - An answer to a question before the last is kept with the dialog and pressed as keys too, so the
    terminal moves on to the next question. The last one replies with every answer when all the earlier
    ones were given from here; when one was given at the Mac, it is pressed as keys.
  - The plan: "Tell Claude what to change" with a text denies with that text as the message; a "Yes" option
    allows, in the mode its label names (auto mode, manually approve edits, accept edits, bypass
    permissions). An option it cannot name (clearing the context, say) is pressed as keys.
- **Anything else is pressed as keys**, as before: no held dialog (a Claude Code that does not send the
  hook, a session started before this), a card that is not the dialog's, a pick the hook cannot say.

## Tests

- `dialogReply`: each case above, each fallback to keys, and a question matched by its text when the
  options of two questions are the same.
- `PermissionAsks`: a dialog held and replied to; dropped by `PostToolUse` for its tool whatever the input;
  by the hook going; by `endAll`; a second dialog replaces a first.
- `Input.choose` / `tick`: a pick on a held dialog's card replies through the hook and presses no keys; a
  pick with no dialog presses keys.
