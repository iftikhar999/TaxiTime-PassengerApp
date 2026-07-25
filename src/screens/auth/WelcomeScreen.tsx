import React, {useRef, useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  ViewToken,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
  interpolate,
  Extrapolation,
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import Svg, {Defs, LinearGradient as SvgGradient, Stop, Path, Circle, Rect} from 'react-native-svg';
import {Typography} from '../../theme';

const {width: SCREEN_W, height: SCREEN_H} = Dimensions.get('window');

// Slide model — illustration is rendered by a per-slide component
type SlideId = 'compare' | 'services' | 'track' | 'schedule';
type Slide = {
  id: SlideId;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;        // primary brand accent for this slide
  accentSoft: string;    // soft tint for orbs / halos
  gradient: string[];    // background gradient (top → bottom)
};

const SLIDES: Slide[] = [
  {
    id: 'compare',
    eyebrow: 'EVERY COMPANY · ONE APP',
    title: 'Compare every taxi\nin one tap.',
    description: 'Side-by-side prices and ETAs from every taxi company in your city. Pick the best fare every ride.',
    accent: '#60A5FA',
    accentSoft: 'rgba(96,165,250,0.18)',
    gradient: ['#0B1226', '#0F1F44', '#0A1530'],
  },
  {
    id: 'services',
    eyebrow: 'TAXI · DELIVERY · COURIER',
    title: 'One app for everything\nyou move.',
    description: 'Book a ride, send a parcel, or run a multi-stop courier route — all from a single home screen.',
    accent: '#34D399',
    accentSoft: 'rgba(52,211,153,0.20)',
    gradient: ['#062018', '#063B2C', '#04241B'],
  },
  {
    id: 'track',
    eyebrow: 'LIVE TRACKING',
    title: 'Watch every move\nin real-time.',
    description: 'Pin-point GPS for rides and parcels. Share live progress with anyone — no guesswork, no calls.',
    accent: '#F472B6',
    accentSoft: 'rgba(244,114,182,0.18)',
    gradient: ['#1A0A20', '#3A1240', '#1F0A28'],
  },
  {
    id: 'schedule',
    eyebrow: 'SCHEDULE AHEAD',
    title: 'Book today.\nRide tomorrow.',
    description: 'Airport at 4 a.m.? Recurring office runs? Lock it in advance and forget about it.',
    accent: '#F59E0B',
    accentSoft: 'rgba(245,158,11,0.18)',
    gradient: ['#1A1304', '#3A2A0A', '#221705'],
  },
];

// ──────────────────────────────────────────────────────────────────────
// Illustrations — layered SVG + animated halos. Kept self-contained so
// the screen has no external image dependencies (no Unsplash, no Lottie).
// ──────────────────────────────────────────────────────────────────────

const HALO_SIZE = Math.min(SCREEN_W * 0.86, 360);

const Halo = ({color}: {color: string}) => {
  const scale = useSharedValue(0.92);
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    scale.value = withTiming(1.06, {duration: 2400, easing: Easing.inOut(Easing.quad)});
    opacity.value = withTiming(0.85, {duration: 2400});
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{scale: scale.value}],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.halo, style]} pointerEvents="none">
      <View style={[styles.haloOrb, {backgroundColor: color, opacity: 0.18}]} />
      <View style={[styles.haloOrb, styles.haloOrbInner, {backgroundColor: color, opacity: 0.28}]} />
    </Animated.View>
  );
};

