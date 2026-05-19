import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Firestore } from 'firebase/firestore';
import { User } from '../types/User';
import { CalendarItem } from '../types/CalendarItem';
import { BottomNavBar } from '../components/BottomNavBar';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { useNotificationSync } from '../hooks/useNotificationSync';
import {
  buildMonthGrid,
  CalendarDay,
  getCalendarDateTapAction,
  getDisplayDate,
  getUndatedTasks,
  toLocalDateKey,
} from '../utils/calendarDisplay';
import {
  buildCalendarCellPresentation,
  CalendarCellAssigneeTone,
} from '../utils/calendarCellPresentation';
import { CalendarDateTone, getCalendarDateTone } from '../utils/japaneseHolidays';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

type CalendarScreenProps = {
  db: Firestore;
  user: User;
  onCreateEventForDate: (date: Date) => void;
  onOpenDateItems: (date: Date) => void;
  onOpenInbox: () => void;
  onOpenInboxComposer: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenUndatedTasks: () => void;
  notificationSyncRevision?: number;
};

const weekLabels = ['日', '月', '火', '水', '木', '金', '土'];
const MAX_ITEMS_PER_CELL = 4;
const MONTH_PAGE_RADIUS = 60;
const MONTH_PAGE_COUNT = MONTH_PAGE_RADIUS * 2 + 1;

type MonthPage = {
  key: string;
  month: Date;
  visibleDays: CalendarDay[];
};

function getMonthDate(baseDate: Date, offset: number): Date {
  return new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
}

