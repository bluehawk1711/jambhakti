import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useColor } from '@/hooks/useColor';
import React, { useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type PromptDialogProps = {
  isVisible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  placeholder?: string;
  /** Pre-filled value when the dialog opens (e.g. current playlist name). */
  initialValue?: string;
  confirmText?: string;
  cancelText?: string;
  /** Error shown when the user confirms an empty value (i18n'd by the caller). */
  requiredError?: string;
  /** Called with the trimmed value. Return an error message to keep the
      dialog open; return undefined/void on success (dialog closes itself). */
  onSubmit: (value: string) => string | undefined | void;
  style?: ViewStyle;
};

/**
 * Single-input dialog built from the BNA Card primitives — the standard way
 * to create or rename things (playlists, etc.). Replaces inline
 * save/cancel-in-input forms so all confirmations share one component.
 * Mirrors AlertDialog's open/close animation.
 */
export function PromptDialog({
  isVisible,
  onClose,
  title,
  description,
  placeholder,
  initialValue = '',
  confirmText = 'Save',
  cancelText = 'Cancel',
  requiredError,
  onSubmit,
  style,
}: PromptDialogProps) {
  const cardColor = useColor('card');

  const [modalVisible, setModalVisible] = React.useState(isVisible);
  const [value, setValue] = React.useState(initialValue);
  const [error, setError] = React.useState<string | undefined>();
  const backdropOpacity = useSharedValue(0);
  const cardOpacity = useSharedValue(0);

  // Open during render (React's documented prev-prop adjustment): seed the
  // field and reset any error exactly when the dialog is asked for.
  const [prevIsVisible, setPrevIsVisible] = React.useState(isVisible);
  if (isVisible !== prevIsVisible) {
    setPrevIsVisible(isVisible);
    if (isVisible) {
      setModalVisible(true);
      setValue(initialValue);
      setError(undefined);
    }
  }

  // Declared BEFORE the animation effect that depends on the shared values
  // (react-hooks/immutability ordering, same as AlertDialog).
  const animateClose = () => {
    'worklet';
    backdropOpacity.value = withTiming(0, { duration: 250 }, (finished) => {
      if (finished) {
        runOnJS(onClose)();
      }
    });
    cardOpacity.value = withTiming(0, { duration: 180 });
  };

  useEffect(() => {
    if (isVisible) {
      backdropOpacity.value = withTiming(1, { duration: 250 });
      cardOpacity.value = withTiming(1, { duration: 200 });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 250 }, (finished) => {
        if (finished) {
          runOnJS(setModalVisible)(false);
        }
      });
      cardOpacity.value = withTiming(0, { duration: 200 });
    }
  }, [isVisible, backdropOpacity, cardOpacity]);

  const handleConfirm = () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setError(requiredError ?? placeholder ?? 'Required');
      return;
    }
    const result = onSubmit(trimmed);
    if (typeof result === 'string' && result.length > 0) {
      setError(result);
      return;
    }
    animateClose();
  };

  const rBackdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const rCardFadeStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
  }));

  return (
    <Modal
      visible={modalVisible}
      transparent
      statusBarTranslucent
      animationType='none'
      onRequestClose={onClose}
    >
      <Animated.View
        style={[styles.backdrop, rBackdropStyle]}
        accessibilityViewIsModal
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={styles.backdropTouchableArea} />
        </TouchableWithoutFeedback>

        <View style={[styles.roundedWrapper, { backgroundColor: cardColor }, style]}>
          <Animated.View style={[styles.innerContent, rCardFadeStyle]}>
            <Card
              style={{ backgroundColor: 'transparent', elevation: 0 }}
            >
              <CardHeader>
                <CardTitle accessibilityRole='alert'>{title}</CardTitle>
                {description ? (
                  <CardDescription accessibilityRole='alert'>
                    {description}
                  </CardDescription>
                ) : null}
              </CardHeader>
              <CardContent>
                <Input
                  value={value}
                  onChangeText={(v) => {
                    setValue(v);
                    if (error) setError(undefined);
                  }}
                  placeholder={placeholder}
                  error={error}
                  autoFocus
                  selectTextOnFocus
                  returnKeyType='done'
                  onSubmitEditing={handleConfirm}
                />
              </CardContent>
              <CardFooter>
                <Button variant='outline' onPress={onClose}>
                  {cancelText}
                </Button>
                <Button style={{ flex: 1 }} onPress={handleConfirm}>
                  {confirmText}
                </Button>
              </CardFooter>
            </Card>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  backdropTouchableArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  roundedWrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  innerContent: {
    width: '100%',
  },
});
