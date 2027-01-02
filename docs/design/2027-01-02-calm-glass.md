# Calm glass: the phone app's look

The page "液态玻璃 定稿" in [2027-01-02-interaction.pen](2027-01-02-interaction.pen) draws the session list and a
question card, dark and light. This note says what the app takes from it and where the app has more than the
drawing.

## What holds

- One background per theme, one accent (the app's blue, `#2f81f7` dark and `#0969da` light), and surfaces a
  shade off the background with a hairline edge. A faint glow of the accent sits behind the top bar.
- A state never wears the accent: working is cyan, waiting is amber, unread is a pink dot. The accent is only
  for what you press or picked, and for what you sent.
- A session waiting for you is listed first, under "Needs you", whatever the grouping, pinned or not. This is
  in the list view both apps share, so the web list gets the group too.

## The list

- A large title with a line under it: how many sessions, and how many wait.
- Round buttons: Settings, the conversations on the Mac, a new session.
- A search field with its magnifier.
- Each group is one card. The "Needs you" card has an amber edge and glow. A row shows the agent's picture (40,
  corner 11), the title and time, then a status dot and word, the folder and the last reply. Unread is a pink
  dot at the end of the row, no longer a dot on the picture.
- The pinned group, the project groups, the folded Ended group and the Mac's other conversations are cards
  the same way. The drawing has none of them; they keep what they do.

## The chat

- The bar: a round back button and the title on the left, with the status and folder under it.
- What you sent is a blue bubble. The agent's reply is text on the page, with no bubble.
- A question card: amber edge, a head naming who asks, the question, options with a letter badge, the picked one
  blue with a tick, and Submit naming what it sends. Esc and Screen are plain text under it.

## Left as they are

- The eye-care theme keeps its own colours.
- The composer only takes the new colours; what it does is unchanged.

## Checks

- `apps/mobile/tests/theme.test.mjs`: the accent is the app's blue, states are apart from it in hue, and text
  reads on the surfaces.
- `libs/client/tests/sessions/sessionListView.test.ts`: the "Needs you" group.
- Each screen is looked at in the simulator against the drawing, dark and light.
