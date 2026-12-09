import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, EmptyState, InlineMessage, LoadingState, Screen } from '@/components/ui';
import { getActionErrorMessage } from '@/features/auth';
import { PlaceSearch, useMyLocation, useSetPreciseAddress } from '@/features/locations';
import { useTheme } from '@/theme';

export default function AddressScreen() {
  const theme = useTheme();
  const location = useMyLocation();
  const setAddress = useSetPreciseAddress();
  const error = getActionErrorMessage(setAddress.error);

  if (location.isPending) {
    return <LoadingState />;
  }
  if (!location.data) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <EmptyState
          icon="location"
          title="Choisissez d’abord votre ville"
          description="L’adresse précise complète votre ville de résidence."
          actionLabel="Choisir ma ville"
          onAction={() => router.replace('/location/city')}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <View style={{ gap: theme.spacing.lg }}>
        <AppText color="textMuted">
          Votre adresse n’est visible QUE par les personnes à qui vous accordez le niveau « adresse
          précise ».
        </AppText>
        {error ? <InlineMessage tone="error" message={error} /> : null}
        <PlaceSearch
          kind="address"
          label={`Adresse (${location.data.city})`}
          placeholder="10 rue de Rivoli"
          near={{ lat: location.data.cityLat, lng: location.data.cityLng }}
          onSelect={(place) => setAddress.mutate(place, { onSuccess: () => router.back() })}
        />
      </View>
    </Screen>
  );
}
