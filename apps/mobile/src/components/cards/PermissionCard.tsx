import { askOptions, type Ask } from '@workoffdesk/client/model/chat';
import { t } from '@workoffdesk/i18n';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAgentName } from '@workoffdesk/react/agentName';
import { useStyles } from './styles';
import { FailedNote, Option, SubmitPick, TextAction, useAskAnswer } from './common';

// What Claude asks leave to do: the command as it is, then a pick and Submit, so a tap that missed allows nothing.
export function PermissionCard(props: { sessionId: string; ask: Ask; onScreen: () => void; onDone: () => void }) {
  const s = useStyles();
  const { ask } = props;
  const head = t.allowTool(ask.tool);
  const { busy, note, maybeSent, send } = useAskAnswer(props.sessionId, ask, head, props.onDone);
  const who = useAgentName();
  const options = askOptions(ask);
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = options.find((o) => o.label === picked) ?? null;
  return (
    <View style={s.card} accessibilityLabel={t.agentAsks(who)}>
      <ScrollView style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text style={s.panelTitle}>{head}</Text>
        {!!ask.title && ask.title !== ask.detail && <Text style={s.context}>{ask.title}</Text>}
        {!!ask.detail && (
          <View style={s.panelBody}>
            <Text style={s.mono} selectable>
              {ask.detail}
            </Text>
          </View>
        )}
        {options.map((o) => (
          <Option key={o.label} label={o.label} detail={o.detail} code={o.code} picked={chosen?.label === o.label} disabled={busy} onPress={() => setPicked(o.label)} />
        ))}
        <FailedNote note={note} maybeSent={maybeSent} />
        <SubmitPick picked={chosen?.label ?? null} busy={busy} note={note} maybeSent={maybeSent} onSend={() => chosen && send(chosen.answer, chosen.label, chosen.code)} onScreen={props.onScreen} />
      </ScrollView>
      <View style={s.actions}>
        <TextAction label={t.showScreen} onPress={props.onScreen} />
      </View>
    </View>
  );
}
