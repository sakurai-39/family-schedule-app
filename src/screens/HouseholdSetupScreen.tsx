import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Firestore } from 'firebase/firestore';
import { User } from '../types/User';
import { createHouseholdForUser, updateUser } from '../services/firestore';
import { joinHouseholdByCode } from '../services/pairing';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';
import { normalizeInviteCodeInput } from '../utils/validation';

type HouseholdSetupScreenProps = {
  db: Firestore;
  user: User;
  onCompleted: () => Promise<void>;
};

export function HouseholdSetupScreen({ db, user, onCompleted }: HouseholdSetupScreenProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [inviteCode, setInviteCode] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSubmit =
    displayName.trim().length > 0 &&
    !isSubmitting &&
    (mode === 'create' || inviteCode.length === 6);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        await createHouseholdForUser(db, user.userId, displayName);
      } else {
        await updateUser(db, user.userId, { displayName });
        await joinHouseholdByCode(db, user.userId, inviteCode);
      }
      await onCompleted();
    } catch {
      setErrorMessage(
        mode === 'create'
          ? '家族の作成に失敗しました。呼び名を確認してください。'
          : '家族への参加に失敗しました。呼び名と招待コードを確認してください。'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInviteCodeChange = (value: string) => {
    setInviteCode(normalizeInviteCodeInput(value));
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>呼び名を決める</Text>
        <Text style={styles.subtitle}>ふたりの予定で表示する短い名前を入力してください。</Text>

        <View style={styles.modeSwitcher}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMode('create')}
            style={[styles.modeButton, mode === 'create' && styles.activeModeButton]}
          >
            <Text style={[styles.modeButtonText, mode === 'create' && styles.activeModeButtonText]}>
              作成
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMode('join')}
            style={[styles.modeButton, mode === 'join' && styles.activeModeButton]}
          >
            <Text style={[styles.modeButtonText, mode === 'join' && styles.activeModeButtonText]}>
              参加
            </Text>
          </Pressable>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>呼び名</Text>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={6}
            onChangeText={setDisplayName}
            placeholder="例: りょう"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={displayName}
          />
          <Text style={styles.helperText}>{displayName.length}/6</Text>
        </View>

        {mode === 'join' ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>招待コード</Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={handleInviteCodeChange}
              placeholder="482917"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={inviteCode}
            />
            <Text style={styles.helperText}>{inviteCode.length}/6</Text>
          </View>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={!canSubmit}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.primaryButton,
            !canSubmit && styles.disabledButton,
            pressed && canSubmit && styles.pressedButton,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {isSubmitting ? '処理中' : mode === 'create' ? '家族を作成' : '家族に参加'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  content: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.xl,
    padding: spacing.xxl,
    ...shadows.soft,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 24,
  },
  modeSwitcher: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    padding: spacing.sm,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: radius.md,
    flex: 1,
    justifyContent: 'center',
  },
  activeModeButton: {
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  modeButtonText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '700',
  },
  activeModeButtonText: {
    color: colors.primary,
  },
  fieldGroup: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    color: colors.text,
    fontSize: 18,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'right',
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
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressedButton: {
    opacity: 0.82,
  },
});
