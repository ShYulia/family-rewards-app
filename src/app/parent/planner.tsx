import { useLocalSearchParams } from 'expo-router';
import { ParentPlanner } from '@/components/ParentTasks';
import { Screen } from '@/components/Ui';
import { useMembers } from '@/lib/data';
import { useSession } from '@/lib/session';
import { colors } from '@/theme';

/** The parents' planner (D98): both parents, opened from a to-do card on the home screen. */
export default function PlannerScreen() {
  const { who } = useLocalSearchParams<{ who?: string }>();
  const session = useSession();
  const members = useMembers(session.familyId);
  return (
    <Screen scroll={false} decor={false} background={colors.background} contentStyle={{ padding: 0, paddingBottom: 0 }}>
      <ParentPlanner familyId={session.familyId} uid={session.uid} superAdmin={session.superAdmin} members={members} initialWho={who} />
    </Screen>
  );
}
