import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme';

export interface GroupFilterOption {
  id: string;
  name: string;
  color: string;
}

export interface GroupFilterProps {
  groups: readonly GroupFilterOption[];
  selectedId: string | null;
  onChange: (groupId: string | null) => void;
}

/** Puces horizontales : tous mes groupes ou un groupe précis. */
export function GroupFilter({ groups, selectedId, onChange }: GroupFilterProps) {
  const theme = useTheme();
  const chip = (id: string | null, label: string, color?: string) => {
    const selected = selectedId === id;
    return (
      <Pressable
        key={id ?? 'all'}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={id ? `Groupe ${label}` : 'Tous mes groupes'}
        onPress={() => onChange(id)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.xs,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radius.full,
          backgroundColor: selected ? theme.colors.text : theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}>
        {color ? (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        ) : null}
        <AppText
          variant="label"
          style={{ color: selected ? theme.colors.background : theme.colors.text }}>
          {label}
        </AppText>
      </Pressable>
    );
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      contentContainerStyle={{ gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg }}>
      {chip(null, 'Tous')}
      {groups.map((g) => chip(g.id, g.name, g.color))}
    </ScrollView>
  );
}