// Compare illustration — three stacked "company cards" with a central highlight
const CompareIllustration = ({accent}: {accent: string}) => (
  <Svg width={HALO_SIZE} height={HALO_SIZE} viewBox="0 0 360 360">
    <Defs>
      <SvgGradient id="cmpA" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.18" />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.04" />
      </SvgGradient>
      <SvgGradient id="cmpHi" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={accent} stopOpacity="0.95" />
        <Stop offset="1" stopColor={accent} stopOpacity="0.55" />
      </SvgGradient>
    </Defs>
    {/* back card */}
    <Rect x="42" y="92" width="276" height="62" rx="14" fill="url(#cmpA)" stroke="rgba(255,255,255,0.08)" />
    {/* highlighted middle card */}
    <Rect x="34" y="160" width="292" height="68" rx="16" fill="url(#cmpHi)" />
    <Circle cx="62" cy="194" r="14" fill="#FFFFFF" opacity="0.92" />
    <Rect x="86" y="180" width="120" height="10" rx="5" fill="#FFFFFF" opacity="0.9" />
    <Rect x="86" y="198" width="74" height="8" rx="4" fill="#FFFFFF" opacity="0.55" />
    <Rect x="246" y="184" width="60" height="20" rx="10" fill="#FFFFFF" opacity="0.95" />
    {/* front card */}
    <Rect x="42" y="234" width="276" height="62" rx="14" fill="url(#cmpA)" stroke="rgba(255,255,255,0.08)" />
    {/* check tick */}
    <Circle cx="296" cy="194" r="11" fill="#FFFFFF" />
    <Path d="M291 194 l4 4 l8 -8" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

// Multi-service illustration — taxi + parcel + courier route badges
const ServicesIllustration = ({accent}: {accent: string}) => (
  <Svg width={HALO_SIZE} height={HALO_SIZE} viewBox="0 0 360 360">
    <Defs>
      <SvgGradient id="sBg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.04" />
      </SvgGradient>
    </Defs>
    {/* center hub circle */}
    <Circle cx="180" cy="180" r="62" fill={accent} opacity="0.25" />
    <Circle cx="180" cy="180" r="44" fill={accent} />
    <Path d="M165 180 l10 10 l22 -22" stroke="#04241B" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {/* satellite chips */}
    <Rect x="46" y="78" width="120" height="46" rx="14" fill="url(#sBg)" stroke="rgba(255,255,255,0.10)" />
    <Circle cx="68" cy="101" r="11" fill={accent} opacity="0.85" />
    <Rect x="86" y="92" width="64" height="8" rx="4" fill="#FFFFFF" opacity="0.92" />
    <Rect x="86" y="106" width="44" height="6" rx="3" fill="#FFFFFF" opacity="0.55" />

    <Rect x="194" y="56" width="120" height="46" rx="14" fill="url(#sBg)" stroke="rgba(255,255,255,0.10)" />
    <Circle cx="216" cy="79" r="11" fill="#F472B6" opacity="0.9" />
    <Rect x="234" y="70" width="64" height="8" rx="4" fill="#FFFFFF" opacity="0.92" />
    <Rect x="234" y="84" width="44" height="6" rx="3" fill="#FFFFFF" opacity="0.55" />

    <Rect x="56" y="244" width="120" height="46" rx="14" fill="url(#sBg)" stroke="rgba(255,255,255,0.10)" />
    <Circle cx="78" cy="267" r="11" fill="#F59E0B" opacity="0.9" />
    <Rect x="96" y="258" width="64" height="8" rx="4" fill="#FFFFFF" opacity="0.92" />
    <Rect x="96" y="272" width="44" height="6" rx="3" fill="#FFFFFF" opacity="0.55" />

    <Rect x="200" y="262" width="120" height="46" rx="14" fill="url(#sBg)" stroke="rgba(255,255,255,0.10)" />
    <Circle cx="222" cy="285" r="11" fill="#60A5FA" opacity="0.9" />
    <Rect x="240" y="276" width="64" height="8" rx="4" fill="#FFFFFF" opacity="0.92" />
    <Rect x="240" y="290" width="44" height="6" rx="3" fill="#FFFFFF" opacity="0.55" />

    {/* connecting strokes */}
    <Path d="M120 124 Q150 150 160 162" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" strokeDasharray="3,5" />
    <Path d="M240 102 Q220 140 200 162" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" strokeDasharray="3,5" />
    <Path d="M120 244 Q150 220 160 200" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" strokeDasharray="3,5" />
    <Path d="M240 262 Q220 222 200 200" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" strokeDasharray="3,5" />
  </Svg>
);

// Live tracking illustration — route with pulsing pin
const TrackIllustration = ({accent}: {accent: string}) => (
  <Svg width={HALO_SIZE} height={HALO_SIZE} viewBox="0 0 360 360">
    <Defs>
      <SvgGradient id="trackBg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.10" />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.02" />
      </SvgGradient>
    </Defs>
    {/* map plate */}
    <Rect x="34" y="58" width="292" height="244" rx="22" fill="url(#trackBg)" stroke="rgba(255,255,255,0.08)" />
    {/* faux roads */}
    <Path d="M52 240 Q120 220 170 200 T306 96" stroke="rgba(255,255,255,0.18)" strokeWidth="14" fill="none" strokeLinecap="round" />
    <Path d="M52 240 Q120 220 170 200 T306 96" stroke="rgba(255,255,255,0.36)" strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="6,8" />
    <Path d="M70 100 Q120 130 160 142 T280 250" stroke="rgba(255,255,255,0.10)" strokeWidth="10" fill="none" strokeLinecap="round" />
    {/* pickup pin */}
    <Circle cx="62" cy="244" r="11" fill="#22C55E" />
    <Circle cx="62" cy="244" r="4" fill="#FFFFFF" />
    {/* destination flag */}
    <Circle cx="306" cy="96" r="11" fill="#EF4444" />
    <Circle cx="306" cy="96" r="4" fill="#FFFFFF" />
    {/* moving driver pin */}
    <Circle cx="190" cy="186" r="22" fill={accent} opacity="0.22" />
    <Circle cx="190" cy="186" r="14" fill={accent} />
    <Path d="M183 188 l5 5 l9 -10" stroke="#FFFFFF" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

// Schedule illustration — calendar tile + clock
const ScheduleIllustration = ({accent}: {accent: string}) => (
  <Svg width={HALO_SIZE} height={HALO_SIZE} viewBox="0 0 360 360">
    <Defs>
      <SvgGradient id="schBg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.14" />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.04" />
      </SvgGradient>
    </Defs>
    {/* calendar */}
    <Rect x="56" y="84" width="208" height="200" rx="20" fill="url(#schBg)" stroke="rgba(255,255,255,0.10)" />
    <Rect x="56" y="84" width="208" height="44" rx="20" fill={accent} opacity="0.85" />
    <Rect x="56" y="116" width="208" height="12" fill={accent} opacity="0.85" />
    {/* binders */}
    <Rect x="92" y="68" width="10" height="32" rx="5" fill="#FFFFFF" opacity="0.9" />
    <Rect x="218" y="68" width="10" height="32" rx="5" fill="#FFFFFF" opacity="0.9" />
    {/* day cells */}
    {[0, 1, 2, 3, 4].map(r =>
      [0, 1, 2, 3, 4, 5, 6].map(c => (
        <Circle
          key={`${r}-${c}`}
          cx={76 + c * 26}
          cy={150 + r * 24}
          r="8"
          fill="rgba(255,255,255,0.10)"
        />
      )),
    )}
    {/* highlighted day */}
    <Circle cx={76 + 4 * 26} cy={150 + 2 * 24} r="11" fill="#FFFFFF" />
    <Circle cx={76 + 4 * 26} cy={150 + 2 * 24} r="6" fill={accent} />
    {/* clock badge */}
    <Circle cx="276" cy="276" r="44" fill="#0F172A" stroke={accent} strokeWidth="3" />
    <Circle cx="276" cy="276" r="36" fill="#1E293B" />
    <Path d="M276 252 L276 276 L294 286" stroke={accent} strokeWidth="3.2" fill="none" strokeLinecap="round" />
    <Circle cx="276" cy="276" r="3" fill={accent} />
  </Svg>
);

const renderIllustration = (id: SlideId, accent: string) => {
  switch (id) {
    case 'compare':  return <CompareIllustration accent={accent} />;
    case 'services': return <ServicesIllustration accent={accent} />;
    case 'track':    return <TrackIllustration accent={accent} />;
    case 'schedule': return <ScheduleIllustration accent={accent} />;
  }
};

// ──────────────────────────────────────────────────────────────────────
// Slide component
// ──────────────────────────────────────────────────────────────────────

const Slide = ({slide, scrollX, index}: {slide: Slide; scrollX: Animated.SharedValue<number>; index: number}) => {
  const inputRange = [(index - 1) * SCREEN_W, index * SCREEN_W, (index + 1) * SCREEN_W];

  const heroStyle = useAnimatedStyle(() => {
    const translateY = interpolate(scrollX.value, inputRange, [40, 0, 40], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, inputRange, [0.4, 1, 0.4], Extrapolation.CLAMP);
    const scale = interpolate(scrollX.value, inputRange, [0.94, 1, 0.94], Extrapolation.CLAMP);
    return {opacity, transform: [{translateY}, {scale}]};
  });

  const textStyle = useAnimatedStyle(() => {
    const translateX = interpolate(scrollX.value, inputRange, [60, 0, -60], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, inputRange, [0, 1, 0], Extrapolation.CLAMP);
    return {opacity, transform: [{translateX}]};
  });

  return (
    <View style={styles.slide}>
      <LinearGradient colors={slide.gradient} style={StyleSheet.absoluteFill} />

      {/* Decorative gradient orbs */}
      <View style={styles.orbTop} pointerEvents="none">
        <View style={[styles.orb, {backgroundColor: slide.accentSoft, width: 280, height: 280}]} />
      </View>
      <View style={styles.orbBottom} pointerEvents="none">
        <View style={[styles.orb, {backgroundColor: slide.accentSoft, width: 220, height: 220}]} />
      </View>

      {/* Hero illustration */}
      <Animated.View style={[styles.hero, heroStyle]}>
        <Halo color={slide.accent} />
        {renderIllustration(slide.id, slide.accent)}
      </Animated.View>

      {/* Copy block */}
      <Animated.View style={[styles.copy, textStyle]}>
        <View style={[styles.eyebrowPill, {borderColor: slide.accent + '66', backgroundColor: slide.accent + '1A'}]}>
          <View style={[styles.eyebrowDot, {backgroundColor: slide.accent}]} />
          <Text style={[styles.eyebrow, {color: slide.accent}]}>{slide.eyebrow}</Text>
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.description}>{slide.description}</Text>
      </Animated.View>
    </View>
  );
};

// ──────────────────────────────────────────────────────────────────────
// Screen
// ──────────────────────────────────────────────────────────────────────

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<Slide>);

