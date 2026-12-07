// Going on with a conversation on another account, Claude Code copies it and names the copy after a recent
// message, or "Branched session", with " (Branch)" or " (Branch N)" after it. Such a name says nothing of the
// conversation: the copy goes by the name of the one it is a copy of.
const COPY_NAME = /^Branched session(?: \(Branch(?: \d+)?\))?$|\s\(Branch(?: \d+)?\)$/;

export const isCopyName = (name: string): boolean => COPY_NAME.test(name.trim());

// The name, unless it is one Claude Code gave a copy.
export const ownName = (name: string | null | undefined): string | undefined => (name && !isCopyName(name) ? name : undefined);
