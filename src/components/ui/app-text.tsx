import { Text, type TextProps } from 'react-native';

import { useTheme, type ThemeColors, type TypographyVariant } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: keyof ThemeColors;
  align?: 'left' | 'center' | 'right';
}

/** Texte typographié et coloré selon le thème. À utiliser à la place de `Text`. */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      style={[
        theme.typography[variant],
        { color: theme.colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    />
  );
}
