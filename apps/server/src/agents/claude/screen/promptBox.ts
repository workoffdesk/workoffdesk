// The rule along the top of Claude Code's prompt box. It runs the screen's width, or, with the session's name
// set into it, only a few dashes before the name, however long the name is.
const TOP = /^─{2,}/;

export const isPromptTop = (line: string): boolean => TOP.test(line);
