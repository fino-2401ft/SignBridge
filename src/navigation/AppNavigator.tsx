import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer, createNavigationContainerRef, DefaultTheme } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

export const navigationRef = createNavigationContainerRef();
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';
import { UserAvatar } from '../components/common/UserAvatar';

// Firebase auth listener
import { subscribeToAuthState, configureGoogleSignIn, getUserProfile } from '../services/auth.service';
import { useAuthStore } from '../store/authStore';
import { AuthUser } from '../types/auth.types';
import { notificationService } from '../services/notification.service';

// Screens
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import { LearningPathScreen } from '../screens/LearningPathScreen';
import { PracticeScreen } from '../screens/PracticeScreen';
import { DictionaryScreen } from '../screens/DictionaryScreen';
import ProfileScreen from '../screens/ProfileScreen';

import { TranslationScreen } from '../screens/TranslationScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import { LessonScreen } from '../screens/LessonScreen';
import { FlashCardReviewScreen } from '../screens/FlashCardReviewScreen';
import LessonSummaryScreen from '../screens/LessonSummaryScreen';
import FlashCardSummaryScreen from '../screens/FlashCardSummaryScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import AdminPanelScreen from '../screens/AdminPanelScreen';
import { CreatorStudioScreen } from '../screens/CreatorStudioScreen';
import { DeckEditorScreen } from '../screens/DeckEditorScreen';
import { RoleplayHubScreen } from '../screens/RoleplayHubScreen';
import { RoleplaySessionScreen } from '../screens/RoleplaySessionScreen';
// AIChatScreen is the HelpSupportScreen reused as a bottom tab
import AIChatScreen from '../screens/HelpSupportScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Docked 5-tab navigation geometry (screen views end cleanly above the bar)
export const TAB_BAR_HEIGHT = 58;
export const TAB_BAR_BOTTOM = 0;
export const TAB_BAR_TOTAL_HEIGHT = 0;

function LoadingScreen() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}

function InstagramPillTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  return (
    <View
      style={[
        styles.pillDockWrap,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={styles.pillCapsule}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const { options } = descriptors[route.key];

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          let iconName: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') iconName = isFocused ? 'home' : 'home-outline';
          else if (route.name === 'Learn') iconName = isFocused ? 'map' : 'map-outline';
          else if (route.name === 'Practice') iconName = isFocused ? 'videocam' : 'videocam-outline';
          else if (route.name === 'Translate') iconName = isFocused ? 'scan' : 'scan-outline';

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? route.name}
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.75}
              style={styles.pillTabBtn}
            >
              <View style={[styles.pillIconHolder, isFocused && styles.pillIconHolderActive]}>
                {route.name === 'Profile' ? (
                  <UserAvatar
                    photoURL={user?.photoURL}
                    displayName={user?.displayName || user?.email?.split('@')[0]}
                    size={28}
                    ringWidth={isFocused ? 2.2 : 1.2}
                    ringColors={isFocused ? ['#0EA5E9', '#0284C7'] : ['#CBD5E1', '#94A3B8']}
                    fontSize={10}
                  />
                ) : (
                  <Ionicons
                    name={iconName}
                    size={23}
                    color={isFocused ? '#0284C7' : '#64748B'}
                  />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <InstagramPillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Learn" component={LearningPathScreen} />
      <Tab.Screen name="Practice" component={PracticeScreen} />
      <Tab.Screen name="Translate" component={TranslationScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, status, setUser, setStatus } = useAuthStore();

  // Subscribe to Firebase auth state on app mount
  useEffect(() => {
    configureGoogleSignIn();
    const unsubscribe = subscribeToAuthState(async (firebaseUser) => {
      if (firebaseUser) {
        let role: 'STUDENT' | 'ADMIN' = 'STUDENT';
        let profilePhoto: string | null = firebaseUser.photoURL;
        let profileName: string | null = firebaseUser.displayName;
        try {
          const profile = await getUserProfile(firebaseUser.uid);
          if (profile) {
            if (profile.role) role = profile.role;
            if (profile.photoURL) profilePhoto = profile.photoURL;
            if (profile.displayName) profileName = profile.displayName;
          }
        } catch (err) {
          console.warn("Failed to fetch user profile in AppNavigator:", err);
        }

        const authUser: AuthUser = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: profileName,
          photoURL: profilePhoto,
          role: role,
        };
        setUser(authUser);

        // Register device notifications, trigger immediate notification on entry, and schedule local reminders
        notificationService.registerForPushNotifications(firebaseUser.uid)
          .then(() => {
            notificationService.sendImmediateTestNotification();
            return notificationService.scheduleDailyReminder();
          })
          .catch(err => console.warn("Failed to init push notifications:", err));
      } else {
        setUser(null);
      }
      // Remove loading state after first check
      if (status === 'loading') setStatus(firebaseUser ? 'authenticated' : 'unauthenticated');
    });

    // Listen to notification clicks (tap response) to deep link to Notifications screen
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
      setTimeout(() => {
        if (navigationRef.isReady()) {
          navigationRef.navigate('Notifications' as never);
        }
      }, 300);
    });

    return () => {
      unsubscribe();
      responseSubscription.remove();
    };
  }, []);

  // Show spinner while Firebase checks persisted session
  if (status === 'loading') return <LoadingScreen />;

  const MyTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: '#F9F9F9',
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={MyTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {status === 'authenticated' ? (
          // Authenticated routes
          <>
            <Stack.Screen name="MainApp" component={MainTabNavigator} />
            <Stack.Screen name="Dictionary" component={DictionaryScreen} />
            <Stack.Screen name="Lesson" component={LessonScreen} />
            <Stack.Screen name="FlashCardReview" component={FlashCardReviewScreen} />
            <Stack.Screen name="LessonSummary" component={LessonSummaryScreen} />
            <Stack.Screen name="FlashCardSummary" component={FlashCardSummaryScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
            <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
            <Stack.Screen name="CreatorStudio" component={CreatorStudioScreen} />
            <Stack.Screen name="DeckEditor" component={DeckEditorScreen} />
            <Stack.Screen name="RoleplayHub" component={RoleplayHubScreen} />
            <Stack.Screen name="RoleplaySession" component={RoleplaySessionScreen} />
            {user?.role === 'ADMIN' && (
              <Stack.Screen name="AdminPanel" component={AdminPanelScreen} />
            )}
          </>
        ) : (
          // Unauthenticated routes
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  pillDockWrap: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  pillCapsule: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  pillTabBtn: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillIconHolder: {
    width: 48,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillIconHolderActive: {
    backgroundColor: '#E0F2FE',
  },
});
