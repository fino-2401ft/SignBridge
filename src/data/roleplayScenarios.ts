export type ScenarioDifficulty = 'Beginner' | 'Elementary';

export interface RoleplayTurn {
  id: string;
  stepTitle: string;
  /** Verified PASS ISLR sign IDs performed in order by the NPC */
  npcSignIds: readonly string[];
  npcEnglishLine: string;
  /** Matches npcSignIds 1-to-1 so every gloss token has an aligned video clip */
  npcAslGloss: string;
  /** Prompt shown to the learner for their reply */
  userPrompt: string;
  /** Primary target sign expected from the offline AI Camera */
  targetSignId: string;
  /** Optional list of acceptable sign IDs (defaults to [targetSignId]) */
  acceptedSignIds?: readonly string[];
  /** Correct ASL Gloss token sequence for Build Gloss fallback mode */
  expectedGlossOrder: readonly string[];
  /** Shuffled / pool gloss chips displayed in Build Gloss mode */
  glossChipPool: readonly string[];
  /** Non-Manual Signal (NMM) + handshape reminder shown when user taps "Need a hint?" */
  hintNmm: string;
}

export interface RoleplayScenario {
  id: string;
  title: string;
  subtitle: string;
  difficulty: ScenarioDifficulty;
  xpReward: number;
  iconName: 'cafe-outline' | 'home-outline' | 'color-palette-outline';
  turns: readonly RoleplayTurn[];
}

/**
 * 3 curated interactive dialogues built strictly from the 14 verified PASS reference
 * signs so every NPC clip matches the Gloss sequence and works offline.
 */
