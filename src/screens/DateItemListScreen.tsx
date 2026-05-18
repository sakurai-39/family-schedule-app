import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Firestore } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AssigneeValue, CalendarItem } from '../types/CalendarItem';
import { User } from '../types/User';
import { AssigneeBadgeTone } from '../components/AssigneeBadge';
import { CalendarItemCard } from '../components/CalendarItemCard';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { getItemsForDate, splitCompletedItems } from '../utils/calendarDisplay';
import { updateCalendarItem } from '../services/firestore';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type DateItemListScreenProps = {
  date: Date;
  db: Firestore;
  user: User;
  onBack: () => void;
  onCreateEventForDate: (date: Date) => void;
  onOpenItem: (item: CalendarItem) => void;
};

export function DateItemListScreen({
  date,
  db,
  user,
  onBack,
  onCreateEventForDate,
  onOpenItem,
}: DateItemListScreenProps) {
  const insets = useSafeAreaInsets();
  const householdId = user.householdId;
  const { items, isLoading, errorMessage } = useCalendarItems(db, householdId);
  const [showCompleted, setShowCompleted] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const dateItems = useMemo(() => getItemsForDate(items, date), [items, date]);
  const { open, completed } = useMemo(() => splitCompletedItems(dateItems), [dateItems]);

  const handleToggleCompleted = async (item: CalendarItem) => {
    if (!householdId) return;

    setUpdatingItemId(item.itemId);
    setActionError(null);
    try {
      await updateCalendarItem(db, householdId, item.itemId, {
        isCompleted: !item.isCompleted,
      });
    } catch {
      setActionError('予定・タスクの状態更新に失敗しました。時間をおいてもう一度お試しください。');
    } finally {
      setUpdatingItemId(null);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 104 + insets.bottom }]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>この日の予定とタスク</Text>
            <Text style={styles.title}>{formatDateTitle(date)}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>戻る</Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>未完了</Text>
          <Text style={styles.countText}>{open.length}件</Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingArea}>
            <ActivityIndicator color="#205f4b" />
            <Text style={styles.mutedText}>予定とタスクを読み込んでいます</Text>
          </View>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

        {!isLoading && open.length === 0 ? (
          <View style={styles.emptyArea}>
            <Text style={styles.emptyTitle}>この日の未完了はありません</Text>
            <Text style={styles.emptyText}>予定やタスクを追加すると、ここに表示されます。</Text>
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
      <Pressable
        accessibilityLabel="この日に予定・タスクを追加"
        accessibilityRole="button"
        onPress={() => onCreateEventForDate(date)}
        style={[styles.floatingAddButton, { bottom: 22 + insets.bottom }]}
      >
        <Text style={styles.floatingAddButtonText}>+</Text>
      </Pressable>
    </View>
  );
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

function formatDateTitle(date: Date): string {
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.xl,
    paddingHorizontal: 20,
    paddingTop: spacing.xl,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.lg,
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
    paddingHorizontal: 12,
  },
  headerButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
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
    gap: spacing.lg,
    padding: spacing.xl,
    ...shadows.soft,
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
    padding: 18,
    ...shadows.soft,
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
    gap: spacing.lg,
  },
  completedArea: {
    gap: spacing.lg,
  },
  completedToggle: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
  },
  completedToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  floatingAddButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    position: 'absolute',
    right: 20,
    width: 60,
    ...shadows.floating,
  },
  floatingAddButtonText: {
    color: colors.surface,
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 38,
  },
});
