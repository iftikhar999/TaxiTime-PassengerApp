/**
 * @format
 */

import {AppRegistry} from 'react-native';
import {enableScreens} from 'react-native-screens';
import App from './App';
import {name as appName} from './app.json';
import {registerBackgroundHandler} from './src/services/pushNotifications';

// Disable native fragments. With react-native-screens' native-stack, each
// screen is an Android Fragment, and Google Maps' SurfaceView gesture
// handoff inside one of those Fragments causes Android's InputDispatcher
// to drop MOVE events as "inconsistent" — pan/zoom on the map silently
// fails. Disabling native screens forces JS-based screen rendering, which
// keeps the SurfaceView in a stable view hierarchy. Trade-off: slightly
// slower screen transitions on cold start.
enableScreens(false);

// 🔥 Register FCM background message handler BEFORE AppRegistry.
registerBackgroundHandler();

AppRegistry.registerComponent(appName, () => App);
