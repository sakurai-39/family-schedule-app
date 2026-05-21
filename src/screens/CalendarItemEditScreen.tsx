import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import {
  AssigneeValue,
  CalendarItem,
  MEMO_MAX_LENGTH,
  TaskTargetPeriod,
  TITLE_MAX_LENGTH,
} from '../types/CalendarItem';
import { AssigneeSelector } from '../components/AssigneeSelector';
import { DateTimeInput } from '../components/DateTimeInput';
import { ItemTypeSelector } from '../components/ItemTypeSelector';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';
import {
  createScheduledItem,
  deleteCalendarItem,
  getHousehold,
  promoteInboxToScheduled,
  updateScheduledItem,
} from '../services/firestore';
import {
  buildScheduledItemDraft,
  ScheduleDraftKind,
  ScheduleDraftResult,
} from '../utils/scheduleDraft';
import { formatDateInput, formatTimeInput } from '../utils/dateTimeFormat';
import { TASK_TARGET_PERIOD_OPTIONS } from '../utils/taskTargetPeriod';

type CalendarItemEditScreenProps = {
  db: Firestore;
  user: User;
  onBack: () => void;
  onSaved: () => void;
} & (
  | { mode: 'edit'; item: CalendarItem; onDeleted: () => void }
  | { mode: 'create'; presetDate: Date }
);

