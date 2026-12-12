import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer, createNavigationContainerRef, DefaultTheme } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

export const navigationRef = createNavigationContainerRef();
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';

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

function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Learn') iconName = focused ? 'map' : 'map-outline';
          else if (route.name === 'Practice') iconName = focused ? 'videocam' : 'videocam-outline';
          else if (route.name === 'Translate') iconName = focused ? 'scan' : 'scan-outline';
          else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={focused ? 22 : 20} color={color} />;
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + Math.max(insets.bottom, 8),
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E2E8F0',
          elevation: 8,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontFamily: 'Inter',
          fontSize: 10.5,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarIconStyle: {
          marginTop: 1,
        },
      })}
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
        try {
          const profile = await getUserProfile(firebaseUser.uid);
          if (profile && profile.role) {
            role = profile.role;
          }
        } catch (err) {
          console.warn("Failed to fetch user profile in AppNavigator:", err);
        }

        const authUser: AuthUser = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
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
});
