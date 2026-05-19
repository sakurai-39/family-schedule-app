import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Auth } from 'firebase/auth';
import {
  handleGoogleAuthSessionResult,
  signInWithAppleAsync,
  signInWithNativeGoogleAsync,
} from '../services/oauthSignIn';
import {
  buildGoogleAuthRequestConfig,
  getGoogleClientIdForPlatform,
  getGoogleSignInStrategy,
  GoogleClientIds,
} from '../utils/googleAuthConfig';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

WebBrowser.maybeCompleteAuthSession();

type LoginScreenProps = {
  auth: Auth;
  googleClientIds: GoogleClientIds;
};

export function LoginScreen({ auth, googleClientIds }: LoginScreenProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);
  const [isSigningInWithApple, setIsSigningInWithApple] = useState(false);
  const googleSignInStrategy = getGoogleSignInStrategy(Platform.OS);
  const isNativeGoogleSignIn = googleSignInStrategy === 'native';
  const platformGoogleClientId = isNativeGoogleSignIn
    ? googleClientIds.webClientId
    : getGoogleClientIdForPlatform(Platform.OS, googleClientIds);
  const [googleRequest, googleResponse, promptGoogleAsync] = Google.useIdTokenAuthRequest(
    buildGoogleAuthRequestConfig(googleClientIds)
  );

  useEffect(() => {
    let isActive = true;

    AppleAuthentication.isAvailableAsync()
      .then((available) => {
        if (isActive) {
          setIsAppleAvailable(available);
        }
      })
      .catch(() => {
        if (isActive) {
          setIsAppleAvailable(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await handleGoogleAuthSessionResult(auth, googleResponse);
        if (googleResponse?.type === 'success') {
          setErrorMessage(null);
        }
      } catch {
        setErrorMessage('Google サインインに失敗しました');
      }
    })();
  }, [auth, googleResponse]);

  const canUseGoogle = isNativeGoogleSignIn
    ? Boolean(googleClientIds.webClientId)
    : Boolean(platformGoogleClientId && googleRequest);

  const handleGooglePress = async () => {
    setErrorMessage(null);
    try {
      if (isNativeGoogleSignIn) {
        await signInWithNativeGoogleAsync(auth, googleClientIds.webClientId ?? '');
        return;
      }

      await promptGoogleAsync();
    } catch {
      setErrorMessage('Google サインインに失敗しました');
    }
  };

  const handleApplePress = async () => {
    setErrorMessage(null);
    setIsSigningInWithApple(true);
    try {
      await signInWithAppleAsync(auth);
    } catch {
      setErrorMessage('Apple サインインに失敗しました');
    } finally {
      setIsSigningInWithApple(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>家族スケジュール</Text>
        <Text style={styles.subtitle}>予定とタスクを、ふたりで同じ場所に。</Text>

        <View style={styles.buttonGroup}>
          <Pressable
            accessibilityRole="button"
            disabled={!canUseGoogle}
            onPress={handleGooglePress}
            style={({ pressed }) => [
              styles.googleButton,
              !canUseGoogle && styles.disabledButton,
              pressed && canUseGoogle && styles.pressedButton,
            ]}
          >
            <Text style={styles.googleButtonText}>Google で続ける</Text>
          </Pressable>

          {isAppleAvailable && Platform.OS === 'ios' ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              cornerRadius={radius.lg}
              onPress={handleApplePress}
              style={styles.appleButton}
            />
          ) : null}
        </View>

        {!platformGoogleClientId ? (
          <Text style={styles.notice}>この端末の Google サインイン設定が未設定です</Text>
        ) : null}
        {isSigningInWithApple ? <Text style={styles.notice}>Apple で確認中です</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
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
    fontSize: 34,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 24,
  },
  buttonGroup: {
    gap: spacing.lg,
    marginTop: 14,
  },
  googleButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  googleButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.45,
  },
  pressedButton: {
    opacity: 0.78,
  },
  appleButton: {
    height: 48,
    width: '100%',
  },
  notice: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
});
