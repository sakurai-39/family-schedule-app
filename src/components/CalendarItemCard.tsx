import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarItem } from '../types/CalendarItem';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';
import { AssigneeBadge, AssigneeBadgeTone } from './AssigneeBadge';
import {
  calculateTargetDate,
  formatTargetDate,
  formatTaskTargetPeriod,
} from '../utils/taskTargetPeriod';

type CalendarItemCardProps = {
  item: CalendarItem;
  assigneeLabel: string;
  assigneeTone: AssigneeBadgeTone;
  onToggleCompleted: (item: CalendarItem) => Promise<void> | void;
  onPress?: (item: CalendarItem) => void;
  isUpdating?: boolean;
};

export function CalendarItemCard({
  item,
  assigneeLabel,
  assigneeTone,
  onToggleCompleted,
  onPress,
  isUpdating = false,
}: CalendarItemCardProps) {
  const itemKindLabel = item.type === 'event' ? '予定' : 'タスク';
  const timeLabel = formatItemTime(item);
  const targetPeriodLabel = getTargetPeriodLabel(item, new Date());
  const accentStyle = getAssigneeAccentStyle(assigneeTone);

  return (
    <View style={[styles.card, accentStyle, item.isCompleted && styles.completedCard]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.isCompleted, disabled: isUpdating }}
        disabled={isUpdating}
        onPress={() => onToggleCompleted(item)}
        style={[styles.checkbox, item.isCompleted && styles.checkboxChecked]}
      >
        <Text style={styles.checkboxText}>{item.isCompleted ? '✓' : ''}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={!onPress}
        onPress={() => onPress?.(item)}
        style={styles.body}
      >
        <View style={styles.metaRow}>
          <View style={styles.kindChip}>
            <Text style={styles.kindLabel}>{itemKindLabel}</Text>
          </View>
          {timeLabel ? <Text style={styles.timeLabel}>{timeLabel}</Text> : null}
          {targetPeriodLabel ? <Text style={styles.timeLabel}>{targetPeriodLabel}</Text> : null}
        </View>
        <Text style={[styles.title, item.isCompleted && styles.completedTitle]}>{item.title}</Text>
        {item.memo ? <Text style={styles.memo}>{item.memo}</Text> : null}
        <AssigneeBadge label={assigneeLabel} tone={assigneeTone} />
      </Pressable>
    </View>
  );
}

function getAssigneeAccentStyle(tone: AssigneeBadgeTone) {
  switch (tone) {
    case 'self':
      return styles.selfAccent;
    case 'partner':
      return styles.partnerAccent;
    case 'both':
      return styles.bothAccent;
    case 'whoever':
      return styles.whoeverAccent;
    default:
      return styles.unknownAccent;
  }
}

function getTargetPeriodLabel(item: CalendarItem, now: Date): string | null {
  if (item.type !== 'task' || item.dueAt !== null) return null;
  if (item.targetPeriod === null) return null;
  const periodLabel = formatTaskTargetPeriod(item.targetPeriod);
  if (!periodLabel) return null;
  const targetDate = calculateTargetDate(item.createdAt, item.targetPeriod);
  const dateText = formatTargetDate(targetDate, now);
  return dateText ? `目安 ${periodLabel} (〜${dateText})` : `目安 ${periodLabel}`;
}

function formatItemTime(item: CalendarItem): string | null {
  if (item.type === 'event' && item.startAt) {
    const startTime = formatClockTime(item.startAt);
    if (!item.endAt) return startTime;

    const endTime = formatClockTime(item.endAt);
    if (isSameLocalDate(item.startAt, item.endAt)) {
      return `${startTime}〜${endTime}`;
    }

    return `${formatShortDate(item.startAt)} ${startTime}〜${formatShortDate(item.endAt)} ${endTime}`;
  }

  if (item.type === 'task' && item.dueAt) {
    return formatClockTime(item.dueAt);
  }

  return null;
}

function formatClockTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function formatShortDate(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function isSameLocalDate(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderLeftWidth: 4,
    borderRadius: radius.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.lg,
    padding: spacing.lg,
    ...shadows.soft,
  },
  selfAccent: {
    borderLeftColor: colors.assignee.self.border,
  },
  partnerAccent: {
    borderLeftColor: colors.assignee.partner.border,
  },
  bothAccent: {
    borderLeftColor: colors.assignee.both.border,
  },
  whoeverAccent: {
    borderLeftColor: colors.assignee.whoever.border,
  },
  unknownAccent: {
    borderLeftColor: colors.assignee.unknown.border,
  },
  completedCard: {
    opacity: 0.62,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.textSubtle,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    marginTop: 2,
    width: 22,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 16,
  },
  body: {
    flex: 1,
    gap: spacing.md,
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  kindChip: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.borderSoft,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  kindLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  timeLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 23,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
  },
  memo: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
});
