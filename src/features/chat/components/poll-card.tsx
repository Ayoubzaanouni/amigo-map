import { Pressable, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useTheme } from '@/theme';

import { pollShare } from '../services/chat-format';
import type { Poll } from '../types';

export interface PollCardProps {
  poll: Poll;
  /** Le sondage est dans une bulle à soi (couleurs inversées). */
  mine: boolean;
  onVote?: (optionId: string) => void;
}

/** Sondage dans le chat : question, options avec barre de résultats, votants. */
export function PollCard({ poll, mine, onVote }: PollCardProps) {
  const theme = useTheme();
  const color = mine ? 'onPrimary' : 'text';
  const muted = mine ? 'onPrimary' : 'textMuted';
  const canVote = !poll.closed && Boolean(onVote);
  const status = [
    poll.closed
      ? 'Sondage clos'
      : poll.allowMultiple
        ? 'Plusieurs choix possibles'
        : 'Un seul choix',
    poll.voterCount === 0
      ? 'aucun vote'
      : `${poll.voterCount} votant${poll.voterCount > 1 ? 's' : ''}`,
  ].join(' · ');

  return (
    <View style={{ width: 250, gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', gap: theme.spacing.xs, alignItems: 'center' }}>
        <Icon name="poll" size={16} color={color} />
        <AppText variant="caption" color={muted} style={{ opacity: 0.8 }}>
          Sondage
        </AppText>
      </View>
      <AppText variant="bodyStrong" color={color}>
        {poll.question}
      </AppText>
      <AppText variant="caption" color={muted} style={{ opacity: 0.8 }}>
        {status}
      </AppText>
      {poll.options.map((option) => {
        const share = pollShare(poll, option.votes);
        return (
          <Pressable
            key={option.id}
            accessibilityRole={poll.allowMultiple ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: option.mine, disabled: !canVote }}
            accessibilityLabel={`${option.label}, ${option.votes} voix`}
            disabled={!canVote}
            onPress={() => onVote?.(option.id)}
            style={({ pressed }) => ({
              borderRadius: theme.radius.md,
              borderWidth: 1,
              borderColor: option.mine
                ? mine
                  ? theme.colors.onPrimary
                  : theme.colors.primary
                : mine
                  ? 'rgba(255,255,255,0.4)'
                  : theme.colors.border,
              overflow: 'hidden',
              opacity: pressed ? 0.7 : 1,
            })}>
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${share}%`,
                backgroundColor: mine ? 'rgba(255,255,255,0.2)' : theme.colors.surfaceMuted,
              }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.sm,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: 6,
              }}>
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: poll.allowMultiple ? 4 : 9,
                  borderWidth: 2,
                  borderColor: mine ? theme.colors.onPrimary : theme.colors.primary,
                  backgroundColor: option.mine
                    ? mine
                      ? theme.colors.onPrimary
                      : theme.colors.primary
                    : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {option.mine ? (
                  <Icon name="check" size={12} color={mine ? 'primary' : 'onPrimary'} />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <AppText color={color}>{option.label}</AppText>
                {option.voters.length > 0 ? (
                  <AppText
                    variant="caption"
                    color={muted}
                    numberOfLines={1}
                    style={{ opacity: 0.8 }}>
                    {option.voters.join(', ')}
                  </AppText>
                ) : null}
              </View>
              <AppText variant="label" color={color}>
                {option.votes}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