export const WelcomeScreen = ({navigation}: any) => {
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);
  const scrollX = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler(e => {
    scrollX.value = e.contentOffset.x;
  });

  const onViewableItemsChanged = useRef(
    ({viewableItems}: {viewableItems: ViewToken[]}) => {
      if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
    },
  ).current;

  const isLast = index === SLIDES.length - 1;
  const accent = SLIDES[index].accent;

  const goNext = () => {
    if (isLast) {
      navigation.replace('Login');
    } else {
      listRef.current?.scrollToIndex({index: index + 1, animated: true});
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Top bar — brand + skip */}
      <View style={styles.topBar} pointerEvents="box-none">
        <View style={styles.brandRow}>
          <View style={[styles.brandBadge, {borderColor: accent + 'AA', backgroundColor: accent + '22'}]}>
            <Icon name="taxi" size={16} color={accent} />
          </View>
          <Text style={styles.brandText}>A&B</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.replace('Login')}
          hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}
          style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <AnimatedFlatList
        ref={listRef as any}
        data={SLIDES}
        renderItem={({item, index: i}) => <Slide slide={item} scrollX={scrollX} index={i} />}
        keyExtractor={s => s.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{itemVisiblePercentThreshold: 60}}
        bounces={false}
      />

      {/* Footer — progress + CTAs */}
      <View style={styles.footer}>
        <ProgressDots count={SLIDES.length} index={index} accent={accent} />

        <View style={styles.ctaRow}>
          <TouchableOpacity
            style={styles.ghostBtn}
            onPress={() => navigation.replace('Login')}
            activeOpacity={0.85}>
            <Text style={styles.ghostBtnText}>Sign in</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, {backgroundColor: accent}]}
            onPress={goNext}
            activeOpacity={0.9}>
            <Text style={styles.primaryBtnText}>{isLast ? 'Get Started' : 'Next'}</Text>
            <Icon name="arrow-right" size={20} color="#0B1226" style={{marginLeft: 6}} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

