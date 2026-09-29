import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { CircleAlert, RefreshCw } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/lib/i18n';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          title={this.props.fallbackTitle}
          message={this.props.fallbackMessage}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}

function ErrorFallback({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
}) {
  const background = useColor('background');
  const text = useColor('text');
  const textMuted = useColor('textMuted');
  const primary = useColor('primary');
  const primaryForeground = useColor('primaryForeground');
  const destructive = useColor('destructive');
  const { t } = useTranslation();

  return (
    <View style={[styles.container, { backgroundColor: background }]}>
      <View style={styles.iconWrap}>
        <CircleAlert size={64} color={destructive} />
      </View>
      <Text variant="subtitle" style={[styles.title, { color: text }]}>
        {title || t('common.error')}
      </Text>
      <Text variant="caption" style={[styles.message, { color: textMuted }]}>
        {message || t('errorBoundary.message')}
      </Text>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: primary }]}
        onPress={onRetry}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
      >
        <RefreshCw size={20} color={primaryForeground} />
        <Text style={[styles.retryText, { color: primaryForeground }]}>
          {t('common.retry')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 12,
  },
  iconWrap: {
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 8,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
