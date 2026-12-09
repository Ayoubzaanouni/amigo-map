import { EmptyState, Screen } from '@/components/ui';

export default function MapScreen() {
  return (
    <Screen title="Carte" scroll={false}>
      <EmptyState
        icon="map"
        title="Vos amis sur la carte"
        description="Retrouvez ici la ville de vos amis qui ont choisi de partager leur localisation avec vous. La carte arrive avec la phase 3."
      />
    </Screen>
  );
}