// ──────────────────────────────────────────────────────────────────────
// Progress dots — width animates to fill on the active slide
// ──────────────────────────────────────────────────────────────────────

const Dot = ({active, accent}: {active: boolean; accent: string}) => {
  const w = useSharedValue(active ? 28 : 8);
  const o = useSharedValue(active ? 1 : 0.4);

  useEffect(() => {
    w.value = withSpring(active ? 28 : 8, {damping: 16, stiffness: 200});
    o.value = withTiming(active ? 1 : 0.4, {duration: 220});
  }, [active]);

  const style = useAnimatedStyle(() => ({
    width: w.value,
    opacity: o.value,
    backgroundColor: active ? accent : '#FFFFFF',
  }));

  return <Animated.View style={[styles.dot, style]} />;
};

const ProgressDots = ({count, index, accent}: {count: number; index: number; accent: string}) => (
  <View style={styles.dots}>
    {Array.from({length: count}).map((_, i) => (
      <Dot key={i} active={i === index} accent={accent} />
    ))}
  </View>
);

// ──────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0B1226'},

  topBar: {
    position: 'absolute',
    top: 56,
    left: 22,
    right: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 20,
  },
  brandRow: {flexDirection: 'row', alignItems: 'center'},
  brandBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  skipText: {
    ...Typography.labelLarge,
    color: '#FFFFFF',
    fontWeight: '600',
  },

  slide: {
    width: SCREEN_W,
    height: SCREEN_H,
    overflow: 'hidden',
  },

  hero: {
    position: 'absolute',
    top: SCREEN_H * 0.13,
    width: SCREEN_W,
    alignItems: 'center',
  },
  halo: {
    position: 'absolute',
    width: HALO_SIZE,
    height: HALO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloOrb: {
    position: 'absolute',
    width: HALO_SIZE * 0.92,
    height: HALO_SIZE * 0.92,
    borderRadius: HALO_SIZE,
  },
  haloOrbInner: {
    width: HALO_SIZE * 0.6,
    height: HALO_SIZE * 0.6,
  },

  copy: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: SCREEN_H * 0.20,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 18,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 14,
  },
  description: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    paddingRight: 12,
  },

  orbTop: {
    position: 'absolute',
    top: -120,
    right: -100,
  },
  orbBottom: {
    position: 'absolute',
    bottom: -160,
    left: -80,
  },
  orb: {
    borderRadius: 9999,
  },

  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 36,
    paddingHorizontal: 24,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 22,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ghostBtn: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  ghostBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1.4,
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: {width: 0, height: 8},
    shadowRadius: 18,
    elevation: 8,
  },
  primaryBtnText: {
    color: '#0B1226',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
