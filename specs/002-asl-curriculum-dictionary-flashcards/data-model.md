# Data Model: ASL Pedagogy, Dictionary & Flashcards

## 1. Rich Pedagogical Sign Entities (`src/types/data.types.ts`)

- **`SignParameters`**: `{ handshape: string; location: string; movement: string; nms?: string }`
- **`SignExampleSentence`**: `{ aslGloss: string; vietnamese: string; english: string }` (UI displays English + ASL Gloss exclusively)
- **`Sign`**:
  - Core dictionary metadata: `id`, `title`, `category`, `difficulty` (`'Easy' | 'Medium' | 'Hard'`), `emoji`, `videoURL`, `thumbnailURL?`, `description`, `keywords[]`, `createdAt`
  - Enriched pedagogy (`enrichSign` in `src/data/aslCurriculum.ts`): `parameters?`, `commonMistake?`, `exampleSentence?`, `aiCameraSupported?: boolean`

## 2. Curriculum & Unit Structures (`src/data/aslCurriculum.ts`)

- **`ConceptSlide`**: `{ title, badge, summary, keyPoints: { heading, detail }[], aslExample? }`
- **`UnitGuide`**: `{ pathId, unitTitleVi, goal, slides: ConceptSlide[], sentenceBuilderTask? }`
- **`LearningPath`**: `{ id, title, description, icon, order, totalXP, lessonCount, unitGuide? }`
  - Seeded paths: `intro`, `vocab_1`..`vocab_5`, `alphabet_1`, `alphabet_2`, and category metadata (`greetings`, `basics`, `daily`, `family`, `colors`).
- **`Lesson`**: `{ id, pathId, title, signId, order, xpReward, type: 'video' | 'practice' | 'quiz' }`

## 3. Dictionary 5-Tier Media Sorting (`src/screens/DictionaryScreen.tsx`)

| Rank (`getMediaTier`) | Condition |
| :---: | :--- |
| `0` | Local `.mp4` (`getVideoAsset`) **AND** 36-keyframe studio avatar (`hasStudioAvatarSign`) |
| `1` | Local `.mp4` **AND** 18-keyframe Sign Avatar (`hasAvatarSign`) |
| `2` | Any video (`getVideoAsset` or HTTPS `videoURL`) |
| `3` | Sign Avatar motion available (`hasAvatarSign`), no video yet |
| `4` | Text/description entry only |

## 4. Assessment & Review State

- **`QuizQuestion` & `Quiz`**: `{ id, pathId, passingScore, questions: [{ id, signId, questionText, options[], correctIndex }] }`
- **`FlashCardProgress`**: `{ pathId, masteredSignIds[], unmasteredSignIds[], lastReviewDate, totalReviews, completionRate }`
