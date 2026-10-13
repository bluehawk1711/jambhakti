import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { CORNERS, FONT_SIZE } from '@/theme/globals';
import { LucideProps } from 'lucide-react-native';
import React, { forwardRef, memo, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Floating-label input — the label rests in the placeholder spot and glides
 * up (and down) with a spring-ish timing whenever the field is focused or
 * already has a value. Positions/sizes are the only animated parts; colors
 * stay plain React state so error/focus reads stay instant.
 *
 * Drop-in replacement for Input on single-line fields (auth + profile edit):
 * same icon / rightComponent / error / sublabel surface.
 *
 * Render-churn note: every keystroke re-renders the parent screen, and this
 * component used to rebuild every inline style object + the right component
 * for each character. Handing a secure Android TextInput fresh props on every
 * keystroke can re-apply its input type and momentarily drop the password
 * transformation (plaintext flash). Static styles now live at module scope
 * and the dynamic ones are memoized on *primitive* deps (colors, booleans),
 * so typing alone never changes the identity of anything the native input
 * receives except the text itself.
 */
export interface FloatingInputProps extends Omit<TextInputProps, 'style'> {
  /** Field name — doubles as the floating label + accessibilityLabel. */
  label?: string;
  /** Helper line shown under the field (hide when an error takes its place). */
  sublabel?: string;
  error?: string;
  icon?: React.ComponentType<LucideProps>;
  rightComponent?: React.ReactNode | (() => React.ReactNode);
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  labelStyle?: TextStyle;
  errorStyle?: TextStyle;
  disabled?: boolean;
}

/** Container grows from 48 → 56 so the floated label has a real home. */
const FIELD_HEIGHT = 56;
const REST_TOP = 18; // vertically centers a 16px label in FIELD_HEIGHT
const FLOAT_SHIFT = 13; // rides up to ~top 5 + smaller font

/** Static layout styles — module scope so re-renders reuse the same objects. */
const base = StyleSheet.create({
  pressable: {
    minHeight: FIELD_HEIGHT,
    borderRadius: CORNERS,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  iconWrap: {
    position: 'absolute',
    left: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    top: REST_TOP,
    fontWeight: '600',
  },
  input: {
    fontSize: FONT_SIZE,
    paddingVertical: 0,
  },
  rightWrap: {
    position: 'absolute',
    right: 8,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  sublabel: {
    marginLeft: 16,
    marginTop: 4,
    fontSize: 12,
  },
  errorText: {
    marginLeft: 16,
    marginTop: 4,
    fontSize: 13,
  },
});

const FloatingInputInner = forwardRef<TextInput, FloatingInputProps>(
  (
    {
      label,
      sublabel,
      error,
      icon,
      rightComponent,
      containerStyle,
      inputStyle,
      labelStyle,
      errorStyle,
      disabled = false,
      onFocus,
      onBlur,
      placeholder,
      value,
      ...props
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = useState(false);

    const cardColor = useColor('card');
    const textColor = useColor('text');
    const muted = useColor('textMuted');
    const borderColor = useColor('border');
    const primary = useColor('primary');
    const danger = useColor('red');

    // Floated whenever the user is typing OR the field already holds a value.
    const shouldFloat = isFocused || (value ?? '').length > 0;

    const float = useSharedValue(0);
    useEffect(() => {
      float.value = withTiming(shouldFloat ? 1 : 0, { duration: 180 });
    }, [shouldFloat, float]);

    const labelAnim = useAnimatedStyle(() => ({
      transform: [
        { translateY: interpolate(float.value, [0, 1], [0, -FLOAT_SHIFT]) },
      ],
      fontSize: interpolate(float.value, [0, 1], [FONT_SIZE, 11]),
      letterSpacing: interpolate(float.value, [0, 1], [0, 0.4]),
    }));

    const inputAnim = useAnimatedStyle(() => ({
      paddingTop: interpolate(float.value, [0, 1], [0, 10]),
    }));

    const labelColor = error
      ? danger
      : isFocused
        ? primary
        : muted;

    // Primitive flags: the deps of every memo below stay stable while typing
    // (the rightComponent *element* may be rebuilt by the parent each
    // keystroke — only its presence matters here).
    const hasIcon = icon != null;
    const hasRight = rightComponent != null;

    const pressableStyle = useMemo(
      () => [
        base.pressable,
        {
          borderColor: error ? danger : isFocused ? primary : borderColor,
          backgroundColor: disabled ? muted + '20' : cardColor,
          opacity: disabled ? 0.6 : 1,
        },
      ],
      [error, isFocused, disabled, danger, primary, borderColor, muted, cardColor]
    );

    const labelBaseStyle = useMemo(
      () => [base.label, { left: hasIcon ? 44 : 16, color: labelColor }],
      [hasIcon, labelColor]
    );

    const inputBaseStyle = useMemo(
      () => [
        base.input,
        {
          color: disabled ? muted : error ? danger : textColor,
          // Without this the text/placeholder starts at the container's 16px
          // padding and runs under the pinned icon (icon box = 16..32;
          // 16 + 28 = 44 = the label's left).
          paddingLeft: hasIcon ? 28 : 0,
          paddingRight: hasRight ? 40 : 0,
        },
      ],
      [disabled, muted, error, danger, textColor, hasIcon, hasRight]
    );

    const sublabelStyle = useMemo(
      () => [base.sublabel, { color: muted }],
      [muted]
    );

    const errorTextStyle = useMemo(
      () => [base.errorText, { color: danger }],
      [danger]
    );

    const handleFocus = (e: any) => {
      setIsFocused(true);
      onFocus?.(e);
    };
    const handleBlur = (e: any) => {
      setIsFocused(false);
      onBlur?.(e);
    };

    const renderRightComponent = () => {
      if (!rightComponent) return null;
      return typeof rightComponent === 'function'
        ? rightComponent()
        : rightComponent;
    };

    return (
      <View style={containerStyle}>
        <Pressable
          style={pressableStyle}
          onPress={() => {
            if (!disabled && ref && 'current' in ref && ref.current) {
              ref.current.focus();
            }
          }}
          disabled={disabled}
        >
          {/* Icon — pinned left, label + typed text start after it. */}
          {icon && (
            <View style={base.iconWrap} pointerEvents="none">
              <Icon
                name={icon}
                size={16}
                color={error ? danger : isFocused ? primary : muted}
              />
            </View>
          )}

          {/* Floating label — rides up on focus/value. */}
          {label && (
            <Animated.Text
              numberOfLines={1}
              pointerEvents="none"
              style={[labelBaseStyle, labelAnim, labelStyle]}
            >
              {label}
            </Animated.Text>
          )}

          <Animated.View style={inputAnim}>
            <TextInput
              ref={ref}
              style={[inputBaseStyle, inputStyle]}
              // Resting state shows the label as the placeholder; only hint
              // while the label is floated (focused) to avoid double text.
              placeholder={isFocused ? placeholder : undefined}
              placeholderTextColor={error ? danger + '99' : muted}
              onFocus={handleFocus}
              onBlur={handleBlur}
              editable={!disabled}
              selectionColor={primary}
              value={value}
              accessibilityLabel={label ?? placeholder}
              {...props}
            />
          </Animated.View>

          {/* Password eye etc. — pinned right, vertically centered. */}
          {rightComponent && (
            <View style={base.rightWrap}>{renderRightComponent()}</View>
          )}
        </Pressable>

        {!error && sublabel && (
          <Text style={[sublabelStyle, labelStyle]}>{sublabel}</Text>
        )}

        {error && <Text style={[errorTextStyle, errorStyle]}>{error}</Text>}
      </View>
    );
  }
);
FloatingInputInner.displayName = 'FloatingInput';

/**
 * Memoized: screens that pass a memoized rightComponent (the password eye)
 * and stable handlers skip re-rendering the input entirely for unrelated
 * parent state changes (loading, toast, …).
 */
export const FloatingInput = memo(FloatingInputInner);
