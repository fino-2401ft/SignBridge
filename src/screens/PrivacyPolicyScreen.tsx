import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../theme/theme';

export default function PrivacyPolicyScreen({ navigation }: any) {
  return (
    <LinearGradient colors={['#FFFFFF', '#FAFDFD', '#F4FBFC']} style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Privacy Policy</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.policyCard}>
            <Text style={styles.lastUpdated}>Last Updated: December 2026</Text>

            <Text style={styles.sectionHeader}>1. Information We Collect</Text>
            <Text style={styles.paragraph}>
              We collect user information to deliver high-quality, personalized ASL learning services. This includes:
            </Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletItem}>• Account profile details (Display name, email, avatar image URLs, phone number).</Text>
              <Text style={styles.bulletItem}>• Detailed learning progress (XP, completed paths, streak days, quiz scores, flashcard master list).</Text>
              <Text style={styles.bulletItem}>• Push notification identifiers (Expo push tokens stored securely in Firestore) to trigger local alerts.</Text>
            </View>

            <Text style={styles.sectionHeader}>2. How We Use Information</Text>
            <Text style={styles.paragraph}>
              Your data is processed strictly to power application capabilities, including streaking multipliers, user global rank listings, notification broadcasts, and flashcard resuming features. We never sell, rent, or distribute your email or profile data to third-party ad networks.
            </Text>

            <Text style={styles.sectionHeader}>3. Data Storage & Security</Text>
            <Text style={styles.paragraph}>
              All user records are securely managed through Firebase Authentication and Firestore Database servers. Security rules let you read and write only your own progress; your profile record (display name, avatar, XP, streak and email) can be read by other signed-in learners because the leaderboards are built from it. You have full access and control over your profile and can request total deletion of your progress data at any time.
            </Text>

            <Text style={styles.sectionHeader}>4. Camera, Voice & AI Services</Text>
            <Text style={styles.paragraph}>
              Sign recognition runs entirely on your phone. Camera frames are turned into hand and face landmark numbers in memory and then discarded; no image or video from your camera is stored or sent anywhere.
            </Text>
            <Text style={styles.paragraph}>
              Some features send text or audio to cloud services, and only while you use them:
            </Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletItem}>• Live Bridge: the recognized sign words, your chosen tone and up to the last 3 conversation turns are sent to Google Gemini (or OpenRouter, if configured) to write a natural English sentence.</Text>
              <Text style={styles.bulletItem}>• Live Bridge replies: a voice reply is recorded as a short .m4a clip and sent to Google Gemini for transcription; a typed reply is sent as text.</Text>
              <Text style={styles.bulletItem}>• Speak: the sentence to be read aloud is sent to Google Translate text-to-speech, with Gemini text-to-speech as a fallback.</Text>
              <Text style={styles.bulletItem}>• AI Chat and AI Gloss Tutor: your message and the current chat history are sent to Google Gemini (or OpenRouter).</Text>
            </View>
            <Text style={styles.paragraph}>
              These providers process requests under their own privacy terms. Without a network connection, SignBridge uses its offline grammar engine and local sign videos instead, and nothing is sent.
            </Text>

            <Text style={styles.sectionHeader}>5. Notifications & Local Scheduling</Text>
            <Text style={styles.paragraph}>
              Local notifications are scheduled directly on your operating system to send daily study reminders. You can opt out or disable push notifications at any time via your device settings panel.
            </Text>

            <Text style={styles.sectionHeader}>6. Changes to This Policy</Text>
            <Text style={styles.paragraph}>
              We may update our Privacy Policy to support new application capabilities. Continued use of SignBridge implies agreement to the active privacy terms.
            </Text>
            
            <Text style={styles.paragraph}>
              For any privacy inquiries or to delete your data, please contact engineering support at support@signbridge.app.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(45,199,255,0.08)',
  },
  backBtn: {
    padding: 6,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    marginRight: SPACING.sm,
  },
  title: {
    ...TYPOGRAPHY.headlineLarge,
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  policyCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 199, 255, 0.15)',
    backgroundColor: '#ffffff',
    padding: SPACING.lg,
    overflow: 'hidden',
    ...SHADOWS.soft,
  },
  lastUpdated: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    fontStyle: 'italic',
  },
  sectionHeader: {
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
    color: COLORS.text,
    marginTop: SPACING.md,
    marginBottom: 6,
    fontWeight: 'bold',
  },
  paragraph: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: SPACING.sm,
  },
  bulletList: {
    paddingLeft: SPACING.sm,
    marginBottom: SPACING.sm,
    gap: 4,
  },
  bulletItem: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
});
