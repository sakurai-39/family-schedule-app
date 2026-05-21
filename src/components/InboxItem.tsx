import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarItem } from '../types/CalendarItem';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type InboxItemProps = {
  item: CalendarItem;
  onPress: (item: CalendarItem) => void;
};

export function InboxItem({ item, onPress }: InboxItemProps) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(item)} style={styles.card}>
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          <View style={styles.statusDot} />
          <Text style={styles.metaLabel}>未整理</Text>
        </View>
        <Text style={styles.metaText}>{formatCreatedAt(item.createdAt)}</Text>
      </View>
      <Text style={styles.title}>{item.title}</Text>
      <View style={styles.actionRow}>
        <View style={styles.actionChip}>
          <Text style={styles.actionChipText}>予定化</Text>
        </View>
        <View style={styles.actionChip}>
          <Text style={styles.actionChipText}>タスク化</Text>
        </View>
        <Text style={styles.actionText}>整理する</Text>
      </View>
    </Pressable>
  );
}

function formatCreatedAt(date: Date): string {
  const now = new Date();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return `今日 ${hours}:${minutes}`;
  }
  return `${month}/${day} ${hours}:${minutes}`;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
    ...shadows.soft,
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusDot: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 7,
    width: 7,
  },
  metaLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 24,
  },
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  actionChip: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  actionChipText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  actionText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 'auto',
  },
});
