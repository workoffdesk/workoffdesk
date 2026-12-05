// The rule along the top of Claude Code's prompt box. It runs the screen's width, or, with the session's name
// set into it, has a few dashes before the name, or none when the name is as wide as the screen.
const TOP = /^─{2,}|^─* \S.* ─$/;

export const isPromptTop = (line: string): boolean => TOP.test(line);
