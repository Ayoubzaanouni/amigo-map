import { EmptyState, Screen } from '@/components/ui';

export default function EventsScreen() {
  return (
    <Screen title="Sorties" scroll={false}>
      <EmptyState
        icon="celebration"
        title="Aucune sortie prévue"
        description="Restaurant, week-end, randonnée… Les sorties que vous organisez ou auxquelles vous êtes invité apparaîtront ici."
      />
    </Screen>
  );
}
