import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { AuthService } from '../../src/services/auth.service';
import { ChatService } from '../../src/services/chat.service';
import { TeamService } from '../../src/services/team.service';
import { Message, Team } from '../../src/types';

export default function TeamChatScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [team, setTeam] = useState<Team | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [myUserId, setMyUserId] = useState('');

  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    const user = AuthService.getCurrentUser();
    if (user) setMyUserId(user.uid);

    async function loadData() {
      if (typeof id === 'string') {
        const data = await TeamService.getTeamById(id);
        setTeam(data);
      }
    }
    loadData();

    if (typeof id === 'string') {
      const unsubscribe = ChatService.listenToMessages(id, (msgs) => {
        setMessages(msgs);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      });
      return () => unsubscribe();
    }
  }, [id]);

  const handleSend = async () => {
    if (!newMessage.trim() || typeof id !== 'string') return;

    const text = newMessage.trim();
    setNewMessage('');

    const success = await ChatService.sendMessage(id, text);
    if (!success) {
      setNewMessage(text);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMyMessage = item.authorId === myUserId;

    return (
      <View
        style={[
          styles.messageContainer,
          isMyMessage ? styles.myMessageContainer : styles.otherMessageContainer,
        ]}
      >
        {!isMyMessage && <Text style={styles.messageAuthor}>{item.authorName}</Text>}
        <View style={[styles.messageBubble, isMyMessage ? styles.myBubble : styles.otherBubble]}>
          <Text style={[styles.messageText, isMyMessage ? styles.myMessageText : styles.otherMessageText]}>
            {item.text}
          </Text>
        </View>
        <Text style={styles.messageTime}>
          {item.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={28} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{team?.name || 'Carregando...'}</Text>
            <Text style={styles.headerSubtitle}>{team?.topic || '...'}</Text>
          </View>
        </View>

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.chatList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        <View style={styles.inputContainer}>
          <View style={styles.textInputWrapper}>
            <TextInput
              style={styles.textInput}
              placeholder="Digite uma mensagem"
              placeholderTextColor={Colors.textMuted}
              value={newMessage}
              onChangeText={setNewMessage}
              multiline
              onSubmitEditing={handleSend}
              blurOnSubmit={false}
            />
          </View>

          <TouchableOpacity
            style={[styles.sendButton, !newMessage.trim() && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!newMessage.trim()}
          >
            <Ionicons
              name="send"
              size={20}
              color={newMessage.trim() ? Colors.white : Colors.textLight}
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primary },
  container: { flex: 1, backgroundColor: '#F3F2F1' },

  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 15,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  backButton: { marginRight: 10, padding: 5 },
  headerTitleContainer: { flex: 1 },
  headerTitle: { color: Colors.white, fontSize: 18, fontWeight: 'bold' },
  headerSubtitle: { color: '#B0BEC5', fontSize: 12 },

  chatList: { padding: 15, paddingBottom: 8 },

  messageContainer: { marginBottom: 12, maxWidth: '80%' },
  myMessageContainer: { alignSelf: 'flex-end' },
  otherMessageContainer: { alignSelf: 'flex-start' },
  messageAuthor: { fontSize: 12, color: '#605E5C', marginBottom: 4, marginLeft: 4 },
  messageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  myBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: Colors.white,
    borderBottomLeftRadius: 4,
  },
  messageText: { fontSize: 15, lineHeight: 21 },
  myMessageText: { color: Colors.white },
  otherMessageText: { color: '#242424' },
  messageTime: { fontSize: 10, color: '#A19F9D', marginTop: 3, alignSelf: 'flex-end' },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 16 : 10,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: '#EDEBE9',
    gap: 8,
  },
  textInputWrapper: {
    flex: 1,
    backgroundColor: '#F3F2F1',
    borderRadius: 22,
    minHeight: 44,
    maxHeight: 120,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  textInput: { fontSize: 15, color: '#242424', maxHeight: 100 },
  sendButton: {
    backgroundColor: Colors.primary,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: { backgroundColor: '#E0E0E0' },
});
