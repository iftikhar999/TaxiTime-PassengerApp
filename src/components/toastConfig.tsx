import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, BorderRadius, Shadows} from '../theme';

/**
 * Custom react-native-toast-message presets that match the dark passenger
 * app theme. Used instead of the library defaults (which are light + not
 * contrasty enough on our dark UI). Three presets: success / error / info.
 *
 * Wire up in App.tsx:
 *   <Toast config={toastConfig} />
 */

type ToastRenderProps = {text1?: string; text2?: string};

const ToastCard = ({
  iconName,
  iconColor,
  accent,
  text1,
  text2,
}: {
  iconName: string;
  iconColor: string;
  accent: string;
  text1?: string;
  text2?: string;
}) => (
  <View style={[styles.card, {borderLeftColor: accent}]}>
    <View style={[styles.iconCircle, {backgroundColor: accent + '22'}]}>
      <Icon name={iconName} size={20} color={iconColor} />
    </View>
    <View style={styles.copy}>
      {text1 ? (
        <Text style={styles.title} numberOfLines={1}>
          {text1}
        </Text>
      ) : null}
      {text2 ? (
        <Text style={styles.body} numberOfLines={2}>
          {text2}
        </Text>
      ) : null}
    </View>
  </View>
);

export const toastConfig = {
  success: (props: ToastRenderProps) => (
    <ToastCard
      iconName="check-circle"
      iconColor={Colors.dark.success}
      accent={Colors.dark.success}
      text1={props.text1}
      text2={props.text2}
    />
  ),
  error: (props: ToastRenderProps) => (
    <ToastCard
      iconName="error-outline"
      iconColor={Colors.dark.error}
      accent={Colors.dark.error}
      text1={props.text1}
      text2={props.text2}
    />
  ),
  info: (props: ToastRenderProps) => (
    <ToastCard
      iconName="info-outline"
      iconColor={Colors.dark.primary}
      accent={Colors.dark.primary}
      text1={props.text1}
      text2={props.text2}
    />
  ),
};

const styles = StyleSheet.create({
  card: {
    width: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderLeftWidth: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 12,
    ...Shadows.lg,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  copy: {flex: 1},
  title: {
    ...Typography.labelLarge,
    color: Colors.dark.text,
    marginBottom: 2,
  },
  body: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    lineHeight: 18,
  },
});
