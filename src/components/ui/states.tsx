import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Icon, type IconName } from './icon';

interface StateLayoutProps {
  icon: IconName;
  iconColor?: 'primary' | 'danger' | 'textMuted';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

function StateLayout({
  icon,
  iconColor = 'primary',
  title,
  description,
  actionLabel,
  onAction,
}: StateLayoutProps) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { gap: theme.spacing.md, padding: theme.spacing.xl }]}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: theme.colors.surfaceMuted, borderRadius: theme.radius.full },
        ]}>
        <Icon name={icon} size={32} color={iconColor} />
      </View>
      <AppText variant="heading" align="center" accessibilityRole="header">
        {title}
      </AppText>
      {description ? (
        <AppText color="textMuted" align="center">
          {description}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: theme.spacing.sm }}>
          <Button label={actionLabel} onPress={onAction} fullWidth={false} />
        </View>
      ) : null}
    </View>
  );
}

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  /** Action réelle uniquement : ne jamais passer de bouton sans effet. */
  actionLabel?: string;
  onAction?: () => void;
}

/** Écran vide qui guide l'utilisateur vers la prochaine action. */
export function EmptyState(props: EmptyStateProps) {
  return <StateLayout {...props} />;
}

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

/** Erreur compréhensible, avec possibilité de réessayer. */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <StateLayout
      icon="error"
      iconColor="danger"
      title="Une erreur est survenue"
      description={message}
      actionLabel={onRetry ? 'Réessayer' : undefined}
      onAction={onRetry}
    />
  );
}

/** Indicateur de chargement pleine zone. */
export function LoadingState({ label = 'Chargement…' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View
      style={[styles.container, { gap: theme.spacing.md }]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <AppText color="textMuted">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
});
