import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, InlineMessage, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { PlaceSearch, useMyLocation, useSetCity } from '@/features/locations';
import { useTheme } from '@/theme';

export default function CityScreen() {
  const theme = useTheme();
  const current = useMyLocation();
  const setCity = useSetCity();
  const error = getActionErrorMessage(setCity.error);

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <AppText color="textMuted">
          Les personnes autorisées au niveau « ville » voient uniquement le centre de votre ville,
          jamais votre adresse.
        </AppText>
        {current.data?.addressLine ? (
          <InlineMessage
            tone="info"
            message="Changer de ville supprime votre adresse précise : vous pourrez en saisir une nouvelle ensuite."
          />
        ) : null}
        {error ? <InlineMessage tone="error" message={error} /> : null}
        <PlaceSearch
          kind="city"
          label="Ville de résidence"
          placeholder="Lisbonne"
          onSelect={(place) =>
            setCity.mutate({ place, keepPrecise: false }, { onSuccess: () => router.back() })
          }
        />
      </View>
    </Screen>
  );
}
