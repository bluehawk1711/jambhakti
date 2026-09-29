import { Text } from '@/components/ui/text';
import { AlertCircle, Check, Info, X } from 'lucide-react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Dimensions,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type ToastVariant = 'default' | 'success' | 'error' | 'warning' | 'info';

/**
 * `position`: 'top' (default — stacked under the status bar) or 'bottom'
 * (pinned at 80% of screen height — for lightweight mode/confirmation
 * feedback where a top toast competes with the header).
 */
export interface ToastData {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  position?: ToastPosition;
}

export type ToastPosition = 'top' | 'bottom';

interface ToastProps extends ToastData {
  onDismiss: (id: string) => void;
  /** Index within this toast's position group (drives stack offset). */
  index: number;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/** Vertical slot occupied by one toast, including the gap below it. */
const TOAST_SLOT = 46;

// Enter: quick ease-out settle. Exit (swipe): fast fade. Deliberately NO
// bouncy spring — springs on toasts read as broken.
const ENTER_CONFIG = { duration: 180, easing: Easing.out(Easing.quad) };

export function Toast({
  id,
  title,
  description,
  variant = 'default',
  position = 'top',
  onDismiss,
  index,
}: ToastProps) {
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  const isBottom = position === 'bottom';

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => subscription.remove();
  }, []);

  // Bottom toasts slide up into place; top toasts slide down.
  const translateY = useSharedValue(isBottom ? 60 : -60);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(0);

  const getVariantColor = () => {
    switch (variant) {
      case 'success':
        return '#30D158';
      case 'error':
        return '#FF453A';
      case 'warning':
        return '#FF9F0A';
      case 'info':
        return '#007AFF';
      default:
        return '#8E8E93';
    }
  };

  const getIcon = () => {
    const iconProps = { size: 14, color: getVariantColor() };
    switch (variant) {
      case 'success':
        return <Check {...iconProps} />;
      case 'error':
        return <X {...iconProps} />;
      case 'warning':
        return <AlertCircle {...iconProps} />;
      case 'info':
        return <Info {...iconProps} />;
      default:
        return null;
    }
  };

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      if (reduceMotion) return;
      translateX.value = event.translationX;
    })
    .onEnd((event) => {
      const { translationX, velocityX } = event;

      if (
        Math.abs(translationX) > screenWidth * 0.25 ||
        Math.abs(velocityX) > 800
      ) {
        if (reduceMotion) {
          runOnJS(onDismiss)(id);
          return;
        }
        const onDismissAction = () => {
          'worklet';
          runOnJS(onDismiss)(id);
        };
        translateX.value = withTiming(
          translationX > 0 ? screenWidth : -screenWidth,
          { duration: 220 }
        );
        opacity.value = withTiming(0, { duration: 220 }, (finished) => {
          if (finished) {
            onDismissAction();
          }
        });
      } else if (!reduceMotion) {
        translateX.value = withTiming(0, ENTER_CONFIG);
      }
    });

  // Entrance. Declared after every writer of these shared values and before
  // the useAnimatedStyle readers (react-hooks/immutability ordering).
  useEffect(() => {
    if (reduceMotion) {
      translateY.value = 0;
      opacity.value = 1;
      return;
    }
    translateY.value = withTiming(0, ENTER_CONFIG);
    opacity.value = withTiming(1, ENTER_CONFIG);
  }, [reduceMotion, translateY, opacity]);

  const icon = getIcon();

  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
    ],
  }));

  const toastStyle: ViewStyle = {
    position: 'absolute',
    // 'bottom' pins the pill at 80% of screen height (well above the tab bar
    // and PlayerBar); 'top' keeps the classic under-the-status-bar stack.
    top: isBottom
      ? screenHeight * 0.8 + index * TOAST_SLOT
      : insets.top + 8 + index * TOAST_SLOT,
    alignSelf: 'center',
    maxWidth: screenWidth - 48,
    zIndex: 1000 + index,
  };

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[styles.pill, toastStyle, animatedContainerStyle]}
        accessible
        accessibilityRole='alert'
        accessibilityLiveRegion='polite'
        accessibilityLabel={[title, description].filter(Boolean).join('. ')}
      >
        {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
        <View style={styles.textWrap}>
          {title ? (
            <Text
              variant='caption'
              style={styles.title}
              numberOfLines={1}
              ellipsizeMode='tail'
            >
              {title}
            </Text>
          ) : null}
          {description ? (
            <Text
              variant='caption'
              style={styles.description}
              numberOfLines={1}
              ellipsizeMode='tail'
            >
              {description}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

interface ToastContextType {
  toast: (toast: Omit<ToastData, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

interface ToastProviderProps {
  children: React.ReactNode;
  maxToasts?: number;
}

export function ToastProvider({ children, maxToasts = 2 }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const generateId = () => Math.random().toString(36).substr(2, 9);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  const addToast = useCallback(
    (toastData: Omit<ToastData, 'id'>) => {
      const id = generateId();
      const newToast: ToastData = {
        ...toastData,
        id,
        duration: toastData.duration ?? 2200,
      };

      setToasts((prev) => {
        const updated = [newToast, ...prev];
        return updated.slice(0, maxToasts);
      });

      if (newToast.duration && newToast.duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, newToast.duration);
      }
    },
    [maxToasts, dismissToast]
  );

  const createVariantToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      addToast({
        title,
        description,
        variant,
      });
    },
    [addToast]
  );

  const contextValue: ToastContextType = {
    toast: addToast,
    success: (title, description) =>
      createVariantToast('success', title, description),
    error: (title, description) =>
      createVariantToast('error', title, description),
    warning: (title, description) =>
      createVariantToast('warning', title, description),
    info: (title, description) =>
      createVariantToast('info', title, description),
    dismiss: dismissToast,
    dismissAll,
  };

  const containerStyle: ViewStyle = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    pointerEvents: 'box-none',
  };

  // Stack index within each position group so a top toast and a bottom
  // toast never offset each other.
  const groupedToasts = (() => {
    const counts = new Map<ToastPosition, number>();
    return toasts.map((toast) => {
      const pos: ToastPosition = toast.position ?? 'top';
      const index = counts.get(pos) ?? 0;
      counts.set(pos, index + 1);
      return { toast, index };
    });
  })();

  return (
    <ToastContext.Provider value={contextValue}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {children}
        <View style={containerStyle} pointerEvents='box-none'>
          {groupedToasts.map(({ toast, index }) => (
            <Toast
              key={toast.id}
              {...toast}
              index={index}
              onDismiss={dismissToast}
            />
          ))}
        </View>
      </GestureHandlerRootView>
    </ToastContext.Provider>
  );
}

// Hook to use toast
export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }

  return context;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#1C1C1E',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flexShrink: 1,
    gap: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  description: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '400',
  },
});
