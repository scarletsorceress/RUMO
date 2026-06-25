import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/colors';
import { AuthService } from '../src/services/auth.service';
import { MeetingService } from '../src/services/meeting.service';
import { TeamService } from '../src/services/team.service';
import { Team } from '../src/types';

// ─── helpers ────────────────────────────────────────────────────────────────

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

function formatDate(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function displayDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function monthName(m: number) {
  return [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ][m];
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function firstWeekday(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = ['00', '15', '30', '45'];
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

// ─── types ───────────────────────────────────────────────────────────────────

type PickerMode = 'date' | 'start' | 'end' | null;

interface TimeState {
  hour: string;
  minute: string;
}

// ─── component ───────────────────────────────────────────────────────────────

export default function AgendarChamadaScreen() {
  const router = useRouter();

  // Teams
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [showTeamPicker, setShowTeamPicker] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Date state (calendar month view)
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());

  // Time state
  const [startTime, setStartTime] = useState<TimeState>({ hour: '09', minute: '00' });
  const [endTime, setEndTime] = useState<TimeState>({ hour: '10', minute: '00' });

  // Modal
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [tempTime, setTempTime] = useState<TimeState>({ hour: '09', minute: '00' });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    TeamService.listenToMyTeams((myTeams) => {
      setTeams(myTeams);
      if (myTeams.length === 1) setSelectedTeam(myTeams[0]);
    }).then((unsub) => { unsubscribe = unsub; });
    return () => unsubscribe?.();
  }, []);

  // ── calendar navigation ──────────────────────────────────────────────────

  const prevCalMonth = () => {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
  };

  const nextCalMonth = () => {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
  };

  const handleSelectDay = (day: number) => {
    setSelectedDay(day);
    setSelectedMonth(calMonth);
    setSelectedYear(calYear);
  };

  // ── time picker ──────────────────────────────────────────────────────────

  const openTimePicker = (mode: 'start' | 'end') => {
    setTempTime(mode === 'start' ? startTime : endTime);
    setPickerMode(mode);
  };

  const confirmTime = () => {
    if (pickerMode === 'start') setStartTime(tempTime);
    else if (pickerMode === 'end') setEndTime(tempTime);
    setPickerMode(null);
  };

  // ── submit ───────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!selectedTeam) return Alert.alert('Atenção', 'Selecione uma equipe.');
    if (!title.trim()) return Alert.alert('Atenção', 'Informe o título da chamada.');

    const start = `${startTime.hour}:${startTime.minute}`;
    const end = `${endTime.hour}:${endTime.minute}`;
    if (end <= start) return Alert.alert('Atenção', 'O horário de término deve ser após o início.');

    setLoading(true);
    const result = await MeetingService.create({
      teamId: selectedTeam.id,
      teamName: selectedTeam.name,
      title,
      description,
      date: formatDate(selectedYear, selectedMonth, selectedDay),
      startTime: start,
      endTime: end,
    });
    setLoading(false);

    if (result.success) {
      Alert.alert('Chamada agendada!', 'A reunião foi adicionada ao calendário.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } else {
      Alert.alert('Erro', result.error || 'Erro ao agendar.');
    }
  };

  // ── render ───────────────────────────────────────────────────────────────

  const isoSelected = formatDate(selectedYear, selectedMonth, selectedDay);
  const todayIso = formatDate(today.getFullYear(), today.getMonth(), today.getDate());

  // Build calendar grid
  const totalDays = daysInMonth(calYear, calMonth);
  const firstDay = firstWeekday(calYear, calMonth);
  const calCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calCells.push(null);
  for (let d = 1; d <= totalDays; d++) calCells.push(d);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Nova Chamada</Text>
          <Text style={styles.headerSubtitle}>Agendar reunião de equipe</Text>
        </View>
        <Ionicons name="calendar" size={24} color={Colors.white} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

        {/* ── Team selector ── */}
        <Text style={styles.label}>Equipe</Text>
        <TouchableOpacity style={styles.selector} onPress={() => setShowTeamPicker(!showTeamPicker)}>
          <Text style={[styles.selectorText, !selectedTeam && styles.placeholder]}>
            {selectedTeam ? selectedTeam.name : 'Selecione uma equipe'}
          </Text>
          <Ionicons name={showTeamPicker ? 'chevron-up' : 'chevron-down'} size={20} color={Colors.textMuted} />
        </TouchableOpacity>

        {showTeamPicker && (
          <View style={styles.dropdown}>
            {teams.length === 0 && (
              <Text style={styles.dropdownEmpty}>Nenhuma equipe encontrada.</Text>
            )}
            {teams.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.dropdownItem, selectedTeam?.id === t.id && styles.dropdownItemActive]}
                onPress={() => { setSelectedTeam(t); setShowTeamPicker(false); }}
              >
                <Text style={[styles.dropdownItemText, selectedTeam?.id === t.id && styles.dropdownItemTextActive]}>
                  {t.name}
                </Text>
                {selectedTeam?.id === t.id && (
                  <Ionicons name="checkmark" size={18} color={Colors.teamsPurple} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── Title ── */}
        <Text style={styles.label}>Título</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Revisão do Capítulo 2"
          placeholderTextColor={Colors.textPlaceholder}
          value={title}
          onChangeText={setTitle}
        />

        {/* ── Calendar date picker ── */}
        <Text style={styles.label}>Data</Text>
        <View style={styles.calendarCard}>
          {/* Month navigation */}
          <View style={styles.calMonthNav}>
            <TouchableOpacity style={styles.calNavBtn} onPress={prevCalMonth}>
              <Ionicons name="chevron-back" size={20} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.calMonthLabel}>{monthName(calMonth)} {calYear}</Text>
            <TouchableOpacity style={styles.calNavBtn} onPress={nextCalMonth}>
              <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.calWeekRow}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={styles.calWeekDay}>{d}</Text>
            ))}
          </View>

          {/* Day grid */}
          <View style={styles.calGrid}>
            {calCells.map((day, idx) => {
              if (day === null) return <View key={`e-${idx}`} style={styles.calCell} />;
              const iso = formatDate(calYear, calMonth, day);
              const isToday = iso === todayIso;
              const isSelected = iso === isoSelected;
              return (
                <TouchableOpacity
                  key={iso}
                  style={styles.calCell}
                  onPress={() => handleSelectDay(day)}
                  activeOpacity={0.7}
                >
                  <View style={[
                    styles.calDayCircle,
                    isToday && !isSelected && styles.calTodayCircle,
                    isSelected && styles.calSelectedCircle,
                  ]}>
                    <Text style={[
                      styles.calDayText,
                      isToday && !isSelected && styles.calTodayText,
                      isSelected && styles.calSelectedText,
                    ]}>
                      {day}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Selected date display */}
          <View style={styles.calSelectedBanner}>
            <Ionicons name="calendar-outline" size={16} color={Colors.teamsPurple} />
            <Text style={styles.calSelectedBannerText}>
              Selecionado: {displayDate(isoSelected)}
            </Text>
          </View>
        </View>

        {/* ── Time pickers ── */}
        <View style={styles.timeRow}>
          <View style={styles.timeCol}>
            <Text style={styles.label}>Início</Text>
            <TouchableOpacity style={styles.selector} onPress={() => openTimePicker('start')}>
              <Ionicons name="time-outline" size={18} color={Colors.teamsPurple} style={styles.fieldIcon} />
              <Text style={styles.selectorText}>{startTime.hour}:{startTime.minute}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.timeSep}>
            <Text style={styles.timeSepText}>→</Text>
          </View>
          <View style={styles.timeCol}>
            <Text style={styles.label}>Término</Text>
            <TouchableOpacity style={styles.selector} onPress={() => openTimePicker('end')}>
              <Ionicons name="time-outline" size={18} color={Colors.teamsBlue} style={styles.fieldIcon} />
              <Text style={styles.selectorText}>{endTime.hour}:{endTime.minute}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Description ── */}
        <Text style={styles.label}>
          Descrição <Text style={styles.optional}>(opcional)</Text>
        </Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          placeholder="Pauta, link da chamada, etc."
          placeholderTextColor={Colors.textPlaceholder}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        {/* ── Submit ── */}
        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          <Ionicons name="calendar-outline" size={20} color={Colors.white} style={{ marginRight: 8 }} />
          <Text style={styles.submitText}>{loading ? 'Agendando...' : 'Agendar Chamada'}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Time Picker Modal ── */}
      <Modal
        visible={pickerMode === 'start' || pickerMode === 'end'}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerMode(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {pickerMode === 'start' ? 'Horário de Início' : 'Horário de Término'}
            </Text>

            {/* Hour selector */}
            <Text style={styles.modalSectionLabel}>Hora</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeScrollContent}>
              {HOURS.map((h) => (
                <TouchableOpacity
                  key={h}
                  style={[styles.timeChip, tempTime.hour === h && styles.timeChipActive]}
                  onPress={() => setTempTime(t => ({ ...t, hour: h }))}
                >
                  <Text style={[styles.timeChipText, tempTime.hour === h && styles.timeChipTextActive]}>
                    {h}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Minute selector */}
            <Text style={styles.modalSectionLabel}>Minutos</Text>
            <View style={styles.minuteRow}>
              {MINUTES.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.timeChip, styles.minuteChip, tempTime.minute === m && styles.timeChipActive]}
                  onPress={() => setTempTime(t => ({ ...t, minute: m }))}
                >
                  <Text style={[styles.timeChipText, tempTime.minute === m && styles.timeChipTextActive]}>
                    :{m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Preview */}
            <View style={styles.timePreview}>
              <Text style={styles.timePreviewText}>{tempTime.hour}:{tempTime.minute}</Text>
            </View>

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setPickerMode(null)}>
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmTime}>
                <Text style={styles.modalConfirmText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primary },

  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: { marginRight: 10, padding: 4 },
  headerTitleContainer: { flex: 1 },
  headerTitle: { color: Colors.white, fontSize: 18, fontWeight: 'bold' },
  headerSubtitle: { color: '#B0BEC5', fontSize: 12, marginTop: 2 },

  scroll: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 20, paddingBottom: 40 },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
    marginBottom: 6,
    marginTop: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  optional: { fontWeight: '400', textTransform: 'none', letterSpacing: 0 },

  input: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  inputMultiline: { minHeight: 90, paddingTop: 12 },

  selector: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectorText: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  placeholder: { color: Colors.textPlaceholder },
  fieldIcon: { marginRight: 10 },

  dropdown: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownEmpty: { padding: 14, color: Colors.textMuted, textAlign: 'center' },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  dropdownItemActive: { backgroundColor: '#EEF0FF' },
  dropdownItemText: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  dropdownItemTextActive: { color: Colors.teamsPurple, fontWeight: '600' },

  // ── Calendar ──────────────────────────────────────────────────────────────
  calendarCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  calMonthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  calNavBtn: { padding: 6 },
  calMonthLabel: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  calWeekRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  calWeekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  calCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calTodayCircle: { borderWidth: 2, borderColor: Colors.teamsPurple },
  calSelectedCircle: { backgroundColor: Colors.teamsPurple },
  calDayText: { fontSize: 14, color: Colors.textPrimary, fontWeight: '500' },
  calTodayText: { color: Colors.teamsPurple, fontWeight: '700' },
  calSelectedText: { color: Colors.white, fontWeight: '700' },
  calSelectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    backgroundColor: '#F5F4FF',
  },
  calSelectedBannerText: { fontSize: 14, fontWeight: '600', color: Colors.teamsPurple },

  // ── Time row ──────────────────────────────────────────────────────────────
  timeRow: { flexDirection: 'row', alignItems: 'flex-end' },
  timeCol: { flex: 1 },
  timeSep: { paddingHorizontal: 10, paddingBottom: 13 },
  timeSepText: { fontSize: 18, color: Colors.textMuted },

  // ── Submit ────────────────────────────────────────────────────────────────
  submitButton: {
    backgroundColor: Colors.teamsPurple,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 28,
    elevation: 3,
    shadowColor: Colors.teamsPurple,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  submitDisabled: { backgroundColor: Colors.textPlaceholder, shadowOpacity: 0 },
  submitText: { color: Colors.white, fontSize: 16, fontWeight: 'bold' },

  // ── Time Picker Modal ─────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 24,
    width: '100%',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  timeScrollContent: { paddingBottom: 4, gap: 8 },
  minuteRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  timeChip: {
    minWidth: 48,
    height: 40,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    backgroundColor: Colors.white,
  },
  minuteChip: { flex: 1 },
  timeChipActive: {
    backgroundColor: Colors.teamsPurple,
    borderColor: Colors.teamsPurple,
  },
  timeChipText: { fontSize: 14, color: Colors.textPrimary, fontWeight: '500' },
  timeChipTextActive: { color: Colors.white, fontWeight: '700' },
  timePreview: {
    alignSelf: 'center',
    marginVertical: 14,
    backgroundColor: '#EEF0FF',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 12,
  },
  timePreviewText: { fontSize: 36, fontWeight: '800', color: Colors.teamsPurple, letterSpacing: 2 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  modalCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  modalCancelText: { fontSize: 15, fontWeight: '600', color: Colors.textMuted },
  modalConfirm: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: Colors.teamsPurple,
    alignItems: 'center',
  },
  modalConfirmText: { fontSize: 15, fontWeight: '700', color: Colors.white },
});
