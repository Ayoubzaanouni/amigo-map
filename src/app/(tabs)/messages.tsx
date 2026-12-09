import { EmptyState, Screen } from '@/components/ui';

export default function MessagesScreen() {
  return (
    <Screen title="Messages" scroll={false}>
      <EmptyState
        icon="messages"
        title="Aucune conversation"
        description="Chaque sortie dispose automatiquement de sa conversation avec les personnes invitées."
      />
    </Screen>
  );
}
