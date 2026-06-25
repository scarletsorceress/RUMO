import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/colors';
import { AuthService } from '../src/services/auth.service';
import { MeetingService } from '../src/services/meeting.service';
import { NotificationService } from '../src/services/notification.service';
import { Meeting } from '../src/types';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

// Color palette for team badges
const TEAM_COLORS = [
  '#5B5FC7', '#27AE60', '#E67E22', '#2980B9', '#8E44AD',
  '#E74C3C', '#1ABC9C', '#F39C12',
];

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

function toISODate(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export default function CalendarioScreen() {
  const router = useRouter();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    toISODate(today.getFullYear(), today.getMonth(), today.getDate()),
  );

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');

  useEffect(() => {
    const user = AuthService.getCurrentUser();
    if (user) setCurrentUserId(user.uid);

    let unsubscribe: (() => void) | undefined;
    MeetingService.listenToMyMeetings((m) => {
      setMeetings(m);
      // Auto-schedule / clean up local notifications whenever the meetings list changes
      NotificationService.syncMeetingsNotifications(m);
    }).then((unsub) => {
      unsubscribe = unsub;
    });
    return () => unsubscribe?.();
  }, []);

  // --- Calendar grid ---
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  // --- Meetings grouped by date ---
  const meetingsByDate = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const m of meetings) {
      if (!map[m.date]) map[m.date] = [];
      map[m.date].push(m);
    }
    return map;
  }, [meetings]);

  // Unique team ids for color assignment
  const teamColorMap = useMemo(() => {
    const ids = [...new Set(meetings.map((m) => m.teamId))];
    const map: Record<string, string> = {};
    ids.forEach((id, i) => { map[id] = TEAM_COLORS[i % TEAM_COLORS.length]; });
    return map;
  }, [meetings]);

  const selectedMeetings = meetingsByDate[selectedDate] ?? [];

  // --- Navigation ---
  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const handleDeleteMeeting = (meeting: Meeting) => {
    if (meeting.createdBy !== currentUserId) {
      Alert.alert('Sem permissão', 'Você só pode remover reuniões que criou.');
      return;
    }
    Alert.alert(
      'Remover chamada',
      `Deseja remover "${meeting.title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            const result = await MeetingService.delete(meeting.id);
            if (!result.success) Alert.alert('Erro', result.error);
          },
        },
      ],
    );
  };

  const todayIso = toISODate(today.getFullYear(), today.getMonth(), today.getDate());

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Calendário</Text>
          <Text style={styles.headerSubtitle}>Chamadas agendadas</Text>
        </View>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => router.push('/agendar-chamada')}
        >
          <Ionicons name="add" size={22} color={Colors.white} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Month navigation ── */}
        <View style={styles.monthNav}>
          <TouchableOpacity style={styles.navArrow} onPress={prevMonth}>
            <Ionicons name="chevron-back" size={22} color={Colors.primary} />
          </TouchableOpacity>
          <Text style={styles.monthLabel}>
            {MONTHS[viewMonth]} {viewYear}
          </Text>
          <TouchableOpacity style={styles.navArrow} onPress={nextMonth}>
            <Ionicons name="chevron-forward" size={22} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* ── Weekday headers ── */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={styles.weekDay}>{d}</Text>
          ))}
        </View>

        {/* ── Calendar grid ── */}
        <View style={styles.grid}>
          {calendarDays.map((day, idx) => {
            if (day === null) return <View key={`empty-${idx}`} style={styles.cell} />;

            const iso = toISODate(viewYear, viewMonth, day);
            const isToday = iso === todayIso;
            const isSelected = iso === selectedDate;
            const hasMeetings = (meetingsByDate[iso]?.length ?? 0) > 0;
            const dotColors = hasMeetings
              ? [...new Set(meetingsByDate[iso].map(m => teamColorMap[m.teamId]))]
              : [];

            return (
              <TouchableOpacity
                key={iso}
                style={[styles.cell, isSelected && styles.cellSelected]}
                onPress={() => setSelectedDate(iso)}
                activeOpacity={0.7}
              >
                <View style={[styles.dayCircle, isToday && !isSelected && styles.todayCircle, isSelected && styles.selectedCircle]}>
                  <Text style={[styles.dayText, isToday && !isSelected && styles.todayText, isSelected && styles.selectedText]}>
                    {day}
                  </Text>
                </View>
                {/* Meeting dots */}
                <View style={styles.dotsRow}>
                  {dotColors.slice(0, 3).map((color, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: color }]} />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Selected date meetings ── */}
        <View style={styles.dayPanel}>
          <View style={styles.dayPanelHeader}>
            <Text style={styles.dayPanelTitle}>
              {(() => {
                const [y, m, d] = selectedDate.split('-');
                return `${d}/${m}/${y}`;
              })()}
            </Text>
            <Text style={styles.dayPanelCount}>
              {selectedMeetings.length === 0
                ? 'Sem chamadas'
                : `${selectedMeetings.length} chamada${selectedMeetings.length > 1 ? 's' : ''}`}
            </Text>
          </View>

          {selectedMeetings.length === 0 ? (
            <View style={styles.emptyDay}>
              <Ionicons name="calendar-outline" size={40} color={Colors.border} />
              <Text style={styles.emptyDayText}>Nenhuma chamada neste dia.</Text>
              <TouchableOpacity
                style={styles.scheduleHereBtn}
                onPress={() => router.push('/agendar-chamada')}
              >
                <Text style={styles.scheduleHereBtnText}>+ Agendar neste dia</Text>
              </TouchableOpacity>
            </View>
          ) : (
            selectedMeetings
              .sort((a, b) => a.startTime.localeCompare(b.startTime))
              .map((meeting) => (
                <MeetingCard
                  key={meeting.id}
                  meeting={meeting}
                  color={teamColorMap[meeting.teamId] ?? Colors.teamsPurple}
                  isOwner={meeting.createdBy === currentUserId}
                  onDelete={() => handleDeleteMeeting(meeting)}
                />
              ))
          )}
        </View>

        {/* ── Upcoming meetings ── */}
        {meetings.filter(m => m.date > selectedDate).length > 0 && (
          <View style={styles.upcomingSection}>
            <Text style={styles.upcomingSectionTitle}>Próximas chamadas</Text>
            {meetings
              .filter(m => m.date > selectedDate)
              .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
              .slice(0, 5)
              .map((meeting) => (
                <TouchableOpacity
                  key={meeting.id}
                  style={styles.upcomingCard}
                  onPress={() => setSelectedDate(meeting.date)}
                >
                  <View style={[styles.upcomingStripe, { backgroundColor: teamColorMap[meeting.teamId] ?? Colors.teamsPurple }]} />
                  <View style={styles.upcomingContent}>
                    <Text style={styles.upcomingTitle} numberOfLines={1}>{meeting.title}</Text>
                    <Text style={styles.upcomingMeta}>
                      {(() => {
                        const [y, m, d] = meeting.date.split('-');
                        return `${d}/${m} · ${meeting.startTime}–${meeting.endTime}`;
                      })()}
                    </Text>
                    <Text style={styles.upcomingTeam} numberOfLines={1}>{meeting.teamName}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
                </TouchableOpacity>
              ))}
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* ── FAB ── */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/agendar-chamada')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color={Colors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Meeting Card Component
// ─────────────────────────────────────────────────────────────────────────────
function MeetingCard({
  meeting,
  color,
  isOwner,
  onDelete,
}: {
  meeting: Meeting;
  color: string;
  isOwner: boolean;
  onDelete: () => void;
}) {
  return (
    <View style={styles.meetingCard}>
      <View style={[styles.meetingStripe, { backgroundColor: color }]} />
      <View style={styles.meetingContent}>
        <View style={styles.meetingHeaderRow}>
          <Text style={styles.meetingTitle} numberOfLines={2}>{meeting.title}</Text>
          {isOwner && (
            <TouchableOpacity onPress={onDelete} style={styles.deleteBtn}>
              <Ionicons name="trash-outline" size={18} color={Colors.danger} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.meetingDetailRow}>
          <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
          <Text style={styles.meetingMeta}>{meeting.startTime} – {meeting.endTime}</Text>
        </View>

        <View style={styles.meetingDetailRow}>
          <Ionicons name="people-outline" size={14} color={Colors.textMuted} />
          <Text style={styles.meetingMeta} numberOfLines={1}>{meeting.teamName}</Text>
        </View>

        {!!meeting.description && (
          <View style={styles.meetingDetailRow}>
            <Ionicons name="document-text-outline" size={14} color={Colors.textMuted} />
            <Text style={styles.meetingDesc} numberOfLines={2}>{meeting.description}</Text>
          </View>
        )}

        <View style={styles.meetingDetailRow}>
          <Ionicons name="person-outline" size={14} color={Colors.textMuted} />
          <Text style={styles.meetingOrganizer}>Organizado por {meeting.createdByName}</Text>
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primary },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.primary,
  },
  backButton: { padding: 4, marginRight: 8 },
  headerCenter: { flex: 1 },
  headerTitle: { color: Colors.white, fontSize: 20, fontWeight: 'bold' },
  headerSubtitle: { color: '#B0BEC5', fontSize: 12, marginTop: 1 },
  newButton: {
    backgroundColor: Colors.teamsPurple,
    borderRadius: 20,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scroll: { flex: 1, backgroundColor: Colors.background },

  // Month nav
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  navArrow: { padding: 6 },
  monthLabel: { fontSize: 17, fontWeight: '700', color: Colors.primary },

  // Weekday headers
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Colors.white,
    paddingBottom: 8,
  },
  cell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  cellSelected: {
    backgroundColor: '#EEF0FF',
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCircle: {
    borderWidth: 2,
    borderColor: Colors.teamsPurple,
  },
  selectedCircle: {
    backgroundColor: Colors.teamsPurple,
  },
  dayText: { fontSize: 14, color: Colors.textPrimary, fontWeight: '500' },
  todayText: { color: Colors.teamsPurple, fontWeight: '700' },
  selectedText: { color: Colors.white, fontWeight: '700' },
  dotsRow: { flexDirection: 'row', marginTop: 2, gap: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },

  // Day panel
  dayPanel: {
    backgroundColor: Colors.white,
    marginTop: 12,
    marginHorizontal: 12,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  dayPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  dayPanelTitle: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  dayPanelCount: { fontSize: 13, color: Colors.textMuted },

  emptyDay: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  emptyDayText: { color: Colors.textMuted, marginTop: 10, fontSize: 14 },
  scheduleHereBtn: { marginTop: 12 },
  scheduleHereBtnText: { color: Colors.teamsPurple, fontWeight: '600', fontSize: 14 },

  // Meeting card
  meetingCard: {
    flexDirection: 'row',
    marginHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  meetingStripe: { width: 4 },
  meetingContent: { flex: 1, padding: 14 },
  meetingHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  meetingTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.textPrimary, lineHeight: 20 },
  deleteBtn: { padding: 4, marginLeft: 8 },
  meetingDetailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  meetingMeta: { fontSize: 13, color: Colors.textMuted, flex: 1 },
  meetingDesc: { fontSize: 13, color: Colors.textMuted, flex: 1, lineHeight: 18 },
  meetingOrganizer: { fontSize: 12, color: Colors.textMuted, flex: 1, fontStyle: 'italic' },

  // Upcoming section
  upcomingSection: { marginTop: 16, marginHorizontal: 12 },
  upcomingSectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.textMuted, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  upcomingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  upcomingStripe: { width: 4, alignSelf: 'stretch' },
  upcomingContent: { flex: 1, paddingHorizontal: 12, paddingVertical: 12 },
  upcomingTitle: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary, marginBottom: 2 },
  upcomingMeta: { fontSize: 12, color: Colors.textMuted },
  upcomingTeam: { fontSize: 12, color: Colors.teamsPurple, marginTop: 2, fontWeight: '500' },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: Colors.teamsPurple,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: Colors.teamsPurple,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
});