export const ROLEPLAY_SCENARIOS: readonly RoleplayScenario[] = [
  {
    id: 'morning_cafe',
    title: 'Morning Coffee Shop',
    subtitle: 'Greet the barista, politely request water, and say thank you.',
    difficulty: 'Beginner',
    xpReward: 25,
    iconName: 'cafe-outline',
    turns: [
      {
        id: 'cafe_1',
        stepTitle: 'Greeting',
        npcSignIds: ['morning', 'hello'],
        npcEnglishLine: 'Good morning! Welcome to SignBridge Cafe.',
        npcAslGloss: 'MORNING · HELLO',
        userPrompt: 'Greet the barista back with Hello.',
        targetSignId: 'hello',
        acceptedSignIds: ['hello', 'morning'],
        expectedGlossOrder: ['MORNING', 'HELLO'],
        glossChipPool: ['HELLO', 'MORNING', 'WATER', 'SLEEP'],
        hintNmm: 'Smile warmly with eye contact; flat B-hand salutes outward from your temple.',
      },
      {
        id: 'cafe_2',
        stepTitle: 'Ordering Drink',
        npcSignIds: ['drink', 'water'],
        npcEnglishLine: 'Would you like a drink or fresh water today?',
        npcAslGloss: 'DRINK · WATER?',
        userPrompt: 'Ask politely for Water (or sign Please).',
        targetSignId: 'water',
        acceptedSignIds: ['water', 'please', 'drink'],
        expectedGlossOrder: ['WATER', 'PLEASE'],
        glossChipPool: ['WATER', 'PLEASE', 'HOME', 'RED'],
        hintNmm: 'Raise eyebrows politely; tap your W-hand index edge against your chin twice for Water.',
      },
      {
        id: 'cafe_3',
        stepTitle: 'Closing',
        npcSignIds: ['water', 'please'],
        npcEnglishLine: 'Here is your cold water. Enjoy!',
        npcAslGloss: 'WATER · PLEASE',
        userPrompt: 'Reply with Thank You.',
        targetSignId: 'thankyou',
        acceptedSignIds: ['thankyou'],
        expectedGlossOrder: ['THANKYOU'],
        glossChipPool: ['THANKYOU', 'NO', 'BLUE', 'SLEEP'],
        hintNmm: 'Give a polite nod; touch flat fingertips to chin and sweep smoothly forward.',
      },
    ],
  },
  {
    id: 'visiting_home',
    title: "Visiting a Friend's Home",
    subtitle: 'Compliment their home, accept or decline a drink, and wrap up politely.',
    difficulty: 'Beginner',
    xpReward: 25,
    iconName: 'home-outline',
    turns: [
      {
        id: 'home_1',
        stepTitle: 'Warm Welcome',
        npcSignIds: ['hello', 'home'],
        npcEnglishLine: 'Hello! Come in and welcome to my home.',
        npcAslGloss: 'HELLO · HOME',
        userPrompt: 'Sign Like to say you really like their place.',
        targetSignId: 'like',
        acceptedSignIds: ['like'],
        expectedGlossOrder: ['HOME', 'LIKE'],
        glossChipPool: ['HOME', 'LIKE', 'NO', 'MORNING'],
        hintNmm: 'Keep a bright smile; pull thumb and middle finger together off center of chest.',
      },
      {
        id: 'home_2',
        stepTitle: 'Drink Offer',
        npcSignIds: ['drink', 'water'],
        npcEnglishLine: 'Would you like to drink some water?',
        npcAslGloss: 'DRINK · WATER? (eyebrows up)',
        userPrompt: 'Answer Yes or No clearly.',
        targetSignId: 'yes',
        acceptedSignIds: ['yes', 'no'],
        expectedGlossOrder: ['YES', 'PLEASE'],
        glossChipPool: ['YES', 'PLEASE', 'SLEEP', 'GREEN'],
        hintNmm: 'Nod your head gently alongside your S-fist wrist nod for Yes (or shake for No).',
      },
      {
        id: 'home_3',
        stepTitle: 'Checking In',
        npcSignIds: ['sleep'],
        npcEnglishLine: 'Long day! Are you ready for sleep soon?',
        npcAslGloss: 'SLEEP?',
        userPrompt: 'Close politely with Thank You (or No).',
        targetSignId: 'thankyou',
        acceptedSignIds: ['thankyou', 'no'],
        expectedGlossOrder: ['NO', 'THANKYOU'],
        glossChipPool: ['NO', 'THANKYOU', 'RED', 'DRINK'],
        hintNmm: 'Slight head shake for No or appreciative nod on Thank You from chin outward.',
      },
    ],
  },
  {
    id: 'color_preference',
    title: 'Picking Favorite Colors',
    subtitle: 'React to color choices and pick between Blue and Green.',
    difficulty: 'Elementary',
    xpReward: 25,
    iconName: 'color-palette-outline',
    turns: [
      {
        id: 'color_1',
        stepTitle: 'First Choice',
        npcSignIds: ['red', 'like'],
        npcEnglishLine: 'Do you like the color red?',
        npcAslGloss: 'RED · LIKE?',
        userPrompt: 'Reply with Like, Yes, or No.',
        targetSignId: 'like',
        acceptedSignIds: ['like', 'yes', 'no'],
        expectedGlossOrder: ['RED', 'LIKE'],
        glossChipPool: ['RED', 'LIKE', 'WATER', 'SLEEP'],
        hintNmm: 'Use relaxed statement eyebrows for "RED LIKE", drawing fingers cleanly off chest.',
      },
      {
        id: 'color_2',
        stepTitle: 'Compare Colors',
        npcSignIds: ['blue', 'green'],
        npcEnglishLine: 'Between blue and green, which one do you prefer?',
        npcAslGloss: 'BLUE · GREEN?',
        userPrompt: 'Sign Blue or Green in front of the camera.',
        targetSignId: 'blue',
        acceptedSignIds: ['blue', 'green'],
        expectedGlossOrder: ['BLUE'],
        glossChipPool: ['BLUE', 'GREEN', 'HELLO', 'HOME'],
        hintNmm: 'Twist a B-handshape at shoulder height for Blue, or G-handshape for Green.',
      },
      {
        id: 'color_3',
        stepTitle: 'Wrap Up',
        npcSignIds: ['please', 'thankyou'],
        npcEnglishLine: 'Great pick! Please enjoy it.',
        npcAslGloss: 'PLEASE · THANK YOU',
        userPrompt: 'Reply with Thank You.',
        targetSignId: 'thankyou',
        acceptedSignIds: ['thankyou'],
        expectedGlossOrder: ['THANKYOU'],
        glossChipPool: ['THANKYOU', 'MORNING', 'NO', 'DRINK'],
        hintNmm: 'Warm eye contact and flat palm moving outward from your chin.',
      },
    ],
  },
];
