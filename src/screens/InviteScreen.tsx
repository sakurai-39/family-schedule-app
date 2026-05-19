import { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Firestore } from 'firebase/firestore';
import { User } from '../types/User';
import { generateInviteCode } from '../services/pairing';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type InviteScreenProps = {
  db: Firestore;
  user: User;
  onBack: () => void;
};

export function InviteScreen({ db, user, onBack }: InviteScreenProps) {
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const canUseCode = inviteCode !== null;

  const handleGenerate = async () => {
    if (!user.householdId) {
      setErrorMessage('家族情報の読み込みに失敗しました。');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsGenerating(true);

    try {
      const code = await generateInviteCode(db, user.householdId);
      setInviteCode(code);
      setStatusMessage('招待コードを発行しました。');
    } catch {
      setErrorMessage('招待コードの発行に失敗しました。時間をおいて再度お試しください。');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteCode) return;

    try {
      await Clipboard.setStringAsync(inviteCode);
      setErrorMessage(null);
      setStatusMessage('招待コードをコピーしました。');
    } catch {
      setStatusMessage(null);
      setErrorMessage('招待コードのコピーに失敗しました。');
    }
  };

  const handleShare = async () => {
    if (!inviteCode) return;

    await Share.share({
      message: `家族スケジュール管理アプリの招待コード: ${inviteCode}\n24時間以内に入力してください。`,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>家族に招待</Text>
        <Text style={styles.subtitle}>招待コードを発行して、相手に共有してください。</Text>

        <View style={styles.codeArea}>
          <Text style={styles.codeLabel}>招待コード</Text>
          <Text style={styles.codeValue}>{inviteCode ?? '------'}</Text>
          <Text style={styles.helperText}>有効期限: 発行から24時間</Text>
        </View>

        {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={isGenerating}
          onPress={handleGenerate}
          style={({ pressed }) => [
            styles.primaryButton,
            isGenerating && styles.disabledButton,
            pressed && !isGenerating && styles.pressedButton,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {isGenerating ? '発行中' : inviteCode ? '新しいコードを発行' : '招待コードを発行'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={!canUseCode}
          onPress={handleCopy}
          style={({ pressed }) => [
            styles.secondaryButton,
            !canUseCode && styles.disabledButton,
            pressed && canUseCode && styles.pressedButton,
          ]}
        >
          <Text style={styles.secondaryButtonText}>コピー</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={!canUseCode}
          onPress={handleShare}
          style={({ pressed }) => [
            styles.secondaryButton,
            !canUseCode && styles.disabledButton,
            pressed && canUseCode && styles.pressedButton,
          ]}
        >
          <Text style={styles.secondaryButtonText}>共有</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={onBack} style={styles.textButton}>
          <Text style={styles.textButtonText}>戻る</Text>
        </Pressable>
      </View>
    </View>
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
  codeArea: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
  },
  codeLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  codeValue: {
    color: colors.text,
    fontSize: 40,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    letterSpacing: 0,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  statusText: {
    color: colors.primary,
    fontSize: 14,
    lineHeight: 20,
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
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  textButton: {
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  textButtonText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressedButton: {
    opacity: 0.82,
  },
});
