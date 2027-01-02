import { toWrite } from '@workoffdesk/client/composer/toWrite';
import { t } from '@workoffdesk/i18n';
import { useContext, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Markdown } from '../Markdown';
import { useAgentName } from '@workoffdesk/react/agentName';
import type { CardProps } from '@workoffdesk/react/answers';
import { useStyles } from './styles';
import { InPopup } from '../Popup';
import { CardActions, FailedNote, Option, SubmitPick, useAnswer, useFrame } from './common';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// What Claude asks in the chat, one option to take: a tap picks it and Submit sends it, so a tap that missed
// is not an answer. Writing an answer of one's own is not one yet, so it goes on a tap.
export function AskCard(props: CardProps) {
  const s = useStyles();
  const frame = useFrame();
  const { busy, note, maybeSent, send } = useAnswer(props.sessionId, props.onDone, props.choices.context);
  const { choices } = props;
  const who = useAgentName();
  const popped = useContext(InPopup);
  const [picked, setPicked] = useState<{ index: number; label: string } | null>(null);
  // An option picked before the options changed is not picked any more.
  const chosen = picked && choices.options[picked.index]?.label === picked.label ? picked : null;
  return (
    <View style={frame} accessibilityLabel={t.agentAsks(who)}>
      <ScrollView style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {!popped && (
          <View style={s.askHead}>
            <View style={s.askDot} />
            <Text style={s.askWho}>{t.agentAsks(who)}</Text>
          </View>
        )}
        {choices.plan && (
          <View style={s.plan}>
            <Text style={s.planHead}>{t.plan}</Text>
            <Markdown text={choices.plan} />
          </View>
        )}
        {!!choices.context && <Text style={s.ask}>{choices.context}</Text>}
        {choices.options.map((o, i) => (
          <Option
            key={`${i}-${o.label}`}
            mark={o.typed ? undefined : LETTERS[i]}
            label={o.typed ? t.writeOwnAnswer : o.label}
            detail={o.detail}
            picked={o.typed ? null : chosen?.index === i}
            disabled={busy}
            onPress={() => {
              if (!o.typed) return setPicked({ index: i, label: o.label });
              toWrite.ask();
              send({ index: i, label: o.label }, null);
            }}
          />
        ))}
        {choices.options[choices.cursor]?.typed && <Text style={s.note}>{t.writeBelow}</Text>}
        <FailedNote note={note} maybeSent={maybeSent} />
        <SubmitPick picked={chosen?.label ?? null} busy={busy} note={note} maybeSent={maybeSent} onSend={() => chosen && send(chosen, chosen.label)} onScreen={props.onScreen} />
      </ScrollView>
      <CardActions {...props} busy={busy} />
    </View>
  );
}
