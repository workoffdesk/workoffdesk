import { answerHooks, type CardProps } from '@workoffdesk/react/answers';
import { answers } from '../../platform';
import { api } from '../../api';
import { press } from '../KeyBar';
import { t } from '@workoffdesk/i18n';

export type { CardProps };
export const { useAnswer, useAskAnswer, useTicks } = answerHooks({ api, answers });

// Why an answer did not go through: it did not, or it may have all the same.
export function FailedNote({ note, maybeSent }: { note: string | null; maybeSent: boolean }) {
  if (!note) return null;
  return (
    <div className={maybeSent ? 'choice-failed maybe' : 'choice-failed'} role="alert">
      {note}
    </div>
  );
}

// The button a card's pick goes with, naming it: nothing goes on a click of an option alone. Once an answer did
// not go through it tries again; once it may have gone all the same, the screen is offered first.
export function SubmitPick(props: { picked: string | null; busy: boolean; note: string | null; maybeSent: boolean; onSend: () => void; onScreen: () => void }) {
  if (props.maybeSent && props.picked)
    return (
      <div className="choice-two">
        <button className="btn" onClick={props.onScreen}>
          {t.showScreen}
        </button>
        <button className="btn primary" disabled={props.busy} {...press(props.onSend)}>
          {t.retryAnyway}
        </button>
      </div>
    );
  return (
    <button className="btn primary" disabled={props.busy || !props.picked} {...press(props.onSend)}>
      {!props.picked ? t.submit : props.note ? t.tryAgain : t.submitPick(props.picked)}
    </button>
  );
}

export function CardActions(props: CardProps & { busy: boolean }) {
  return (
    <div className="choice-actions">
      <button className="btn small" disabled={props.busy} {...press(() => props.onKey('\x1b'))}>
        {t.escCancel}
      </button>
      <button className="btn small" onClick={props.onScreen}>
        {t.showScreen}
      </button>
    </div>
  );
}
