import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, EmptyState, InlineMessage, LoadingState, Screen } from '@/components/ui';
import { parseInviteToken } from '@/features/invites';
import { useTheme } from '@/theme';

/** Scanner le QR code d'invitation d'un ami, d'un groupe ou d'une sortie. */
export default function ScanScreen() {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [invalid, setInvalid] = useState(false);
  const handled = useRef(false);

  const header = <Stack.Screen options={{ headerShown: true, title: 'Scanner un QR code' }} />;

  if (!permission) {
    return <LoadingState />;
  }
  if (!permission.granted) {
    return (
      <Screen scroll={false} edges={['bottom']}>
        {header}
        <EmptyState
          icon="camera"
          title="Accès à l’appareil photo"
          description="L’appareil photo sert uniquement à lire le QR code d’invitation. Rien n’est enregistré."
          actionLabel={permission.canAskAgain ? 'Autoriser' : undefined}
          onAction={permission.canAskAgain ? () => void requestPermission() : undefined}
        />
        {!permission.canAskAgain ? (
          <AppText color="textMuted" align="center">
            Autorisez l’appareil photo pour Amigo dans les réglages du téléphone.
          </AppText>
        ) : null}
      </Screen>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (handled.current) return;
          const token = parseInviteToken(data);
          if (!token) {
            setInvalid(true);
            return;
          }
          handled.current = true;
          router.replace({ pathname: '/invite/[token]', params: { token } });
        }}
      />
      <View
        style={[
          styles.frame,
          { borderColor: theme.colors.onPrimary, borderRadius: theme.radius.xl },
        ]}
      />
      <View style={[styles.bottom, { padding: theme.spacing.xl, gap: theme.spacing.sm }]}>
        {invalid ? (
          <InlineMessage tone="error" message="Ce QR code n’est pas une invitation Amigo." />
        ) : null}
        <Button variant="secondary" label="Annuler" onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  frame: {
    position: 'absolute',
    top: '25%',
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderWidth: 3,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 24 },
});
