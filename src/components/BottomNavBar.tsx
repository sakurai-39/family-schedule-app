import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, shadows, spacing } from '../theme/spacing';

type BottomNavBarProps = {
  onOpenInbox: () => void;
  onOpenUndatedTasks: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onAddEvent: () => void;
  onAddInbox: () => void;
  bottomInset: number;
  undatedTaskCount: number;
};

export function BottomNavBar({
  onOpenInbox,
  onOpenUndatedTasks,
  onOpenSearch,
  onOpenSettings,
  onAddEvent,
  onAddInbox,
  bottomInset,
  undatedTaskCount,
}: BottomNavBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const animation = useRef(new Animated.Value(0)).current;

  const toggleMenu = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    Animated.timing(animation, {
      toValue: nextOpen ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  };

  const closeMenu = () => {
    setIsOpen(false);
    Animated.timing(animation, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  };

  const handleAddEvent = () => {
    closeMenu();
    onAddEvent();
  };

  const handleAddInbox = () => {
    closeMenu();
    onAddInbox();
  };

  const rotate = animation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });
  const popupTranslateY = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });
  const popupOpacity = animation;

  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      {isOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="メニューを閉じる"
          onPress={closeMenu}
          style={styles.backdrop}
        />
      ) : null}

      <Animated.View
        pointerEvents={isOpen ? 'auto' : 'none'}
        style={[
          styles.popupArea,
          {
            bottom: bottomInset + 92,
            opacity: popupOpacity,
            transform: [{ translateY: popupTranslateY }],
          },
        ]}
      >
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>追加する</Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleAddInbox}
            style={({ pressed }) => [styles.sheetOption, pressed && styles.pressedOption]}
          >
            <View style={styles.sheetIconCircle}>
              <Text style={styles.sheetIconText}>+</Text>
            </View>
            <View style={styles.sheetOptionTextArea}>
              <Text style={styles.sheetOptionTitle}>サッと追加</Text>
              <Text style={styles.sheetOptionDescription}>1行入力でさっとメモ</Text>
            </View>
            <Text style={styles.sheetArrow}>›</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handleAddEvent}
            style={({ pressed }) => [styles.sheetOption, pressed && styles.pressedOption]}
          >
            <View style={styles.sheetIconCircle}>
              <Text style={styles.sheetIconText}>＋</Text>
            </View>
            <View style={styles.sheetOptionTextArea}>
              <Text style={styles.sheetOptionTitle}>詳しく追加</Text>
              <Text style={styles.sheetOptionDescription}>予定・タスクを詳細に入力</Text>
            </View>
            <Text style={styles.sheetArrow}>›</Text>
          </Pressable>
        </View>
      </Animated.View>

      <View style={[styles.bar, { paddingBottom: bottomInset }]}>
        <Pressable accessibilityRole="button" onPress={onOpenInbox} style={styles.sideButton}>
          <NavIcon name="memo" />
          <Text style={styles.sideButtonLabel}>メモ</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onOpenUndatedTasks}
          style={styles.sideButton}
        >
          <View style={styles.iconWithBadge}>
            <NavIcon name="clock" />
            {undatedTaskCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {undatedTaskCount > 9 ? '9+' : undatedTaskCount}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.sideButtonLabel}>タスク</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="予定・タスクまたはメモを追加"
          onPress={toggleMenu}
          style={styles.fab}
        >
          <Animated.Text style={[styles.fabIcon, { transform: [{ rotate }] }]}>+</Animated.Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={onOpenSearch} style={styles.sideButton}>
          <NavIcon name="search" />
          <Text style={styles.sideButtonLabel}>検索</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={onOpenSettings} style={styles.sideButton}>
          <NavIcon name="settings" />
          <Text style={styles.sideButtonLabel}>設定</Text>
        </Pressable>
      </View>
    </View>
  );
}

type NavIconName = 'memo' | 'clock' | 'search' | 'settings';

