import { EmptyState, Screen } from '@/components/ui';

export default function GroupsScreen() {
  return (
    <Screen title="Groupes" scroll={false}>
      <EmptyState
        icon="groups"
        title="Aucun groupe pour l'instant"
        description="Amis d'enfance, famille, amis de voyage… Vous pourrez bientôt créer vos groupes et y inviter vos proches."
      />
    </Screen>
  );
}
