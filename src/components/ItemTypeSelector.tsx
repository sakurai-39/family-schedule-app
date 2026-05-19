import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScheduleDraftKind } from '../utils/scheduleDraft';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type ItemTypeSelectorProps = {
  value: ScheduleDraftKind;
  onChange: (value: ScheduleDraftKind) => void;
};

const options: { value: ScheduleDraftKind; label: string }[] = [
  { value: 'event', label: '予定' },
  { value: 'task', label: 'タスク' },
];

export function ItemTypeSelector({ value, onChange }: ItemTypeSelectorProps) {
  return (
    <View style={styles.container}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            accessibilityRole="button"
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, isActive && styles.activeOption]}
          >
            <Text style={[styles.optionText, isActive && styles.activeOptionText]}>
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
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    flexDirection: 'row',
    padding: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.md,
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
  },
  activeOption: {
    backgroundColor: colors.surface,
  },
  optionText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  activeOptionText: {
    color: colors.primary,
  },
});
