import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Avatar} from '../../components/ui/Avatar';
import {Badge} from '../../components/ui/Badge';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import apiClient from '../../services/apiClient';
import {useAuthStore} from '../../store/authStore';

interface Message {
  id: string;
  content: string;
  senderId: string;
  messageType: string;
  createdAt: string;
  isRead: boolean;
}

const QUICK_REPLIES = ["I'm outside", 'On my way', '5 minutes'];

export const DriverChatScreen = ({navigation, route}: any) => {
  const {jobId, driver} = route.params || {};
  const user = useAuthStore(s => s.user);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const driverName = driver?.firstName
    ? `${driver.firstName} ${(driver.lastName || '').charAt(0)}.`
    : driver?.name || 'Driver';
  const driverPlate = driver?.plate || driver?.vehiclePlate || '';

  const fetchMessages = useCallback(async () => {
    if (!jobId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/messages/job/${jobId}`);
      const data = response.data?.data ?? response.data?.messages ?? response.data ?? [];
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch messages:', error);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    // Scroll to bottom when messages change
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({animated: true});
    }, 100);
  }, [messages]);

  const handleSend = async (text?: string) => {
    const content = (text || message).trim();
    if (!content || !driver?.id || !jobId) return;

    // Optimistically add message to UI
    const optimisticMsg: Message = {
      id: `temp-${Date.now()}`,
      content,
      senderId: user?.id || '',
      messageType: 'TEXT',
      createdAt: new Date().toISOString(),
      isRead: false,
    };
    setMessages(prev => [...prev, optimisticMsg]);
    setMessage('');

    try {
      setSending(true);
      const response = await apiClient.post('/api/messages', {
        receiverId: driver.id,
        content,
        messageType: 'TEXT',
        jobId,
      });
      // Replace optimistic message with real one if returned
      const real = response.data?.data ?? response.data;
      if (real?.id) {
        setMessages(prev =>
          prev.map(m => (m.id === optimisticMsg.id ? {...real} : m)),
        );
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      // Keep the optimistic message but could mark as failed
    } finally {
      setSending(false);
    }
  };

  const handleQuickReply = (reply: string) => {
    handleSend(reply);
  };

  // No active conversation state
  if (!jobId) {
    return (
      <Screen>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Icon name="arrow-back" size={24} color={Colors.dark.text} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>Chat</Text>
          </View>
        </View>
        <View style={styles.noConversation}>
          <Icon name="chat-bubble-outline" size={56} color={Colors.dark.textMuted} />
          <Text style={styles.noConversationText}>No active conversation</Text>
          <Text style={styles.noConversationSub}>
            Book a ride to chat with your driver
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color={Colors.dark.text} />
        </TouchableOpacity>
        <Avatar name={driverName} size={38} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{driverName}</Text>
          {driverPlate ? <Text style={styles.headerPlate}>{driverPlate}</Text> : null}
        </View>
        <Badge label="Arrived" variant="success" />
      </View>

      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        {/* Messages */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.dark.primary} />
            <Text style={styles.loadingText}>Loading messages...</Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.messagesContent}
            style={styles.messagesList}
            onContentSizeChange={() =>
              scrollViewRef.current?.scrollToEnd({animated: false})
            }>
            {messages.length === 0 ? (
              <View style={styles.emptyMessages}>
                <Text style={styles.emptyMessagesText}>
                  No messages yet. Say hello!
                </Text>
              </View>
            ) : (
              messages.map(msg => {
                if (msg.messageType === 'SYSTEM') {
                  return (
                    <View key={msg.id} style={styles.systemBubble}>
                      <Text style={styles.systemText}>{msg.content}</Text>
                    </View>
                  );
                }
                const isOutgoing = msg.senderId === user?.id;
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.bubbleRow,
                      isOutgoing ? styles.bubbleRowRight : styles.bubbleRowLeft,
                    ]}>
                    <View
                      style={[
                        styles.bubble,
                        isOutgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
                      ]}>
                      <Text
                        style={[
                          styles.bubbleText,
                          isOutgoing
                            ? styles.bubbleTextOutgoing
                            : styles.bubbleTextIncoming,
                        ]}>
                        {msg.content}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        {/* Quick Replies */}
        <View style={styles.quickReplies}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {QUICK_REPLIES.map(reply => (
              <TouchableOpacity
                key={reply}
                style={styles.quickReplyPill}
                onPress={() => handleQuickReply(reply)}>
                <Text style={styles.quickReplyText}>{reply}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Input Area */}
        <View style={styles.inputArea}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor={Colors.dark.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, sending && {opacity: 0.6}]}
              onPress={() => handleSend()}
              disabled={sending || !message.trim()}>
              <Icon name="send" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.actionsRow}>
            {['chat', 'my-location', 'image', 'camera-alt', 'record-voice-over', 'mic'].map(
              iconName => (
                <TouchableOpacity key={iconName} style={styles.actionIcon}>
                  <Icon name={iconName} size={22} color={Colors.dark.textMuted} />
                </TouchableOpacity>
              ),
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  backBtn: {width: 40, height: 40, justifyContent: 'center', alignItems: 'center'},
  headerInfo: {flex: 1, marginLeft: Spacing.sm},
  headerName: {...Typography.titleSmall, color: Colors.dark.text},
  headerPlate: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  chatContainer: {flex: 1},
  messagesList: {flex: 1},
  messagesContent: {padding: Spacing.lg, paddingBottom: Spacing.sm},
  bubbleRow: {marginBottom: Spacing.md, maxWidth: '80%'},
  bubbleRowLeft: {alignSelf: 'flex-start'},
  bubbleRowRight: {alignSelf: 'flex-end'},
  bubble: {
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  bubbleIncoming: {
    backgroundColor: Colors.dark.surface,
    borderTopLeftRadius: 4,
  },
  bubbleOutgoing: {
    backgroundColor: Colors.dark.primary,
    borderTopRightRadius: 4,
  },
  bubbleText: {...Typography.bodyMedium},
  bubbleTextIncoming: {color: Colors.dark.text},
  bubbleTextOutgoing: {color: '#FFFFFF'},
  systemBubble: {alignSelf: 'center', marginVertical: Spacing.md},
  systemText: {...Typography.bodySmall, color: Colors.dark.textMuted, fontStyle: 'italic'},
  quickReplies: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  quickReplyPill: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginRight: Spacing.sm,
  },
  quickReplyText: {...Typography.labelSmall, color: Colors.dark.textSecondary},
  inputArea: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  inputRow: {flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm},
  textInput: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    color: Colors.dark.text,
    ...Typography.bodyMedium,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  actionIcon: {padding: Spacing.sm},
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
    marginTop: Spacing.md,
  },
  emptyMessages: {
    alignItems: 'center',
    paddingVertical: Spacing.huge,
  },
  emptyMessagesText: {
    ...Typography.bodyMedium,
    color: Colors.dark.textMuted,
  },
  noConversation: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxl,
  },
  noConversationText: {
    ...Typography.titleSmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.lg,
  },
  noConversationSub: {
    ...Typography.bodySmall,
    color: Colors.dark.textMuted,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});
