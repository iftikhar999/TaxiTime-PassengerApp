/**
 * i18next bootstrap. Initialised once at app start (App.tsx) and the
 * active language is driven by the user's Settings → Language toggle
 * (settingsStore.language). New screens should:
 *
 *     import {useTranslation} from 'react-i18next';
 *     const {t} = useTranslation();
 *     <Text>{t('settings.title')}</Text>
 *
 * Add translations under src/i18n/locales/<lang>.json.
 */
import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';

import en from './locales/en.json';
import ar from './locales/ar.json';

const resources = {
    en: {translation: en},
    ar: {translation: ar},
};

if (!i18n.isInitialized) {
    i18n
        .use(initReactI18next)
        .init({
            resources,
            lng: 'en',
            fallbackLng: 'en',
            interpolation: {escapeValue: false},
            // RN doesn't have window-level locale detection; the
            // settings store's `language` field drives this via
            // i18n.changeLanguage() in App.tsx's subscribe block.
            compatibilityJSON: 'v3',
        });
}

export default i18n;
export const supportedLanguages = ['en', 'ar'] as const;
export type SupportedLanguage = typeof supportedLanguages[number];
