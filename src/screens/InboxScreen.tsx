import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Firestore } from 'firebase/firestore';
import { User } from '../types/User';
import { CalendarItem, TITLE_MAX_LENGTH } from '../types/CalendarItem';
import { InboxItem } from '../components/InboxItem';
import { useInboxItems } from '../hooks/useInboxItems';
import { createInboxItem } from '../services/firestore';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type InboxScreenProps = {
  db: Firestore;
  mode: 'list' | 'compose';
  user: User;
  onBack: () => void;
  onOpenItem: (item: CalendarItem) => void;
};

export function InboxScreen({ db, mode, user, onBack, onOpenItem }: InboxScreenProps) {
  const householdId = user.householdId;
  const { items, isLoading, errorMessage } = useInboxItems(db, householdId);
  const [title, setTitle] = useState('');
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const trimmedTitle = title.trim();
  const canSave = trimmedTitle.length > 0 && trimmedTitle.length <= TITLE_MAX_LENGTH && !isSaving;

  const handleChangeTitle = (nextTitle: string) => {
    if (startedAtMs === null && nextTitle.trim().length > 0) {
      setStartedAtMs(Date.now());
    }
    setTitle(nextTitle);
  };

  const handleCreate = async () => {
    if (!householdId || !canSave) return;

    setIsSaving(true);
    setActionError(null);
    try {
      await createInboxItem(db, householdId, {
        title,
        createdBy: user.userId,
        inputDurationMs: startedAtMs === null ? null : Math.max(0, Date.now() - startedAtMs),
      });
      setTitle('');
      setStartedAtMs(null);
    } catch {
      setActionError('メモの保存に失敗しました。時間をおいてもう一度お試しください。');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flexFill}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.headerTextArea}>
              <Text style={styles.eyebrow}>思いついたことを、あとで予定やタスクへ</Text>
              <Text style={styles.title}>メモ</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onBack} style={styles.headerButton}>
              <Text style={styles.headerButtonText}>戻る</Text>
            </Pressable>
          </View>

          {mode === 'compose' ? (
            <View style={styles.inputArea}>
              <View>
                <Text style={styles.cardTitle}>サッと追加</Text>
                <Text style={styles.cardDescription}>
                  予定かタスクか迷うものは、まずメモに置いておけます。
                </Text>
              </View>
              <TextInput
                maxLength={TITLE_MAX_LENGTH}
                multiline
                onChangeText={handleChangeTitle}
                placeholder="例: 週末に保育園へ提出する書類"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
                value={title}
              />
              <View style={styles.inputFooter}>
                <Text style={styles.counter}>
                  {trimmedTitle.length}/{TITLE_MAX_LENGTH}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canSave}
                  onPress={handleCreate}
                  style={[styles.primaryButton, !canSave && styles.disabledButton]}
                >
                  <Text style={styles.primaryButtonText}>{isSaving ? '保存中' : 'メモを追加'}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.helperCard}>
              <Text style={styles.cardTitle}>とりあえず置いておく場所</Text>
              <Text style={styles.cardDescription}>
                予定・タスクにする前のメモを一覧で確認できます。整理したいメモをタップしてください。
              </Text>
            </View>
          )}

          {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
          {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>未整理のメモ</Text>
            <Text style={styles.countText}>{items.length}件</Text>
          </View>

          {isLoading ? (
            <View style={styles.loadingArea}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.mutedText}>メモを読み込んでいます</Text>
            </View>
          ) : null}

          {!isLoading && items.length === 0 ? (
            <View style={styles.emptyArea}>
              <Text style={styles.emptyTitle}>まだメモはありません</Text>
              <Text style={styles.emptyText}>
                思いついた予定やタスクを短く残しておくと、あとから落ち着いて整理できます。
              </Text>
            </View>
          ) : null}

          <View style={styles.itemList}>
            {items.map((item) => (
              <InboxItem item={item} key={item.itemId} onPress={onOpenItem} />
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  flexFill: {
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
  helperCard: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.xl,
  },
  inputArea: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.lg,
    padding: spacing.xl,
    ...shadows.soft,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
  },
  cardDescription: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    lineHeight: 23,
    minHeight: 92,
    padding: spacing.lg,
    textAlignVertical: 'top',
  },
  inputFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
    justifyContent: 'space-between',
  },
  counter: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 132,
    paddingHorizontal: spacing.xl,
  },
  disabledButton: {
    backgroundColor: colors.textSubtle,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 15,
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
});
