import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

export type AssigneeBadgeTone = 'self' | 'partner' | 'both' | 'whoever' | 'unknown';

type AssigneeBadgeProps = {
  label: string;
  tone: AssigneeBadgeTone;
};

export function AssigneeBadge({ label, tone }: AssigneeBadgeProps) {
  return (
    <View style={[styles.badge, toneStyles[tone]]}>
      <Text style={[styles.label, labelStyles[tone]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});

const toneStyles = StyleSheet.create({
  self: {
    backgroundColor: colors.assignee.self.background,
    borderColor: colors.assignee.self.border,
  },
  partner: {
    backgroundColor: colors.assignee.partner.background,
    borderColor: colors.assignee.partner.border,
  },
  both: {
    backgroundColor: colors.assignee.both.background,
    borderColor: colors.assignee.both.border,
  },
  whoever: {
    backgroundColor: colors.assignee.whoever.background,
    borderColor: colors.assignee.whoever.border,
  },
  unknown: {
    backgroundColor: colors.assignee.unknown.background,
    borderColor: colors.assignee.unknown.border,
  },
});

const labelStyles = StyleSheet.create({
  self: {
    color: colors.assignee.self.text,
  },
  partner: {
    color: colors.assignee.partner.text,
  },
  both: {
    color: colors.assignee.both.text,
  },
  whoever: {
    color: colors.assignee.whoever.text,
  },
  unknown: {
    color: colors.assignee.unknown.text,
  },
});
