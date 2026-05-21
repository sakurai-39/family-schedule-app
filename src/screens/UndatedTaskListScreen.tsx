import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Firestore } from 'firebase/firestore';
import { CalendarItem, AssigneeValue } from '../types/CalendarItem';
import { User } from '../types/User';
import { CalendarItemCard } from '../components/CalendarItemCard';
import { AssigneeBadgeTone } from '../components/AssigneeBadge';
import { useCalendarItems } from '../hooks/useCalendarItems';
import {
  getTaskFilterCounts,
  getTasksForFilter,
  splitCompletedItems,
  TaskListFilter,
} from '../utils/calendarDisplay';
import { updateCalendarItem } from '../services/firestore';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type UndatedTaskListScreenProps = {
  db: Firestore;
  user: User;
  onBack: () => void;
  onOpenItem: (item: CalendarItem) => void;
};

export function UndatedTaskListScreen({
  db,
  user,
  onBack,
  onOpenItem,
}: UndatedTaskListScreenProps) {
  const householdId = user.householdId;
  const { items, isLoading, errorMessage } = useCalendarItems(db, householdId);
  const [activeFilter, setActiveFilter] = useState<TaskListFilter>('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const taskCounts = useMemo(() => getTaskFilterCounts(items), [items]);
  const filteredTasks = useMemo(
    () => getTasksForFilter(items, activeFilter),
    [activeFilter, items]
  );
  const { open, completed } = useMemo(() => splitCompletedItems(filteredTasks), [filteredTasks]);
  const activeEmptyText = getEmptyText(activeFilter);

  const handleToggleCompleted = async (item: CalendarItem) => {
    if (!householdId) return;

    setUpdatingItemId(item.itemId);
    setActionError(null);
    try {
      await updateCalendarItem(db, householdId, item.itemId, {
        isCompleted: !item.isCompleted,
      });
    } catch {
      setActionError('タスクの状態更新に失敗しました。時間をおいてもう一度お試しください。');
    } finally {
      setUpdatingItemId(null);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>家族の予定からタスクだけを確認</Text>
            <Text style={styles.title}>タスク</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>戻る</Text>
          </Pressable>
        </View>

        <View style={styles.filterTabs}>
          {TASK_FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.value;
            return (
              <Pressable
                accessibilityRole="button"
                key={tab.value}
                onPress={() => {
                  setActiveFilter(tab.value);
                  setShowCompleted(false);
                }}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
              >
                <Text style={[styles.filterTabLabel, isActive && styles.filterTabLabelActive]}>
                  {tab.label}
                </Text>
                <Text style={[styles.filterTabCount, isActive && styles.filterTabCountActive]}>
                  {taskCounts[tab.value]}件
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>未完了</Text>
          <Text style={styles.countText}>{open.length}件</Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingArea}>
            <ActivityIndicator color="#205f4b" />
            <Text style={styles.mutedText}>タスクを読み込んでいます</Text>
          </View>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

        {!isLoading && open.length === 0 ? (
          <View style={styles.emptyArea}>
            <Text style={styles.emptyTitle}>{activeEmptyText.title}</Text>
            <Text style={styles.emptyText}>{activeEmptyText.body}</Text>
          </View>
        ) : null}

        <View style={styles.itemList}>
          {open.map((item) => {
            const assignee = getAssigneePresentation(item.assignee, user);
            return (
              <CalendarItemCard
                assigneeLabel={assignee.label}
                assigneeTone={assignee.tone}
                isUpdating={updatingItemId === item.itemId}
                item={item}
                key={item.itemId}
                onPress={onOpenItem}
                onToggleCompleted={handleToggleCompleted}
              />
            );
          })}
        </View>

        {completed.length > 0 ? (
          <View style={styles.completedArea}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowCompleted((current) => !current)}
              style={styles.completedToggle}
            >
              <Text style={styles.completedToggleText}>
                完了済み {completed.length}件 {showCompleted ? '閉じる' : '表示'}
              </Text>
            </Pressable>
            {showCompleted ? (
              <View style={styles.itemList}>
                {completed.map((item) => {
                  const assignee = getAssigneePresentation(item.assignee, user);
                  return (
                    <CalendarItemCard
                      assigneeLabel={assignee.label}
                      assigneeTone={assignee.tone}
                      isUpdating={updatingItemId === item.itemId}
                      item={item}
                      key={item.itemId}
                      onPress={onOpenItem}
                      onToggleCompleted={handleToggleCompleted}
                    />
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const TASK_FILTER_TABS: { value: TaskListFilter; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: 'dated', label: '期限あり' },
  { value: 'undated', label: 'いつか' },
];

function getEmptyText(filter: TaskListFilter): { title: string; body: string } {
  if (filter === 'dated') {
    return {
      title: '未完了の期限ありタスクはありません',
      body: '日付が決まっているタスクは、カレンダーにも表示されます。',
    };
  }

  if (filter === 'undated') {
    return {
      title: '未完了のいつかやるタスクはありません',
      body: '日付がまだ決まっていないタスクは、ここでまとめて確認できます。',
    };
  }

  return {
    title: '未完了のタスクはありません',
    body: '期限ありも、いつかやるタスクも、ここでまとめて確認できます。',
  };
}

function getAssigneePresentation(
  assignee: AssigneeValue | null,
  user: User
): { label: string; tone: AssigneeBadgeTone } {
  if (!assignee) {
    return { label: '未定', tone: 'unknown' };
  }

  if (assignee === 'both') {
    return { label: '両方', tone: 'both' };
  }

  if (assignee === 'whoever') {
    return { label: 'どちらか', tone: 'whoever' };
  }

  if (assignee === user.userId) {
    return { label: user.displayName || '自分', tone: 'self' };
  }

  return { label: '相手', tone: 'partner' };
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl + spacing.md,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0,
    marginTop: 4,
  },
  headerButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: spacing.lg,
  },
  headerButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  filterTabs: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
    ...shadows.soft,
  },
  filterTab: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flex: 1,
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  filterTabActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
    borderWidth: 1,
  },
  filterTabLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  filterTabLabelActive: {
    color: colors.primary,
  },
  filterTabCount: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  filterTabCountActive: {
    color: colors.primary,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  countText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  loadingArea: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.xl,
  },
  mutedText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyArea: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  itemList: {
    gap: spacing.md,
  },
  completedArea: {
    gap: spacing.md,
  },
  completedToggle: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  completedToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
});