function NavIcon({ name }: { name: NavIconName }) {
  if (name === 'memo') {
    return (
      <View style={styles.iconFrame}>
        <View style={styles.memoSheet}>
          <View style={styles.memoLineShort} />
          <View style={styles.memoLine} />
          <View style={styles.memoLine} />
        </View>
      </View>
    );
  }

  if (name === 'clock') {
    return (
      <View style={styles.iconFrame}>
        <View style={styles.clockCircle}>
          <View style={styles.clockHandHour} />
          <View style={styles.clockHandMinute} />
        </View>
      </View>
    );
  }

  if (name === 'search') {
    return (
      <View style={styles.iconFrame}>
        <View style={styles.searchCircle} />
        <View style={styles.searchHandle} />
      </View>
    );
  }

  return (
    <View style={styles.iconFrame}>
      <View style={styles.gearRing}>
        <View style={[styles.gearTooth, styles.gearToothTop]} />
        <View style={[styles.gearTooth, styles.gearToothRight]} />
        <View style={[styles.gearTooth, styles.gearToothBottom]} />
        <View style={[styles.gearTooth, styles.gearToothLeft]} />
        <View style={styles.gearCenter} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  backdrop: {
    backgroundColor: colors.overlay,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: -2000,
  },
  popupArea: {
    alignItems: 'stretch',
    left: 0,
    paddingHorizontal: spacing.xl,
    position: 'absolute',
    right: 0,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.xl,
    ...shadows.floating,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  sheetOption: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.lg,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  pressedOption: {
    backgroundColor: colors.surfaceSoft,
  },
  sheetIconCircle: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  sheetIconText: {
    color: colors.surface,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 28,
  },
  sheetOptionTextArea: {
    flex: 1,
    gap: spacing.xs,
  },
  sheetOptionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  sheetOptionDescription: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  sheetArrow: {
    color: colors.textMuted,
    fontSize: 26,
    fontWeight: '600',
  },
  bar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopColor: colors.borderSoft,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sideButton: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingVertical: 6,
  },
  sideButtonLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
  },
  iconFrame: {
    alignItems: 'center',
    height: 28,
    justifyContent: 'center',
    marginBottom: 2,
    width: 28,
  },
  iconWithBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoSheet: {
    borderColor: colors.primary,
    borderRadius: radius.xs,
    borderWidth: 2,
    gap: 3,
    height: 22,
    justifyContent: 'center',
    paddingHorizontal: 4,
    width: 18,
  },
  memoLine: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 2,
    width: 8,
  },
  memoLineShort: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 2,
    width: 5,
  },
  clockCircle: {
    borderColor: colors.primary,
    borderRadius: 11,
    borderWidth: 2,
    height: 22,
    width: 22,
  },
  clockHandHour: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 7,
    left: 9,
    position: 'absolute',
    top: 4,
    width: 2,
  },
  clockHandMinute: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 2,
    left: 9,
    position: 'absolute',
    top: 10,
    width: 7,
  },
  searchCircle: {
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 2,
    height: 17,
    left: 4,
    position: 'absolute',
    top: 4,
    width: 17,
  },
  searchHandle: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 10,
    position: 'absolute',
    right: 3,
    top: 18,
    transform: [{ rotate: '-45deg' }],
    width: 2,
  },
  gearRing: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  gearTooth: {
    backgroundColor: colors.primary,
    borderRadius: 1,
    height: 5,
    position: 'absolute',
    width: 3,
  },
  gearToothTop: {
    top: -5,
  },
  gearToothRight: {
    right: -4,
    transform: [{ rotate: '90deg' }],
  },
  gearToothBottom: {
    bottom: -5,
  },
  gearToothLeft: {
    left: -4,
    transform: [{ rotate: '90deg' }],
  },
  gearCenter: {
    borderColor: colors.primary,
    borderRadius: 4,
    borderWidth: 2,
    height: 8,
    width: 8,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.notification,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    minWidth: 18,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -10,
    top: -4,
  },
  badgeText: {
    color: colors.surface,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 14,
  },
  fab: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 32,
    ...shadows.floating,
    height: 64,
    justifyContent: 'center',
    marginBottom: 16,
    width: 64,
  },
  fabIcon: {
    color: colors.surface,
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 36,
  },
});
