import React, {useEffect, useState} from 'react';
import {
  View, Text, StyleSheet, Modal, Pressable, TouchableOpacity,
  Alert as RNAlert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {Colors, Typography, Spacing, BorderRadius} from '../theme';

/**
 * App-wide replacement for React Native's Alert.alert — themed dark
 * modal that matches the booking flow look. Drop-in compatible with
 * `Alert.alert(title, message?, buttons?, options?)` so we can override
 * the global `Alert.alert` reference at app boot and every existing
 * caller automatically routes through here.
 *
 * Usage:
 *   1. Mount <AppAlertHost /> once near the App root.
 *   2. Call patchGlobalAlert() at app start so `Alert.alert(...)` from
 *      react-native gets rerouted into showAlert().
 *   3. Or call showAlert(...) directly from your own code.
 *
 * Design notes:
 *   - Buttons follow RN's contract: array of {text, onPress, style?}
 *     where style ∈ 'default' | 'cancel' | 'destructive'. We map the
 *     style to a colour scheme (primary green, neutral grey, red).
 *   - When `buttons` is omitted we render a single "OK" button so the
 *     simplest `Alert.alert('Hi')` call works.
 *   - `cancelable` from the options arg is honoured — when true, taps
 *     on the backdrop close the dialog (and fire the cancel button's
 *     onPress, RN-style).
 *   - Subtle pulse on the icon to draw the eye without being noisy.
 */

type AlertButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

type AlertOptions = {
  cancelable?: boolean;
  onDismiss?: () => void;
};

type AlertPayload = {
  id: number;
  title?: string;
  message?: string;
  buttons: AlertButton[];
  options: AlertOptions;
};

type Listener = (p: AlertPayload | null) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export function showAlert(
  title?: string,
  message?: string,
  buttons?: AlertButton[],
  options?: AlertOptions,
) {
  const payload: AlertPayload = {
    id: nextId++,
    title: title || undefined,
    message: message || undefined,
    buttons: (Array.isArray(buttons) && buttons.length > 0)
      ? buttons
      : [{text: 'OK'}],
    options: options || {},
  };
  listeners.forEach(l => l(payload));
}

/** Override react-native's Alert.alert to use this themed dialog. */
export function patchGlobalAlert() {
  try {
    (RNAlert as any).alert = showAlert;
    // The promise variant some libs reach for — best-effort stub.
    (RNAlert as any).prompt = (title: string, message?: string, callbacks?: any) => {
      // We don't have a prompt UI yet; preserve existing default-OK behaviour.
      const cb = Array.isArray(callbacks) ? callbacks[callbacks.length - 1]?.onPress : callbacks;
      showAlert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'OK', onPress: () => typeof cb === 'function' && cb('') },
      ]);
    };
  } catch (_e) { /* no-op */ }
}

/** Mounted once at the app root — listens for showAlert() calls. */
export const AppAlertHost: React.FC = () => {
  const [current, setCurrent] = useState<AlertPayload | null>(null);

  useEffect(() => {
    const sub: Listener = (p) => setCurrent(p);
    listeners.add(sub);
    return () => { listeners.delete(sub); };
  }, []);

  if (!current) return null;
  return <AppAlertModal payload={current} onDismiss={() => setCurrent(null)} />;
};

const AppAlertModal: React.FC<{payload: AlertPayload; onDismiss: () => void}> = ({payload, onDismiss}) => {
  const {title, message, buttons, options} = payload;
  const close = (btn?: AlertButton) => {
    onDismiss();
    // Fire the button's callback in a microtask so the close animation
    // starts immediately and downstream navigation happens after.
    setTimeout(() => { try { btn?.onPress?.(); } catch (_) {} }, 0);
  };

  const onBackdrop = () => {
    if (options.cancelable === false) return;
    const cancel = buttons.find(b => b.style === 'cancel') || null;
    onDismiss();
    setTimeout(() => {
      try { cancel?.onPress?.(); options.onDismiss?.(); } catch (_) {}
    }, 0);
  };

  // Pick an icon + tone from the buttons present (destructive → red,
  // cancel-only → neutral, otherwise green check). Falls back to info.
  const tone =
    buttons.some(b => b.style === 'destructive') ? 'danger'
    : buttons.length > 1 ? 'question'
    : 'info';
  const iconName  = tone === 'danger' ? 'error-outline' : tone === 'question' ? 'help-outline' : 'info-outline';
  const iconColor = tone === 'danger' ? '#EF4444'        : tone === 'question' ? '#3B82F6'      : '#10B981';
  const iconBg    = tone === 'danger' ? 'rgba(239,68,68,0.15)' : tone === 'question' ? 'rgba(59,130,246,0.15)' : 'rgba(16,185,129,0.15)';

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onBackdrop}>
      <Pressable style={styles.backdrop} onPress={onBackdrop}>
        <Pressable style={styles.card} onPress={(e: any) => e.stopPropagation()}>
          <View style={[styles.iconWrap, {backgroundColor: iconBg}]}>
            <Icon name={iconName} size={28} color={iconColor} />
          </View>

          {title ? <Text style={styles.title}>{title}</Text> : null}
          {message ? <Text style={styles.message}>{message}</Text> : null}

          <View style={[
            styles.actions,
            buttons.length > 2 && styles.actionsStack,
          ]}>
            {buttons.map((b, i) => {
              const last  = i === buttons.length - 1;
              const isCancel      = b.style === 'cancel';
              const isDestructive = b.style === 'destructive';
              // Destructive button always gets the red treatment, even
              // mid-row. Cancel is a soft neutral. The rest are primary.
              const variant =
                isDestructive ? 'danger'
                : isCancel   ? 'neutral'
                : (last      ? 'primary' : 'neutral');
              return (
                <TouchableOpacity
                  key={`${b.text}-${i}`}
                  activeOpacity={0.85}
                  onPress={() => close(b)}
                  style={[
                    styles.btn,
                    variant === 'primary' && styles.btnPrimary,
                    variant === 'danger'  && styles.btnDanger,
                    variant === 'neutral' && styles.btnNeutral,
                    buttons.length > 2 && styles.btnStacked,
                  ]}>
                  <Text style={[
                    styles.btnText,
                    variant === 'primary' && {color: '#FFFFFF'},
                    variant === 'danger'  && {color: '#FFFFFF'},
                    variant === 'neutral' && {color: Colors.dark.text},
                  ]}>
                    {b.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    // Soft shadow on iOS, elevation lifts on Android
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 12},
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.titleLarge,
    color: Colors.dark.text,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  message: {
    ...Typography.bodyMedium,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Spacing.sm,
  },
  actionsStack: {
    flexDirection: 'column',
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnStacked: {flex: 0, width: '100%'},
  btnPrimary: {backgroundColor: '#10B981'},
  btnDanger:  {backgroundColor: '#EF4444'},
  btnNeutral: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  btnText: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
});

export default AppAlertHost;
