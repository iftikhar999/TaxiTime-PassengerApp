import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform} from 'react-native';
import {Screen} from '../../components/layout/Screen';
import {Header} from '../../components/layout/Header';
import {Colors, Typography, Spacing, BorderRadius} from '../../theme';
import Icon from 'react-native-vector-icons/MaterialIcons';

const MESSAGES = [
  {id: '1', type: 'system', text: 'Hello! How can we help you today?'},
  {id: '2', type: 'outgoing', text: 'I was overcharged on my last ride'},
  {id: '3', type: 'system', text: "I'll look into that for you. Can you provide the trip date?"},
];

export const SupportChatScreen = ({navigation, route}: any) => {
  const [message, setMessage] = useState('');

  return (
    <Screen>
      <Header title="Support Chat" onBack={() => navigation.goBack()} />

      {/* Context Bar */}
      <View style={styles.contextBar}>
        <Icon name="support-agent" size={18} color={Colors.dark.primary} />
        <Text style={styles.contextText}>Support</Text>
        <View style={styles.contextDot} />
        <Text style={styles.contextTrip}>Trip #JOB_001</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        {/* Messages */}
        <ScrollView contentContainerStyle={styles.messagesContent} style={styles.messagesList}>
          {MESSAGES.map(msg => {
            const isOutgoing = msg.type === 'outgoing';
            const isSystem = msg.type === 'system';
            return (
              <View
                key={msg.id}
                style={[
                  styles.bubbleRow,
                  isOutgoing ? styles.bubbleRowRight : styles.bubbleRowLeft,
                ]}>
                {isSystem && (
                  <View style={styles.supportAvatar}>
                    <Icon name="support-agent" size={18} color={Colors.dark.primary} />
                  </View>
                )}
                <View style={[styles.bubble, isOutgoing ? styles.bubbleOutgoing : styles.bubbleIncoming]}>
                  <Text style={[styles.bubbleText, isOutgoing ? styles.bubbleTextOutgoing : styles.bubbleTextIncoming]}>
                    {msg.text}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Input Area */}
        <View style={styles.inputArea}>
          <View style={styles.inputRow}>
            <TouchableOpacity style={styles.attachBtn}>
              <Icon name="attach-file" size={22} color={Colors.dark.textMuted} />
            </TouchableOpacity>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor={Colors.dark.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline
            />
            <TouchableOpacity style={styles.sendBtn}>
              <Icon name="send" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.border,
  },
  contextText: {...Typography.labelMedium, color: Colors.dark.text, marginLeft: Spacing.sm},
  contextDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.textMuted,
    marginHorizontal: Spacing.sm,
  },
  contextTrip: {...Typography.bodySmall, color: Colors.dark.textSecondary},
  chatContainer: {flex: 1},
  messagesList: {flex: 1},
  messagesContent: {padding: Spacing.lg, paddingBottom: Spacing.sm},
  bubbleRow: {flexDirection: 'row', marginBottom: Spacing.md, maxWidth: '85%'},
  bubbleRowLeft: {alignSelf: 'flex-start'},
  bubbleRowRight: {alignSelf: 'flex-end'},
  supportAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(59,130,246,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
    marginTop: 4,
  },
  bubble: {
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flex: 1,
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
  inputArea: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.background,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  inputRow: {flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm},
  attachBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.dark.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
});
