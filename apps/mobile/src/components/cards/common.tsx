import { t } from '@workoffdesk/i18n';
import { useContext } from 'react';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';
import { answers, api } from '../../client';
import { useTheme } from '../../theme';
import { InPopup } from '../Popup';
import { Button } from '../ui';
import { answerHooks, type CardProps } from '@workoffdesk/react/answers';
import { useStyles } from './styles';

// How Claude Code marks the option a picker of its is at now (/model's model).
export const CURRENT_MARK = /\s*✔$/;

export const { useAnswer, useAskAnswer, useTicks } = answerHooks({ api, answers });

// A card's frame: its own in the chat, none in a Popup, which frames it.
export function useFrame() {
  const s = useStyles();
  return useContext(InPopup) ? s.bare : s.card;
}

export function CardActions(props: CardProps & { busy: boolean }) {
  const s = useStyles();
  const popped = useContext(InPopup);
  return (
    <View style={s.actions}>
      {!popped && <TextAction label={t.escCancel} disabled={props.busy} onPress={() => props.onKey('\x1b')} />}
      <TextAction label={t.showScreen} onPress={props.onScreen} />
    </View>
  );
}

// Why an answer did not go through: it did not, in red, or it may have all the same, in amber.
export function FailedNote({ note, maybeSent }: { note: string | null; maybeSent: boolean }) {
  const s = useStyles();
  const { c } = useTheme();
  if (!note) return null;
  return (
    <View style={[s.failed, maybeSent && s.failedMaybe]} accessibilityRole="alert">
      <SymbolView name={maybeSent ? 'questionmark.circle' : 'exclamationmark.circle'} size={15} tintColor={maybeSent ? c.waiting : c.danger} />
      <Text style={[s.failedText, maybeSent && s.failedTextMaybe]}>{note}</Text>
    </View>
  );
}

// The button a card's pick goes with, naming it: nothing goes on a tap of an option alone. Once an answer did
// not go through it tries again; once it may have gone all the same, the screen is offered first.
export function SubmitPick(props: { picked: string | null; busy: boolean; note: string | null; maybeSent: boolean; onSend: () => void; onScreen: () => void }) {
  const s = useStyles();
  if (props.maybeSent && props.picked)
    return (
      <View style={s.twoButtons}>
        <Button label={t.showScreen} style={s.half} onPress={props.onScreen} />
        <Button kind="primary" label={t.retryAnyway} busy={props.busy} style={s.half} onPress={props.onSend} />
      </View>
    );
  return (
    <Button
      kind="primary"
      label={!props.picked ? t.submit : props.note ? t.tryAgain : t.submitPick(props.picked)}
      disabled={!props.picked}
      busy={props.busy}
      style={s.submit}
      onPress={props.onSend}
    />
  );
}

// A quiet action under a card's own: a word to press.
export function TextAction({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} hitSlop={8} onPress={onPress} style={({ pressed }) => [pressed && s.optPressedText, disabled && s.disabled]}>
      <Text style={s.textAction}>{label}</Text>
    </Pressable>
  );
}

// picked: one of a set only one of which is taken, and this the one; null when the option is not of such a set.
// mark: the letter it is known by in its set.
export function Option(props: {
  mark?: string;
  label: string;
  detail?: string;
  code?: string;
  current?: boolean;
  disabled?: boolean;
  onPress: () => void;
  tick?: boolean | null;
  picked?: boolean | null;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const role = props.tick != null ? 'checkbox' : props.picked != null ? 'radio' : 'button';
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'button' ? undefined : { checked: !!(props.tick ?? props.picked) }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        s.opt,
        (props.current || props.tick) && s.optCurrent,
        props.picked && s.optPicked,
        pressed && s.optPressed,
        props.disabled && s.disabled,
      ]}
    >
      {props.tick != null && (
        <View style={[s.tick, props.tick && s.ticked]}>
          <Text style={s.tickMark}>{props.tick ? '✓' : ''}</Text>
        </View>
      )}
      {!!props.mark && (
        <View style={[s.key, props.picked && s.keyPicked]}>
          <Text style={[s.keyText, props.picked && s.keyTextPicked]}>{props.mark}</Text>
        </View>
      )}
      <View style={s.optText}>
        <Text style={s.optLabel}>{props.label}</Text>
        {!!props.detail && <Text style={s.optDetail}>{props.detail}</Text>}
        {!!props.code && <Text style={[s.mono, s.optCode]}>{props.code}</Text>}
      </View>
      {props.picked && <SymbolView name="checkmark" tintColor={c.accent} size={18} weight="bold" style={s.pickedMark} />}
    </Pressable>
  );
}

// A dialog's title, and what it is for under it, as the app's own menus head theirs (SessionPill.tsx).
export function DialogHead({ title, about }: { title: string; about?: string }) {
  const s = useStyles();
  return (
    <View style={s.head}>
      <Text style={s.headTitle} accessibilityRole="header">
        {title}
      </Text>
      {!!about && <Text style={s.headAbout}>{about}</Text>}
    </View>
  );
}
