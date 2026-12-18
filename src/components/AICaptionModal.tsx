import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { VillageTheme } from '@/constants/theme';
import {
  AICaptionMessage,
  QUICK_PROMPT_SUGGESTIONS,
  loadChatHistory,
  saveChatHistory,
  clearChatHistory,
  generateAICaptions,
} from '@/services/aiCaptionService';

interface AICaptionModalProps {
  visible: boolean;
  onClose: () => void;
  villageName?: string;
}

export function AICaptionModal({ visible, onClose, villageName = 'Chinnalapatti' }: AICaptionModalProps) {
  const [messages, setMessages] = useState<AICaptionMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);

  // Load chat history from local storage when modal opens
  useEffect(() => {
    if (visible) {
      loadInitialHistory();
    }
  }, [visible]);

  const loadInitialHistory = async () => {
    const history = await loadChatHistory();
    if (history.length === 0) {
      // Default welcome message from AI
      const welcome: AICaptionMessage = {
        id: 'msg_welcome',
        sender: 'ai',
        text: `Vanakkam! 🙏 I am your Village AI Caption Assistant for ${villageName}.\n\nTell me what your post is about (e.g., "festival photos", "broken water pipe", "Kabaddi match"), and I will give you catchy captions in English & Tamil with emojis and hashtags! ✨`,
        timestamp: 'Just now',
      };
      setMessages([welcome]);
      await saveChatHistory([welcome]);
    } else {
      setMessages(history);
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const promptToSend = (customPrompt || inputText).trim();
    if (!promptToSend || loading) return;

    setInputText('');

    const userMsg: AICaptionMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: promptToSend,
      timestamp: 'Just now',
    };

    const updatedWithUser = [...messages, userMsg];
    setMessages(updatedWithUser);
    await saveChatHistory(updatedWithUser);

    setLoading(true);

    // Scroll to bottom
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      // Pass the previous chat history so Gemini remembers context & follow-ups
      const response = await generateAICaptions(promptToSend, villageName, messages);

      const aiMsg: AICaptionMessage = {
        id: `ai_${Date.now()}`,
        sender: 'ai',
        text: response.text,
        captions: response.captions,
        timestamp: 'Just now',
      };

      const finalMessages = [...updatedWithUser, aiMsg];
      setMessages(finalMessages);
      await saveChatHistory(finalMessages);
    } catch {
      const errorMsg: AICaptionMessage = {
        id: `ai_err_${Date.now()}`,
        sender: 'ai',
        text: 'Sorry, I could not generate captions right now. Please try again!',
        timestamp: 'Just now',
      };
      const finalMessages = [...updatedWithUser, errorMsg];
      setMessages(finalMessages);
      await saveChatHistory(finalMessages);
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  };

  const handleCopyCaption = async (captionText: string, captionKey: string) => {
    try {
      await Clipboard.setStringAsync(captionText);
      setCopiedId(captionKey);
      setTimeout(() => setCopiedId(null), 2500);
    } catch (err) {
      console.warn('Copy failed:', err);
    }
  };

  const handleClearHistory = () => {
    if (Platform.OS === 'web') {
      if (confirm('Are you sure you want to clear your local AI caption chat history?')) {
        clearChatHistory();
        loadInitialHistory();
      }
    } else {
      Alert.alert(
        'Clear Chat History',
        'Are you sure you want to clear your local AI caption chat history?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Clear',
            style: 'destructive',
            onPress: () => {
              clearChatHistory();
              loadInitialHistory();
            },
          },
        ]
      );
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.botAvatar}>
                <Ionicons name="sparkles" size={18} color="#FFFFFF" />
              </View>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.headerTitle}>AI Caption Assistant</Text>

                </View>
                <Text style={styles.headerSubtitle}>Instant post captions for {villageName}</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={handleClearHistory}
                style={styles.headerActionBtn}
                accessibilityLabel="Clear History"
              >
                <Ionicons name="trash-outline" size={18} color={VillageTheme.colors.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.headerActionBtn}>
                <Ionicons name="close" size={22} color={VillageTheme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick suggestions header bar */}
          <View style={styles.suggestionsBar}>
            <Text style={styles.suggestionsLabel}>💡 Quick Ideas:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
              {QUICK_PROMPT_SUGGESTIONS.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.suggestionChip}
                  onPress={() => handleSend(item)}
                  activeOpacity={0.7}
                  disabled={loading}
                >
                  <Text style={styles.suggestionChipText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Messages List */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesContainer}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.messageRow,
                    isUser ? styles.messageRowUser : styles.messageRowAI,
                  ]}
                >
                  {!isUser && (
                    <View style={styles.aiBubbleAvatar}>
                      <Ionicons name="sparkles" size={12} color="#1E6F3D" />
                    </View>
                  )}

                  <View style={{ maxWidth: '85%' }}>
                    <View
                      style={[
                        styles.messageBubble,
                        isUser ? styles.messageBubbleUser : styles.messageBubbleAI,
                      ]}
                    >
                      <Text
                        style={[
                          styles.messageText,
                          isUser ? styles.messageTextUser : styles.messageTextAI,
                        ]}
                      >
                        {msg.text}
                      </Text>
                    </View>

                    {/* Display Extracted Individual Captions with Copy Button */}
                    {!isUser && msg.captions && msg.captions.length > 0 && (
                      <View style={styles.captionsList}>
                        {msg.captions.map((cap, idx) => {
                          const capKey = `${msg.id}_${idx}`;
                          const isCopied = copiedId === capKey;
                          return (
                            <View key={capKey} style={styles.captionCard}>
                              <View style={styles.captionHeader}>
                                <Text style={styles.captionOptionBadge}>Option {idx + 1}</Text>
                                <TouchableOpacity
                                  style={[
                                    styles.copyButton,
                                    isCopied && styles.copyButtonSuccess,
                                  ]}
                                  onPress={() => handleCopyCaption(cap, capKey)}
                                  activeOpacity={0.7}
                                >
                                  <Ionicons
                                    name={isCopied ? 'checkmark-circle' : 'copy-outline'}
                                    size={14}
                                    color={isCopied ? '#FFFFFF' : '#1E6F3D'}
                                  />
                                  <Text
                                    style={[
                                      styles.copyButtonText,
                                      isCopied && styles.copyButtonTextSuccess,
                                    ]}
                                  >
                                    {isCopied ? 'Copied!' : 'Copy'}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                              <Text style={styles.captionBodyText} selectable>
                                {cap}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}

            {loading && (
              <View style={[styles.messageRow, styles.messageRowAI]}>
                <View style={styles.aiBubbleAvatar}>
                  <Ionicons name="sparkles" size={12} color="#1E6F3D" />
                </View>
                <View style={[styles.messageBubble, styles.messageBubbleAI, styles.loadingBubble]}>
                  <ActivityIndicator size="small" color="#1E6F3D" />
                  <Text style={styles.loadingText}>Crafting best captions for your post...</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Input Bar */}
          <View style={styles.inputBar}>
            <TextInput
              style={styles.textInput}
              placeholder="What is your post about? (e.g. Village temple festival)"
              placeholderTextColor="#9CA3AF"
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={200}
              editable={!loading}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!inputText.trim() || loading) && styles.sendBtnDisabled,
              ]}
              onPress={() => handleSend()}
              disabled={!inputText.trim() || loading}
              activeOpacity={0.8}
            >
              <Ionicons
                name="send"
                size={16}
                color={!inputText.trim() || loading ? '#9CA3AF' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '85%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  botAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E6F3D',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1E6F3D',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  localBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  localBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#166534',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  suggestionsBar: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  suggestionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 6,
    marginLeft: 4,
  },
  suggestionsScroll: {
    gap: 8,
    paddingRight: 12,
  },
  suggestionChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  suggestionChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  messagesContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  messagesContent: {
    padding: 16,
    gap: 14,
  },
  messageRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  messageRowAI: {
    justifyContent: 'flex-start',
  },
  aiBubbleAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  messageBubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  messageBubbleUser: {
    backgroundColor: '#1E6F3D',
    borderBottomRightRadius: 4,
  },
  messageBubbleAI: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12,
    color: '#4B5563',
    fontStyle: 'italic',
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
  },
  messageTextUser: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  messageTextAI: {
    color: '#1F2937',
  },
  captionsList: {
    marginTop: 10,
    gap: 8,
  },
  captionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
    padding: 10,
    shadowColor: '#1E6F3D',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  captionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  captionOptionBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    textTransform: 'uppercase',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  copyButtonSuccess: {
    backgroundColor: '#1E6F3D',
    borderColor: '#1E6F3D',
  },
  copyButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E6F3D',
  },
  copyButtonTextSuccess: {
    color: '#FFFFFF',
  },
  captionBodyText: {
    fontSize: 12,
    color: '#1F2937',
    lineHeight: 18,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  textInput: {
    flex: 1,
    maxHeight: 90,
    minHeight: 40,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 13,
    color: '#1F2937',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E6F3D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#E5E7EB',
  },
});