export function CalendarItemEditScreen(props: CalendarItemEditScreenProps) {
  const { db, user, onBack, onSaved, mode } = props;
  const householdId = user.householdId;

  const initialKind = useMemo<ScheduleDraftKind>(
    () => (mode === 'edit' ? getInitialKind(props.item) : 'event'),
    [mode, props]
  );
  const initialHasDueDate = useMemo(
    () => (mode === 'edit' ? getInitialHasDueDate(props.item) : true),
    [mode, props]
  );
  const initialDate = useMemo(
    () =>
      mode === 'edit'
        ? (props.item.startAt ?? props.item.dueAt ?? new Date())
        : applyDefaultTime(props.presetDate),
    [mode, props]
  );
  const initialHasEndAt = useMemo(
    () => mode === 'edit' && props.item.type === 'event' && props.item.endAt !== null,
    [mode, props]
  );
  const initialEndDate = useMemo(
    () =>
      mode === 'edit' && props.item.type === 'event' && props.item.endAt !== null
        ? props.item.endAt
        : initialDate,
    [initialDate, mode, props]
  );
  const initialTitle = mode === 'edit' ? props.item.title : '';
  const initialMemo = mode === 'edit' ? props.item.memo : '';
  const initialAssignee: AssigneeValue | null =
    mode === 'edit' ? (props.item.assignee ?? user.userId) : user.userId;
  const initialTargetPeriod = mode === 'edit' ? getInitialTargetPeriod(props.item) : null;
  const initialDetailsOpen = mode === 'edit' && (initialMemo.trim().length > 0 || initialHasEndAt);

  const [kind, setKind] = useState<ScheduleDraftKind>(initialKind);
  const [hasDueDate, setHasDueDate] = useState(initialHasDueDate);
  const [targetPeriod, setTargetPeriod] = useState<TaskTargetPeriod | null>(initialTargetPeriod);
  const [title, setTitle] = useState(initialTitle);
  const [memo, setMemo] = useState(initialMemo);
  const [assignee, setAssignee] = useState<AssigneeValue | null>(initialAssignee);
  const [dateText, setDateText] = useState(formatDateInput(initialDate));
  const [timeText, setTimeText] = useState(formatTimeInput(initialDate));
  const [hasEndAt, setHasEndAt] = useState(initialHasEndAt);
  const [endDateText, setEndDateText] = useState(formatDateInput(initialEndDate));
  const [endTimeText, setEndTimeText] = useState(formatTimeInput(initialEndDate));
  const [isDetailsOpen, setIsDetailsOpen] = useState(initialDetailsOpen);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadHouseholdMembers() {
      if (!householdId) return;

      try {
        const household = await getHousehold(db, householdId);
        if (isMounted) {
          const otherMember = household?.members.find((memberId) => memberId !== user.userId);
          setPartnerId(otherMember ?? null);
        }
      } catch {
        if (isMounted) {
          setPartnerId(null);
        }
      }
    }

    loadHouseholdMembers();

    return () => {
      isMounted = false;
    };
  }, [db, householdId, user]);

  const canSubmit = title.trim().length > 0 && !isSaving && !isDeleting;

  const handleSave = async () => {
    if (!householdId || !canSubmit) return;

    const result = buildScheduledItemDraft({
      kind,
      title,
      memo,
      assignee,
      dateText,
      timeText,
      endDateText: kind === 'event' && hasEndAt ? endDateText : null,
      endTimeText: kind === 'event' && hasEndAt ? endTimeText : null,
      hasDueDate: kind === 'event' ? true : hasDueDate,
      targetPeriod: kind === 'task' && !hasDueDate ? targetPeriod : null,
    });

    if (!result.ok) {
      setActionError(result.reason);
      return;
    }

    setIsSaving(true);
    setActionError(null);
    try {
      if (mode === 'edit') {
        await saveExistingItem(db, householdId, props.item, result);
      } else {
        await createScheduledItem(db, householdId, result.draft, user.userId);
      }
      onSaved();
    } catch {
      setActionError('保存に失敗しました。時間をおいてもう一度お試しください。');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (mode !== 'edit' || !householdId || isDeleting || isSaving) return;

    Alert.alert('削除しますか？', 'このメモや予定を削除します。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true);
          setActionError(null);
          try {
            await deleteCalendarItem(db, householdId, props.item.itemId);
            props.onDeleted();
          } catch {
            setActionError('削除に失敗しました。時間をおいてもう一度お試しください。');
          } finally {
            setIsDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flexFill}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>{getEyebrowText(props)}</Text>
              <Text style={styles.title}>{getTitleText(props)}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onBack} style={styles.headerButton}>
              <Text style={styles.headerButtonText}>戻る</Text>
            </Pressable>
          </View>

          <View style={styles.formArea}>
            <View style={styles.formIntro}>
              <Text style={styles.formIntroTitle}>
                {mode === 'create' ? 'まず必要なことだけ入力' : '基本情報'}
              </Text>
              <Text style={styles.formIntroText}>
                {mode === 'create'
                  ? 'タイトル・担当・日時だけで保存できます。メモや終了日時は必要なときだけ追加します。'
                  : 'よく使う項目を先に表示し、メモや終了日時は詳細設定にまとめています。'}
              </Text>
            </View>

            <View style={styles.section}>
              <View style={styles.field}>
                <Text style={styles.label}>種類</Text>
                <ItemTypeSelector onChange={setKind} value={kind} />
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.field}>
                <Text style={styles.label}>タイトル</Text>
                <TextInput
                  maxLength={TITLE_MAX_LENGTH}
                  onChangeText={setTitle}
                  placeholder={kind === 'event' ? '例: 保育園面談' : '例: 書類を提出'}
                  placeholderTextColor={colors.textSubtle}
                  style={styles.input}
                  value={title}
                />
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.field}>
                <Text style={styles.label}>{kind === 'event' ? '誰の予定？' : '誰のタスク？'}</Text>
                <AssigneeSelector
                  onChange={setAssignee}
                  partnerId={partnerId}
                  partnerLabel="相手"
                  selfId={user.userId}
                  selfLabel={user.displayName || '自分'}
                  value={assignee}
                />
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>{kind === 'event' ? 'いつ？' : 'いつまで？'}</Text>
              {kind === 'task' ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !hasDueDate }}
                  onPress={() => setHasDueDate((prev) => !prev)}
                  style={styles.toggleRow}
                >
                  <View style={[styles.checkbox, !hasDueDate && styles.checkboxChecked]}>
                    {!hasDueDate ? <Text style={styles.checkboxMark}>✓</Text> : null}
                  </View>
                  <Text style={styles.toggleLabel}>期限を設定しない（いつかやるタスク）</Text>
                </Pressable>
              ) : null}
              {kind === 'event' ? (
                <>
                  <DateTimeInput
                    dateText={dateText}
                    onChangeDate={setDateText}
                    onChangeTime={setTimeText}
                    timeText={timeText}
                  />
                </>
              ) : hasDueDate ? (
                <DateTimeInput
                  dateText={dateText}
                  onChangeDate={setDateText}
                  onChangeTime={setTimeText}
                  timeText={timeText}
                />
              ) : (
                <View style={styles.targetPeriodArea}>
                  <Text style={styles.helperText}>
                    期限を設定せず保存します。あとから期限を追加することもできます。
                  </Text>
                  <Text style={styles.subLabel}>おおまかな目安</Text>
                  <TaskTargetPeriodSelector value={targetPeriod} onChange={setTargetPeriod} />
                </View>
              )}
            </View>

            <View style={styles.detailsSection}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isDetailsOpen }}
                onPress={() => setIsDetailsOpen((current) => !current)}
                style={styles.detailsHeader}
              >
                <View style={styles.detailsHeaderText}>
                  <Text style={styles.label}>詳細設定（任意）</Text>
                  <Text style={styles.detailsHint}>
                    {kind === 'event' ? '終了日時やメモを追加できます' : 'メモを追加できます'}
                  </Text>
                </View>
                <Text style={styles.detailsToggleText}>{isDetailsOpen ? '閉じる' : '開く'}</Text>
              </Pressable>

              {isDetailsOpen ? (
                <View style={styles.detailsBody}>
                  {kind === 'event' ? (
                    <View style={styles.field}>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: hasEndAt }}
                        onPress={() =>
                          setHasEndAt((current) => {
                            if (!current) {
                              setEndDateText(dateText);
                              setEndTimeText(timeText);
                            }
                            return !current;
                          })
                        }
                        style={styles.toggleRow}
                      >
                        <View style={[styles.checkbox, hasEndAt && styles.checkboxChecked]}>
                          {hasEndAt ? <Text style={styles.checkboxMark}>✓</Text> : null}
                        </View>
                        <Text style={styles.toggleLabel}>終了日時を設定する</Text>
                      </Pressable>
                      {hasEndAt ? (
                        <DateTimeInput
                          dateText={endDateText}
                          onChangeDate={setEndDateText}
                          onChangeTime={setEndTimeText}
                          timeText={endTimeText}
                        />
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.field}>
                    <Text style={styles.label}>メモ</Text>
                    <TextInput
                      maxLength={MEMO_MAX_LENGTH}
                      multiline
                      onChangeText={setMemo}
                      placeholder="必要なら詳細を追加"
                      placeholderTextColor={colors.textSubtle}
                      style={[styles.input, styles.memoInput]}
                      textAlignVertical="top"
                      value={memo}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

            <Pressable
              accessibilityRole="button"
              disabled={!canSubmit}
              onPress={handleSave}
              style={[styles.primaryButton, !canSubmit && styles.disabledButton]}
            >
              <Text style={styles.primaryButtonText}>{isSaving ? '保存中' : '保存'}</Text>
            </Pressable>

            {mode === 'edit' ? (
              <Pressable
                accessibilityRole="button"
                disabled={isSaving || isDeleting}
                onPress={handleDelete}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteButtonText}>{isDeleting ? '削除中' : '削除'}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

async function saveExistingItem(
  db: Firestore,
  householdId: string,
  item: CalendarItem,
  result: Extract<ScheduleDraftResult, { ok: true }>
): Promise<void> {
  if (item.status === 'inbox') {
    await promoteInboxToScheduled(db, householdId, item.itemId, result.draft);
    return;
  }

  await updateScheduledItem(db, householdId, item.itemId, result.draft);
}

function getEyebrowText(props: CalendarItemEditScreenProps): string {
  if (props.mode === 'create') return '予定・タスクを追加';
  if (props.item.status === 'inbox') return 'メモを整理する';
  return props.item.type === 'task' ? 'タスクを編集' : '予定を編集';
}

function getTitleText(props: CalendarItemEditScreenProps): string {
  if (props.mode === 'create') return '詳しく追加';
  return props.item.status === 'inbox' ? '整理する' : '編集する';
}

function applyDefaultTime(date: Date): Date {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  return result;
}

function getInitialKind(item: CalendarItem): ScheduleDraftKind {
  if (item.type === 'event') return 'event';
  return 'task';
}

function getInitialHasDueDate(item: CalendarItem): boolean {
  if (item.type === 'event') return true;
  return item.dueAt !== null;
}

function getInitialTargetPeriod(item: CalendarItem): TaskTargetPeriod | null {
  if (item.type !== 'task' || item.dueAt !== null) return null;
  return item.targetPeriod;
}

function TaskTargetPeriodSelector({
  value,
  onChange,
}: {
  value: TaskTargetPeriod | null;
  onChange: (value: TaskTargetPeriod | null) => void;
}) {
  return (
    <View style={styles.targetPeriodOptions}>
      {TASK_TARGET_PERIOD_OPTIONS.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            accessibilityRole="button"
            key={option.value ?? 'none'}
            onPress={() => onChange(option.value)}
            style={[styles.targetPeriodOption, isSelected && styles.targetPeriodOptionSelected]}
          >
            <Text
              style={[
                styles.targetPeriodOptionText,
                isSelected && styles.targetPeriodOptionTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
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
    paddingHorizontal: 20,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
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
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  headerButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  formArea: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.xxl,
    padding: spacing.xl,
    ...shadows.soft,
  },
  formIntro: {
    gap: spacing.sm,
  },
  formIntroTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  formIntroText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  section: {
    borderTopColor: colors.borderSoft,
    borderTopWidth: 1,
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  field: {
    gap: spacing.md,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  memoInput: {
    minHeight: 96,
    paddingTop: 12,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  subLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  targetPeriodArea: {
    gap: spacing.lg,
  },
  targetPeriodOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  targetPeriodOption: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  targetPeriodOptionSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  targetPeriodOptionText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  targetPeriodOptionTextSelected: {
    color: colors.primary,
  },
  toggleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: 4,
  },
  checkbox: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxMark: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  toggleLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  detailsSection: {
    borderTopColor: colors.borderSoft,
    borderTopWidth: 1,
    gap: spacing.lg,
    paddingTop: spacing.xl,
  },
  detailsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
    justifyContent: 'space-between',
  },
  detailsHeaderText: {
    flex: 1,
    gap: spacing.sm,
  },
  detailsHint: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  detailsToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  detailsBody: {
    gap: spacing.xl,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    ...shadows.floating,
  },
  disabledButton: {
    backgroundColor: colors.textSubtle,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '800',
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.danger,
    borderRadius: radius.lg,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '800',
  },
});
