# The phone's interactions, drawn state by state

## Why

The phone app has grown screen by screen, and the way it behaves when something goes wrong was decided in
code, one case at a time: a tap on a card that missed, a card answered at the Mac, a message that was not
sent, a session whose agent hit its usage limit. [2027-01-02-interaction.pen](2027-01-02-interaction.pen)
draws each of those states before the code is changed, so a fix has a picture to match. It is opened with
[pen.dev](https://pen.dev); its page 交互设计 holds shared components and four sections, each headed by its
rules.

## Answering the agent (A1–A8, B1–B7)

- A tap picks an option; Submit sends it, and says what it sends ("Submit: stage, then production"). A tap
  that missed is undone by tapping another option. This holds for questions, several ticks, the plan and
  permission prompts alike.
- While a pick is being sent the other options dim and nothing in the card can be pressed.
- Once the agent has the answer the card folds into a receipt that stays in the chat: who answered, where
  (this phone or the Mac), what, and when. A card answered at the Mac folds the same way, and says so when a
  pick made here was not sent.
- A pick not sent keeps the card as it was, the pick included, with the reason and one "Try again". When the
  server does not answer, the card says the answer may have arrived and offers "Look at the screen" before
  "Try again", since sending twice answers twice.
- A question the agent no longer asks (Esc at the Mac, or a new question) folds into a grey receipt.
- "Write my own answer" opens a field inside the card rather than sending the user to the composer; so does
  "Tell Claude what to change" on a plan.
- Esc and "Show the screen" are small links at the card's foot, away from Submit.

## The session list (L1–L9)

- Sessions waiting for an answer, from any project, are gathered under "Needs you" at the top; then pinned
  sessions; then one group per project, newest first. Ended sessions fold into one row at the bottom.
- One mark per state: a red dot waits for you, a blue dot is at work, a blue count is unread replies, grey is
  ended. A session held by its usage limit says when it goes on, and is not under "Needs you".
- Swiping left shows pin, rename and end; a long press shows every action, with end and delete apart at the
  bottom. Delete always asks first and says what it keeps.
- Without the Mac the list stays as it was last seen, dimmed, under one notice; a row with a message waiting
  to be sent says it goes when the Mac is back.
- Search covers names, projects and what was said, and says where it matched.

## The chat and the composer (C1–C10)

- A message is sending, queued, or delivered. Queued says what it waits for (the step in progress, the
  answer to a card, compacting) and offers "Send now" and "Take back". Not sent says why and offers "Resend"
  and "Delete". Delivered but not read by the agent after a minute offers "Look at the screen" and "Send
  again".
- At most one bar sits above the composer, the most pressing of: the agent waits for an answer, a panel holds
  what is sent, compacting, the conversation is also open in a terminal on the Mac.
- A pill above the composer counts the files changed and opens the changes.
- The pill at the composer's foot opens one sheet for permission mode, model and account. A switch in
  progress spins; one refused is marked with the reason and the old choice stays. Each account shows its
  five-hour and seven-day use and when each resets; moving a busy session asks "now" or "after this step".
- While the agent works, Send becomes Stop.

## New: the usage limit and the changes (N1–N10, proposed)

- When the agent stops at its usage limit, the chat shows a card with three ways on: go on by itself when the
  limit resets (on by default, with a countdown, cancelled by sending a message); switch to the account with
  the most left, once per turn, from then on; or hand the session to Codex with a brief the user reads first
  (the last message, what was done, where it stopped, the folder, anything like a secret hidden).
- The changes page lists the branch, unpushed commits and each changed file with its lines added and removed,
  each file ticked once viewed. A file shows its lines, the unchanged ones folded. A long press on a line adds
  a note; the notes go to the agent together. "Commit" and "Review" send the agent a sentence rather than
  running git, so what happens stays in the chat.
- An answer can be given from the notification: a long press shows the options as buttons. Allowing a
  command asks for Face ID. A Live Activity on the Lock Screen counts sessions at work and waiting.

Several of these were checked against how similar phone apps for coding agents handle the same moments.
Only the dark theme is drawn; the light and eye-care themes follow the same tokens.