export function CalendarScreen({
  db,
  user,
  onCreateEventForDate,
  onOpenDateItems,
  onOpenInbox,
  onOpenInboxComposer,
  onOpenSearch,
  onOpenSettings,
  onOpenUndatedTasks,
  notificationSyncRevision = 0,
}: CalendarScreenProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const householdId = user.householdId;
  const monthListRef = useRef<FlatList<MonthPage>>(null);
  const currentPageIndexRef = useRef(MONTH_PAGE_RADIUS);
  const today = useMemo(() => new Date(), []);
  const baseMonth = useMemo(() => new Date(today.getFullYear(), today.getMonth(), 1), [today]);
  const [currentPageIndex, setCurrentPageIndexState] = useState(MONTH_PAGE_RADIUS);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [monthPickerYear, setMonthPickerYear] = useState(today.getFullYear());
  const visibleMonth = useMemo(
    () => getMonthDate(baseMonth, currentPageIndex - MONTH_PAGE_RADIUS),
    [baseMonth, currentPageIndex]
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [openableDateKey, setOpenableDateKey] = useState<string | null>(null);
  const { items, isLoading, errorMessage } = useCalendarItems(db, householdId);
  const notificationSync = useNotificationSync({
    householdId,
    userId: user.userId,
    items,
    enabled: !isLoading,
    refreshKey: notificationSyncRevision,
  });

  const monthPages = useMemo(
    () =>
      Array.from({ length: MONTH_PAGE_COUNT }, (_, index) => {
        const month = getMonthDate(baseMonth, index - MONTH_PAGE_RADIUS);
        return {
          key: toLocalDateKey(month),
          month,
          visibleDays: buildMonthGrid(month, today),
        };
      }),
    [baseMonth, today]
  );

  const itemsByDateKey = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const date = getDisplayDate(item);
      if (!date) continue;
      const key = toLocalDateKey(date);
      const list = map.get(key);
      if (list) {
        list.push(item);
      } else {
        map.set(key, [item]);
      }
    }
    return map;
  }, [items]);

  const undatedTasks = useMemo(() => getUndatedTasks(items), [items]);
  const openUndatedTaskCount = useMemo(
    () => undatedTasks.filter((item) => !item.isCompleted).length,
    [undatedTasks]
  );

  const bottomNavReservedHeight = 84 + insets.bottom;
  const pageWidth = Math.max(windowWidth, 1);
  const calendarCellWidth = (pageWidth - 6) / 7;
  const calendarCellHeight = Math.max(
    92,
    Math.min(132, Math.floor((windowHeight - bottomNavReservedHeight - insets.top - 86) / 6))
  );

  const updateCurrentPageIndex = useCallback((index: number) => {
    const nextIndex = Math.max(0, Math.min(MONTH_PAGE_COUNT - 1, index));
    if (currentPageIndexRef.current === nextIndex) return;

    currentPageIndexRef.current = nextIndex;
    setCurrentPageIndexState(nextIndex);
  }, []);

  const scrollToPageIndex = useCallback(
    (index: number, animated = true) => {
      const nextIndex = Math.max(0, Math.min(MONTH_PAGE_COUNT - 1, index));
      updateCurrentPageIndex(nextIndex);
      monthListRef.current?.scrollToOffset({
        animated,
        offset: nextIndex * pageWidth,
      });
    },
    [pageWidth, updateCurrentPageIndex]
  );

  const openMonthPicker = useCallback(() => {
    setMonthPickerYear(visibleMonth.getFullYear());
    setIsMonthPickerOpen(true);
  }, [visibleMonth]);

  const jumpToMonth = useCallback(
    (year: number, monthIndex: number) => {
      const targetMonth = new Date(year, monthIndex, 1);
      const offset =
        (targetMonth.getFullYear() - baseMonth.getFullYear()) * 12 +
        targetMonth.getMonth() -
        baseMonth.getMonth();
      scrollToPageIndex(MONTH_PAGE_RADIUS + offset, false);
      setIsMonthPickerOpen(false);
    },
    [baseMonth, scrollToPageIndex]
  );

  const syncPageIndexFromOffset = useCallback(
    (offsetX: number) => {
      updateCurrentPageIndex(Math.round(offsetX / pageWidth));
    },
    [pageWidth, updateCurrentPageIndex]
  );

  const handleMonthScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      syncPageIndexFromOffset(event.nativeEvent.contentOffset.x);
    },
    [syncPageIndexFromOffset]
  );

  const syncPageIndexFromScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      syncPageIndexFromOffset(event.nativeEvent.contentOffset.x);
    },
    [syncPageIndexFromOffset]
  );

  const handleDayPress = useCallback(
    (date: Date) => {
      const dateKey = toLocalDateKey(date);
      const action = getCalendarDateTapAction(openableDateKey, dateKey);
      setSelectedDate(date);
      setOpenableDateKey(dateKey);
      if (action === 'open') {
        onOpenDateItems(date);
      }
    },
    [onOpenDateItems, openableDateKey]
  );

  const renderMonthPage = useCallback(
    ({ item: page }: { item: MonthPage }) => (
      <View style={[styles.monthPage, { width: pageWidth }]}>
        <View style={styles.monthGrid}>
          {page.visibleDays.map((day, index) =>
            renderDayCell({
              day,
              isSelected: day.dateKey === toLocalDateKey(selectedDate),
              items: itemsByDateKey.get(day.dateKey) ?? [],
              onPress: () => handleDayPress(day.date),
              cellHeight: calendarCellHeight,
              cellWidth: calendarCellWidth,
              columnIndex: index % 7,
              userId: user.userId,
            })
          )}
        </View>
      </View>
    ),
    [
      calendarCellHeight,
      calendarCellWidth,
      handleDayPress,
      itemsByDateKey,
      pageWidth,
      selectedDate,
      user.userId,
    ]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomNavReservedHeight }]}
      >
        <View style={styles.monthHeader}>
          <Pressable
            accessibilityRole="button"
            onPress={() => scrollToPageIndex(currentPageIndex - 1, false)}
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>‹</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={openMonthPicker}
            style={styles.monthTitleButton}
          >
            <Text style={styles.monthTitle}>{formatMonthTitle(visibleMonth)}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => scrollToPageIndex(currentPageIndex + 1, false)}
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {weekLabels.map((label, index) => (
            <Text
              key={label}
              style={[
                styles.weekLabel,
                index === 0 && styles.weekLabelSunday,
                index === 6 && styles.weekLabelSaturday,
              ]}
            >
              {label}
            </Text>
          ))}
        </View>

        <View style={styles.monthGridFrame}>
          <FlatList
            ref={monthListRef}
            data={monthPages}
            decelerationRate="fast"
            directionalLockEnabled
            getItemLayout={(_, index) => ({
              index,
              length: pageWidth,
              offset: pageWidth * index,
            })}
            horizontal
            initialScrollIndex={MONTH_PAGE_RADIUS}
            initialNumToRender={3}
            keyExtractor={(page) => page.key}
            maxToRenderPerBatch={3}
            onMomentumScrollEnd={syncPageIndexFromScroll}
            onScroll={handleMonthScroll}
            onScrollToIndexFailed={(info) => {
              monthListRef.current?.scrollToOffset({
                animated: false,
                offset: info.index * pageWidth,
              });
            }}
            pagingEnabled
            renderItem={renderMonthPage}
            removeClippedSubviews
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            windowSize={5}
          />
        </View>

        {isLoading ? <Text style={styles.mutedText}>予定を読み込んでいます</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        {notificationSync.errorMessage ? (
          <Text style={styles.errorText}>{notificationSync.errorMessage}</Text>
        ) : null}
      </ScrollView>

      <Modal animationType="fade" transparent visible={isMonthPickerOpen}>
        <Pressable style={styles.monthPickerBackdrop} onPress={() => setIsMonthPickerOpen(false)}>
          <Pressable style={styles.monthPickerPanel}>
            <View style={styles.monthPickerHeader}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMonthPickerYear((year) => year - 1)}
                style={styles.monthPickerYearButton}
              >
                <Text style={styles.monthPickerYearButtonText}>‹</Text>
              </Pressable>
              <Text style={styles.monthPickerYearText}>{monthPickerYear}年</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMonthPickerYear((year) => year + 1)}
                style={styles.monthPickerYearButton}
              >
                <Text style={styles.monthPickerYearButtonText}>›</Text>
              </Pressable>
            </View>
            <View style={styles.monthPickerGrid}>
              {Array.from({ length: 12 }, (_, monthIndex) => (
                <Pressable
                  accessibilityRole="button"
                  key={monthIndex}
                  onPress={() => jumpToMonth(monthPickerYear, monthIndex)}
                  style={[
                    styles.monthPickerMonthButton,
                    visibleMonth.getFullYear() === monthPickerYear &&
                      visibleMonth.getMonth() === monthIndex &&
                      styles.monthPickerMonthButtonSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.monthPickerMonthText,
                      visibleMonth.getFullYear() === monthPickerYear &&
                        visibleMonth.getMonth() === monthIndex &&
                        styles.monthPickerMonthTextSelected,
                    ]}
                  >
                    {monthIndex + 1}月
                  </Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <BottomNavBar
        bottomInset={insets.bottom}
        onAddEvent={() => onCreateEventForDate(selectedDate)}
        onAddInbox={onOpenInboxComposer}
        onOpenInbox={onOpenInbox}
        onOpenSearch={onOpenSearch}
        onOpenSettings={onOpenSettings}
        onOpenUndatedTasks={onOpenUndatedTasks}
        undatedTaskCount={openUndatedTaskCount}
      />
    </SafeAreaView>
  );
}

function formatMonthTitle(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
}

function renderDayCell({
  day,
  isSelected,
  items,
  onPress,
  cellHeight,
  cellWidth,
  columnIndex,
  userId,
}: {
  day: ReturnType<typeof buildMonthGrid>[number];
  isSelected: boolean;
  items: CalendarItem[];
  onPress: () => void;
  cellHeight: number;
  cellWidth: number;
  columnIndex: number;
  userId: string;
}) {
  const dateTone = getCalendarDateTone(day.date);
  const hiddenItemCount = Math.max(0, items.length - MAX_ITEMS_PER_CELL);
  const hasOverflow = hiddenItemCount > 0;
  const visibleItems = items.slice(0, MAX_ITEMS_PER_CELL);

  return (
    <Pressable
      accessibilityRole="button"
      key={day.dateKey}
      onPress={onPress}
      style={[
        styles.dayCell,
        dateToneCellStyles[dateTone],
        !day.isCurrentMonth && styles.otherMonthCell,
        day.isToday && styles.todayCell,
        isSelected && styles.selectedDayCell,
        columnIndex > 0 && styles.dayCellColumnDivider,
        { minHeight: cellHeight, width: cellWidth },
      ]}
    >
      <Text
        style={[
          styles.dayText,
          dateToneTextStyles[dateTone],
          !day.isCurrentMonth && styles.otherMonthText,
          isSelected && styles.selectedDayText,
        ]}
      >
        {day.dayOfMonth}
      </Text>
      <View style={styles.cellItemsArea}>
        {visibleItems.map((item) => {
          const presentation = buildCalendarCellPresentation(item, userId, 24);
          return (
            <View
              key={item.itemId}
              style={[styles.cellItemPill, cellToneStyles[presentation.assigneeTone]]}
            >
              <Text numberOfLines={1} style={styles.cellItemTitle}>
                {presentation.title}
              </Text>
              <AssigneeDots tone={presentation.assigneeTone} />
            </View>
          );
        })}
        {hasOverflow ? (
          <View style={styles.cellOverflowRow}>
            <Text style={[styles.cellOverflowText, isSelected && styles.cellOverflowSelected]}>
              +{hiddenItemCount}件
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function AssigneeDots({ tone }: { tone: CalendarCellAssigneeTone }) {
  const dotTones: CalendarCellAssigneeTone[] = tone === 'both' ? ['self', 'partner'] : [tone];

  return (
    <View style={styles.assigneeDots}>
      {dotTones.map((dotTone) => (
        <View key={dotTone} style={[styles.assigneeDot, assigneeDotStyles[dotTone]]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: 0,
    paddingTop: spacing.md,
  },
  monthHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
  },
  monthButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  monthButtonText: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 30,
  },
  monthTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  monthTitleButton: {
    borderRadius: radius.lg,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  weekLabelSaturday: {
    color: colors.calendar.saturdayText,
  },
  weekLabelSunday: {
    color: colors.danger,
  },
  monthGridFrame: {
    overflow: 'hidden',
  },
  monthPage: {
    backgroundColor: colors.surface,
  },
  monthGrid: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  dayCell: {
    alignItems: 'stretch',
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderTopWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  dayCellColumnDivider: {
    borderLeftWidth: 1,
  },
  otherMonthCell: {
    backgroundColor: colors.surfaceMuted,
  },
  todayCell: {
    backgroundColor: colors.primarySoft,
  },
  selectedDayCell: {
    backgroundColor: colors.primary,
  },
  dayText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  otherMonthText: {
    color: colors.textSubtle,
  },
  selectedDayText: {
    color: colors.surface,
  },
  cellItemsArea: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  cellItemPill: {
    alignItems: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 3,
    minHeight: 17,
    overflow: 'hidden',
    paddingHorizontal: 4,
  },
  cellItemTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 13,
  },
  assigneeDots: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
    justifyContent: 'center',
  },
  assigneeDot: {
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: 8,
    width: 8,
  },
  cellOverflowRow: {
    alignItems: 'center',
    alignSelf: 'center',
    height: 14,
    justifyContent: 'center',
  },
  cellOverflowText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 13,
  },
  cellOverflowSelected: {
    color: colors.surface,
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
  monthPickerBackdrop: {
    alignItems: 'center',
    backgroundColor: colors.overlay,
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  monthPickerPanel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    gap: 18,
    padding: 18,
    width: '100%',
  },
  monthPickerHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthPickerYearButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.lg,
    height: 40,
    justifyContent: 'center',
    width: 48,
  },
  monthPickerYearButtonText: {
    color: colors.primary,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 28,
  },
  monthPickerYearText: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
  },
  monthPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthPickerMonthButton: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    width: '31%',
  },
  monthPickerMonthButtonSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  monthPickerMonthText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  monthPickerMonthTextSelected: {
    color: colors.surface,
  },
  undatedTaskRowText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
});

const cellToneStyles = StyleSheet.create<Record<CalendarCellAssigneeTone, object>>({
  self: {
    backgroundColor: colors.surface,
    borderColor: colors.assignee.self.border,
  },
  partner: {
    backgroundColor: colors.surface,
    borderColor: colors.assignee.partner.border,
  },
  both: {
    backgroundColor: colors.surface,
    borderColor: colors.assignee.both.border,
  },
  whoever: {
    backgroundColor: colors.surface,
    borderColor: colors.assignee.whoever.border,
  },
  unknown: {
    backgroundColor: colors.assignee.unknown.background,
    borderColor: colors.assignee.unknown.border,
  },
});

const assigneeDotStyles = StyleSheet.create<Record<CalendarCellAssigneeTone, object>>({
  self: {
    backgroundColor: colors.assignee.self.border,
  },
  partner: {
    backgroundColor: colors.assignee.partner.border,
  },
  both: {
    backgroundColor: colors.assignee.both.border,
  },
  whoever: {
    backgroundColor: colors.assignee.whoever.border,
  },
  unknown: {
    backgroundColor: colors.assignee.unknown.border,
  },
});

const dateToneCellStyles = StyleSheet.create<Record<CalendarDateTone, object>>({
  weekday: {},
  saturday: {
    backgroundColor: colors.calendar.saturdayBackground,
  },
  sunday: {
    backgroundColor: colors.calendar.sundayBackground,
  },
  holiday: {
    backgroundColor: colors.calendar.holidayBackground,
  },
});

const dateToneTextStyles = StyleSheet.create<Record<CalendarDateTone, object>>({
  weekday: {},
  saturday: {
    color: colors.calendar.saturdayText,
  },
  sunday: {
    color: colors.danger,
  },
  holiday: {
    color: colors.danger,
  },
});
