import { askOptions, type Ask } from '@workoffdesk/client/model/chat';
import { t } from '@workoffdesk/i18n';
import { useState } from 'react';
import { FailedNote, SubmitPick, useAskAnswer } from './common';
import { press } from '../KeyBar';
import { useAgentName } from '@workoffdesk/react/agentName';

// A permission prompt Claude Code said it holds: answered by what it means, not by keys, so an answer
// meant for it reaches it or nothing. A click picks and Submit sends, so a click that missed allows nothing.
export function PermissionCard(props: { sessionId: string; ask: Ask; onScreen: () => void; onDone: () => void }) {
  const who = useAgentName();
  const { ask } = props;
  const head = t.allowTool(ask.tool);
  const { busy, note, maybeSent, send } = useAskAnswer(props.sessionId, ask, head, props.onDone);
  const options = askOptions(ask);
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = options.find((o) => o.label === picked) ?? null;
  return (
    <div className="chat-choice" role="group" aria-label={t.agentAsks(who)}>
      <div className="choice-context">
        <strong>{head}</strong>
        {ask.title && ask.title !== ask.detail && `\n${ask.title}`}
      </div>
      {ask.detail && <pre className="panel-body">{ask.detail}</pre>}
      {options.map((o) => (
        <button key={o.label} className="choice-opt" role="radio" aria-checked={chosen?.label === o.label} disabled={busy} {...press(() => setPicked(o.label))}>
          <strong>{o.label}</strong>
          {o.detail && <span>{o.detail}</span>}
          {o.code && <code>{o.code}</code>}
        </button>
      ))}
      <FailedNote note={note} maybeSent={maybeSent} />
      <SubmitPick picked={chosen?.label ?? null} busy={busy} note={note} maybeSent={maybeSent} onSend={() => chosen && send(chosen.answer, chosen.label, chosen.code)} onScreen={props.onScreen} />
      <div className="choice-actions">
        <button className="btn small" onClick={props.onScreen}>
          {t.showScreen}
        </button>
      </div>
    </div>
  );
}
