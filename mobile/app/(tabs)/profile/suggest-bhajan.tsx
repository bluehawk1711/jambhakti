import React, { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type TextInput,
  View,
} from 'react-native';
import { MessageSquarePlus, Music2 } from 'lucide-react-native';

import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/ui/toast';
import { useColor } from '@/hooks/useColor';
import { useTranslation } from '@/lib/i18n';
import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { SPACING } from '@/theme/globals';

const TITLE_LIMIT = 200;
const MESSAGE_LIMIT = 2000;

export default function SuggestBhajanScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const { t } = useTranslation();
  const toast = useToast();
  const titleInput = useRef<TextInput>(null);
  const messageInput = useRef<TextInput>(null);
  const submittingRef = useRef(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [titleError, setTitleError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const background = useColor('background');
  const card = useColor('card');
  const border = useColor('border');
  const foreground = useColor('foreground');
  const muted = useColor('mutedForeground');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();

    if (!cleanTitle) {
      setTitleError(t('suggest.songTitleRequired'));
      titleInput.current?.focus();
      return;
    }
    if (!userId) {
      toast.error(t('suggest.failed'), t('suggest.signInRequired'));
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await api.suggestSong(userId, cleanTitle, cleanMessage);
      setTitle('');
      setMessage('');
      setTitleError('');
      Keyboard.dismiss();
      toast.success(t('suggest.submitted'), t('suggest.submittedBody'));
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : t('common.error');
      toast.error(t('suggest.failed'), detail);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: background }]}>
      <ScreenHeader
        title={t('suggest.title')}
        subtitle={t('suggest.eyebrow')}
        showBack
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.introCard, { backgroundColor: card, borderColor: border }]}>
            <View style={[styles.introIcon, { backgroundColor: `${primary}18` }]}>
              <Music2 size={24} color={primary} />
            </View>
            <View style={styles.introCopy}>
              <Text variant="subtitle" style={[styles.introTitle, { color: foreground }]}>
                {t('suggest.introTitle')}
              </Text>
              <Text variant="caption" style={[styles.introBody, { color: muted }]}>
                {t('suggest.introBody')}
              </Text>
            </View>
          </View>

          <View style={styles.form}>
            <Input
              ref={titleInput}
              label={t('suggest.songTitle')}
              placeholder={t('suggest.songTitlePlaceholder')}
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                if (value.trim()) setTitleError('');
              }}
              error={titleError}
              maxLength={TITLE_LIMIT}
              autoCapitalize="sentences"
              autoCorrect
              returnKeyType="next"
              onSubmitEditing={() => messageInput.current?.focus()}
            />

            <Input
              ref={messageInput}
              type="textarea"
              rows={5}
              label={t('suggest.message')}
              placeholder={t('suggest.messagePlaceholder')}
              value={message}
              onChangeText={setMessage}
              maxLength={MESSAGE_LIMIT}
              autoCapitalize="sentences"
              autoCorrect
              inputStyle={styles.messageInput}
              sublabel={t('suggest.messageHint')}
            />

            <View style={styles.counterRow}>
              <Text variant="caption" style={{ color: muted }}>
                {message.length}/{MESSAGE_LIMIT}
              </Text>
            </View>

            <Button
              label={t('suggest.submit')}
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={() => void handleSubmit()}
              style={styles.submitButton}
            >
              <MessageSquarePlus size={19} color={primaryForeground} />
              <Text style={[styles.submitText, { color: primaryForeground }]}>
                {t('suggest.submit')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
    gap: SPACING.lg,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderWidth: 1,
    borderRadius: 20,
    padding: SPACING.md,
  },
  introIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introCopy: { flex: 1, gap: SPACING.xs },
  introTitle: { fontWeight: '700' },
  introBody: { lineHeight: 19 },
  form: { gap: SPACING.md },
  messageInput: { minHeight: 104 },
  counterRow: { alignItems: 'flex-end', marginTop: -SPACING.sm },
  submitButton: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  submitText: { fontWeight: '700' },
});
