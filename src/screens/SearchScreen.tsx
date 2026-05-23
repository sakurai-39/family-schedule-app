import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Firestore } from 'firebase/firestore';
import { AssigneeValue, CalendarItem, ItemType } from '../types/CalendarItem';
import { User } from '../types/User';
import { AssigneeBadgeTone } from '../components/AssigneeBadge';
import { CalendarItemCard } from '../components/CalendarItemCard';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { updateCalendarItem } from '../services/firestore';
import { searchCalendarItems } from '../utils/calendarSearch';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type SearchScreenProps = {
  db: Firestore;
  user: User;
  onBack: () => void;
  onOpenItem: (item: CalendarItem) => void;
};

type SearchFilter = 'all' | ItemType;

const FILTER_OPTIONS: { label: string; value: SearchFilter }[] = [
  { label: 'すべて', value: 'all' },
  { label: '予定', value: 'event' },
  { label: 'タスク', value: 'task' },
];

export function SearchScreen({ db, user, onBack, onOpenItem }: SearchScreenProps) {
  const householdId = user.householdId;
  const { items, isLoading, errorMessage } = useCalendarItems(db, householdId);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const searchResults = useMemo(() => searchCalendarItems(items, query), [items, query]);
  const results = useMemo(() => {
    if (filter === 'all') return searchResults;
    return searchResults.filter((item) => item.type === filter);
  }, [filter, searchResults]);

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

  const hasQuery = query.trim().length > 0;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.headerTextArea}>
            <Text style={styles.eyebrow}>予定・タスクをすばやく見つける</Text>
            <Text style={styles.title}>検索</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>戻る</Text>
          </Pressable>
        </View>

        <View style={styles.searchCard}>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder="例: ピアノ、保育園、支払い"
            placeholderTextColor={colors.textSubtle}
            style={styles.searchInput}
            value={query}
          />
          <View style={styles.filterRow}>
            {FILTER_OPTIONS.map((option) => {
              const isSelected = filter === option.value;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={option.value}
                  onPress={() => setFilter(option.value)}
                  style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                >
                  <Text
                    style={[styles.filterChipText, isSelected && styles.filterChipTextSelected]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingArea}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.mutedText}>予定・タスクを読み込んでいます</Text>
          </View>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

        {hasQuery && !isLoading ? (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>検索結果</Text>
            <Text style={styles.countText}>{results.length}件</Text>
          </View>
        ) : null}

        {!hasQuery ? (
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>探したい言葉を入力してください</Text>
            <Text style={styles.guideText}>
              タイトルやメモに含まれる言葉で、予定・タスクを探せます。
            </Text>
            <View style={styles.guideList}>
              <Text style={styles.guideBullet}>・「保育園」「病院」など場所や用事で探す</Text>
              <Text style={styles.guideBullet}>・「支払い」「提出」など行動で探す</Text>
              <Text style={styles.guideBullet}>・予定だけ、タスクだけに絞り込む</Text>
            </View>
          </View>
        ) : null}

        {hasQuery && !isLoading && results.length === 0 ? (
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>見つかりませんでした</Text>
            <Text style={styles.guideText}>
              別の言葉で検索するか、絞り込みを「すべて」に戻してみてください。
            </Text>
          </View>
        ) : null}

        <View style={styles.itemList}>
          {results.map((item) => {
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
      </ScrollView>
    </View>
  );
}

function getAssigneePresentation(
  assignee: AssigneeValue | null,
  user: User
): { label: string; tone: AssigneeBadgeTone } {
  if (!assignee) return { label: '未定', tone: 'unknown' };
  if (assignee === 'both') return { label: '両方', tone: 'both' };
  if (assignee === 'whoever') return { label: 'どちらか', tone: 'whoever' };
  if (assignee === user.userId) return { label: user.displayName || '自分', tone: 'self' };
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
    gap: spacing.lg,
    justifyContent: 'space-between',
  },
  headerTextArea: {
    flex: 1,
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0,
    marginTop: spacing.sm,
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
  searchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.lg,
    padding: spacing.xl,
    ...shadows.soft,
  },
  searchInput: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: spacing.xl,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  filterChip: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
  },
  filterChipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  filterChipText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  filterChipTextSelected: {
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
  guideCard: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
  },
  guideTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
  },
  guideText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  guideList: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  guideBullet: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  itemList: {
    gap: spacing.md,
  },
});
