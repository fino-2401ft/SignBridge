import { Sign, SignParameters, UnitGuide } from '../types/data.types';
import { ISLR_LABEL_SET_LOWER } from '../ml/islrContract';

/**
 * 250 ASL classes supported by the active Google ISLR 1st-place (hoyso48) checkpoint.
 * Signs outside this set are marked "Video Guide" instead of "AI Camera Ready".
 */
export const AI_SUPPORTED_SIGN_IDS: ReadonlySet<string> = ISLR_LABEL_SET_LOWER;

export const UNIT_GUIDES: Record<string, UnitGuide> = {
  vocab_1: {
    pathId: 'vocab_1',
    unitTitleVi: 'Unit 1 · Everyday Essentials',
    goal: 'Master 10 verified AI-Ready everyday signs (Hello, Please, Thank You, Yes, No, Drink, Water, Sleep, Home, Like) using the 5 ASL parameters.',
    slides: [
      {
        title: 'The 5 Parameters of Every ASL Sign',
        badge: 'ASL Foundations',
        summary: 'Every ASL sign is built from 5 distinct visual parameters. Changing even a single parameter can turn one word into a completely different sign.',
        keyPoints: [
          { heading: '1. Handshape', detail: 'The finger configuration at the start of the sign (S-fist, C-hand, flat O, W-hand, open B, etc.).' },
          { heading: '2. Location', detail: 'Where the sign takes place: chest, chin, lips, cheek, forehead, or neutral signing space.' },
          { heading: '3. Movement & Orientation', detail: 'Path and direction of motion (circular circle, wrist nod, tilt, double tap) plus palm facing.' },
          { heading: '4. Non-Manual Signals (NMS)', detail: 'Eyebrow raises, head nods, and facial expressions that carry tone and grammar.' },
        ],
        aslExample: {
          aslGloss: 'HELLO PLEASE DRINK WATER HOME',
          vietnamese: 'Hello, please drink water at home.',
          english: 'Hello, please drink water at home.',
        },
      },
      {
        title: 'Polite Requests & Direct Order',
        badge: 'Core Grammar',
        summary: 'ASL drops filler words like "a", "the", and "to be". Polite markers (PLEASE, THANK YOU) frame direct everyday actions.',
        keyPoints: [
          { heading: 'DRINK vs. WATER vs. HOME', detail: 'DRINK tilts a C-cup at the mouth; WATER taps a W-hand against the chin; HOME touches mouth corner then upper cheek.' },
          { heading: 'YES vs. NO', detail: 'YES nods an S-fist cleanly from the wrist; NO snaps index + middle fingertips onto the thumb.' },
        ],
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Hello, please like and drink water at home',
      correctGlossOrder: ['HOME', 'HELLO', 'PLEASE', 'DRINK', 'WATER'],
      hint: 'Set the place (HOME) or greeting (HELLO) first, add PLEASE, then action & object (DRINK WATER).',
    },
  },

  vocab_2: {
    pathId: 'vocab_2',
    unitTitleVi: 'Unit 2 · Colors, Time & Actions',
    goal: 'Combine primary color signs (Red, Blue, Green) with time markers and daily actions (Morning, Night, Tomorrow, Go, Book, Read, Wake).',
    slides: [
      {
        title: 'The Time-First Rule & Initialized Colors',
        badge: 'Time Grammar',
        summary: 'ASL places time markers (MORNING, NIGHT, TOMORROW) at the start of sentences, while initialized colors twist their first letter handshape.',
        keyPoints: [
          { heading: 'Time Comes First', detail: 'To sign "Tomorrow morning go read a book", start with TOMORROW MORNING, then GO READ BOOK.' },
          { heading: 'B → BLUE, G → GREEN, Red → Lip', detail: 'BLUE and GREEN twist B and G handshapes near shoulder level; RED brushes the lower lip downward.' },
        ],
        aslExample: {
          aslGloss: 'TOMORROW MORNING GO READ BLUE BOOK',
          vietnamese: 'Tomorrow morning I will go read the blue book.',
          english: 'Tomorrow morning I will go read the blue book.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Tomorrow morning go read a green book',
      correctGlossOrder: ['TOMORROW', 'MORNING', 'GO', 'READ', 'GREEN', 'BOOK'],
      hint: 'Apply Time-First (TOMORROW MORNING), action (GO READ), and noun + color (GREEN BOOK).',
    },
  },

  vocab_3: {
    pathId: 'vocab_3',
    unitTitleVi: 'Unit 3 · Family & Feelings',
    goal: 'Learn family face zones and core emotions/responses (Mom, Dad, Brother, Child, Happy, Sad, Fine, Look, Give, Who).',
    slides: [
      {
        title: 'Gender Zones & Emotional Expression',
        badge: 'ASL Golden Rule',
        summary: 'Family signs divide vertically across the face, while feelings rely on authentic facial grammar (NMS).',
        keyPoints: [
          { heading: 'Forehead = Male, Chin = Female', detail: 'DAD and BROTHER begin at the forehead; MOM starts at the chin with an open 5-hand.' },
          { heading: 'WH-Questions Use Furrowed Brows', detail: 'When signing WHO, slightly furrow your eyebrows toward the end of your question.' },
        ],
        aslExample: {
          aslGloss: 'MOM DAD BROTHER HAPPY',
          vietnamese: 'Mom, Dad, and brother are happy.',
          english: 'Mom, Dad, and brother are happy.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Mom and Dad look happy',
      correctGlossOrder: ['MOM', 'DAD', 'LOOK', 'HAPPY'],
      hint: 'Introduce the people (MOM DAD) followed by the state (LOOK HAPPY).',
    },
  },

  vocab_4: {
    pathId: 'vocab_4',
    unitTitleVi: 'Unit 4 · Verbs, Clothes & Places',
    goal: 'Practice practical verbs, clothing, and rooms (Food, Have, Can, Find, Open, Where, Shirt, Shoe, Store, Room).',
    slides: [
      {
        title: 'Topic-Comment & WH-Question Placement',
        badge: 'Conversation Order',
        summary: 'Place the object or location first as Topic, and place WH-question words like WHERE cleanly at the end with furrowed brows.',
        keyPoints: [
          { heading: 'Question at the End', detail: 'In natural ASL: "STORE WHERE?" or "SHIRT FIND WHERE?" with furrowed eyebrows.' },
          { heading: 'Modal Verbs CAN & HAVE', detail: 'CAN dips both S-fists firmly downward; HAVE touches bent B-fingertips onto the chest.' },
        ],
        aslExample: {
          aslGloss: 'STORE SHIRT SHOE CAN FIND',
          vietnamese: 'You can find shirts and shoes at the store.',
          english: 'You can find shirts and shoes at the store.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Where is the store to find shoes?',
      correctGlossOrder: ['STORE', 'SHOE', 'FIND', 'WHERE'],
      hint: 'Introduce the place and item (STORE SHOE), action (FIND), and place WHERE at the end.',
    },
  },

  vocab_5: {
    pathId: 'vocab_5',
    unitTitleVi: 'Unit 5 · Extra Colors & Objects',
    goal: 'Expand vocabulary with additional colors, relatives, and home items (Yellow, White, Black, Brown, Orange, Grandma, Grandpa, Bath, Clean, Table).',
    slides: [
      {
        title: 'Bouncing Family Arcs & Home Signs',
        badge: 'Vocabulary Extension',
        summary: 'Extend the forehead/chin gender rule to grandparents by adding two gentle forward arcs, and pair colors with everyday household items.',
        keyPoints: [
          { heading: 'GRANDMA & GRANDPA', detail: 'Start from MOM (chin) or DAD (forehead) and bounce outward in two small forward arcs.' },
          { heading: 'BLACK, WHITE, BROWN & YELLOW', detail: 'Notice each color occupies its own distinct face/chest/neutral zone so signs never collide.' },
        ],
        aslExample: {
          aslGloss: 'GRANDMA CLEAN WHITE TABLE',
          vietnamese: 'Grandma cleans the white table.',
          english: 'Grandma cleans the white table.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Grandpa cleans the brown table',
      correctGlossOrder: ['GRANDPA', 'CLEAN', 'BROWN', 'TABLE'],
      hint: 'Subject (GRANDPA), action (CLEAN), and object description (BROWN TABLE).',
    },
  },

  alphabet_1: {
    pathId: 'alphabet_1',
    unitTitleVi: 'ASL Alphabet (A – M)',
    goal: 'Form clean handshapes for letters A–M and know when to use finger-spelling in real conversation.',
    slides: [
      {
        title: 'Finger-Spelling Technique',
        badge: 'Core Skill',
        summary: 'The manual alphabet is used to spell proper names, cities, brand names, or technical words that do not have an established sign.',
        keyPoints: [
          { heading: 'Keep Your Hand Steady at Shoulder Height', detail: 'Do not bounce or punch your hand forward on each letter; keep your elbow relaxed near your dominant shoulder.' },
          { heading: 'Palm Faces the Viewer', detail: 'Except for side-facing letters (G, H), keep your palm oriented forward so finger positions stay legible.' },
          { heading: 'Watch Out for A, S, and E', detail: 'A rests the thumb along the side of the index finger; S wraps the thumb across the front; E bends fingertips onto the thumb.' },
        ],
      },
    ],
  },

  alphabet_2: {
    pathId: 'alphabet_2',
    unitTitleVi: 'ASL Alphabet (N – Z)',
    goal: 'Distinguish look-alike letters (M/N/T, U/V/R, P/Q) and master dynamic letter movements (Z).',
    slides: [
      {
        title: 'Key Distinctions from N to Z',
        badge: 'Avoid Confusion',
        summary: 'The second half of the alphabet contains several similar fist and two-finger handshapes differentiated only by thumb placement or wrist angle.',
        keyPoints: [
          { heading: 'P and Q Point Downward', detail: 'P mirrors the K handshape tilted downward; Q mirrors the G handshape tilted downward.' },
          { heading: 'M, N, and T Thumb Tuck', detail: 'M drapes 3 fingers over the thumb, N drapes 2 fingers over the thumb, and T tucks the thumb under just the index finger.' },
          { heading: 'Dynamic Letter Z', detail: 'Use your index finger to trace a crisp Z path in the air.' },
        ],
      },
    ],
  },

  greetings: {
    pathId: 'greetings',
    unitTitleVi: 'Greetings & Meetings',
    goal: 'Use polite greetings, thanks, and apologies with natural eye contact and facial grammar.',
    slides: [
      {
        title: 'Eye Contact & Facial Expression in Greetings',
        badge: 'Deaf Culture',
        summary: 'In Deaf culture, maintaining eye contact is essential while someone is signing. Looking away mid-sign is considered rude or inattentive.',
        keyPoints: [
          { heading: 'HELLO & THANK YOU', detail: 'Both originate near the head/chin and move outward toward the listener.' },
          { heading: 'PLEASE vs. SORRY', detail: 'Both circle on the chest, but PLEASE uses an open flat palm whereas SORRY uses a closed S-fist.' },
        ],
        aslExample: {
          aslGloss: 'HELLO THANK-YOU PLEASE',
          vietnamese: 'Hello, thank you, please.',
          english: 'Hello, thank you, please.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Hello, please look, thank you',
      correctGlossOrder: ['HELLO', 'PLEASE', 'LOOK', 'THANKYOU'],
      hint: 'Start with greeting (HELLO), polite marker (PLEASE), action (LOOK), and close politely (THANKYOU).',
    },
  },

  basics: {
    pathId: 'basics',
    unitTitleVi: 'Essential Communication',
    goal: 'Express wants, needs, understanding, and preferences using ASL Yes/No facial grammar.',
    slides: [
      {
        title: 'Asking Yes/No Questions with Eyebrows',
        badge: 'NMS Grammar',
        summary: 'ASL does not use helper words like "do" or "are" for Yes/No questions. Instead, raise your eyebrows and lean slightly forward at the end of the sentence.',
        keyPoints: [
          { heading: 'Eyebrows Up = Yes/No Question', detail: 'Signing YOU UNDERSTAND with raised eyebrows means "Do you understand?".' },
          { heading: 'Head Nod / Shake', detail: 'A slight nod affirms the statement, while a small head shake conveys negation.' },
        ],
        aslExample: {
          aslGloss: 'YOU LIKE WATER? (eyebrows up)',
          vietnamese: 'Do you like water?',
          english: 'Do you like water?',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Where can we look and find water?',
      correctGlossOrder: ['WATER', 'WHERE', 'CAN', 'FIND'],
      hint: 'Place the topic (WATER) first, WH-question (WHERE) or helper (CAN) next, followed by FIND.',
    },
  },

  daily: {
    pathId: 'daily',
    unitTitleVi: 'Daily Life',
    goal: 'Describe daily routines—eating, drinking, sleeping, working, and studying—using Topic-Comment structure.',
    slides: [
      {
        title: 'Topic-Comment Sentence Structure',
        badge: 'ASL Grammar',
        summary: 'ASL frequently introduces the place or subject first (Topic) with raised eyebrows, then comments on the action (Comment).',
        keyPoints: [
          { heading: 'Fronting the Location', detail: 'Example: HOME, DRINK WATER ("At home, drink water") or TABLE, CLEAN.' },
          { heading: 'Mouth & Cheek Zone', detail: 'Daily actions like FOOD, DRINK, and HOME are anchored around the mouth and cheek.' },
        ],
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'At home, drink water and eat food',
      correctGlossOrder: ['HOME', 'DRINK', 'WATER', 'FOOD'],
      hint: 'Set the place (HOME) first as Topic, then list the actions/objects (DRINK WATER FOOD).',
    },
  },

  family: {
    pathId: 'family',
    unitTitleVi: 'Family & Friends',
    goal: 'Apply the ASL facial gender-zone rule (Forehead = Male, Chin = Female) across family signs.',
    slides: [
      {
        title: 'Gender Zones on the Face',
        badge: 'ASL Golden Rule',
        summary: 'Most family and people signs in ASL follow a consistent spatial rule divided vertically across the face.',
        keyPoints: [
          { heading: 'Upper Face (Forehead) = Male', detail: 'DAD, BOY, BROTHER, UNCLE, and GRANDPA all begin at or touch the forehead.' },
          { heading: 'Lower Face (Chin) = Female', detail: 'MOM, AUNT, and GRANDMA all begin at or touch the chin.' },
        ],
        aslExample: {
          aslGloss: 'MOM DAD BROTHER LIKE',
          vietnamese: 'I like my mom, dad, and brother.',
          english: 'I like my mom, dad, and brother.',
        },
      },
    ],
    sentenceBuilderTask: {
      vietnamesePrompt: 'Mom, Dad, and Brother go home',
      correctGlossOrder: ['MOM', 'DAD', 'BROTHER', 'GO', 'HOME'],
      hint: 'List the family members (MOM DAD BROTHER) followed by the action and destination (GO HOME).',
    },
  },

  numbers: {
    pathId: 'numbers',
    unitTitleVi: 'ASL Numbers',
    goal: 'Use the right palm orientation for numbers 1–5 (palm inward) versus 6–10 (palm outward).',
    slides: [
      {
        title: 'Palm Orientation Rules for 1–10',
        badge: 'Common Beginner Trap',
        summary: 'Beginners often face their palm outward for every number. In standard ASL, palm orientation flips depending on the number range.',
        keyPoints: [
          { heading: 'Numbers 1–5: Palm Faces INWARD', detail: 'When counting 1–5, your palm faces toward yourself. Note that 3 uses Thumb + Index + Middle (not Index + Middle + Ring).' },
          { heading: 'Numbers 6–9: Palm Faces OUTWARD', detail: 'The thumb taps the pinky (6), ring (7), middle (8), and index (9) fingers.' },
          { heading: 'Number 10: Thumb Up & Shake', detail: 'Hold an A-handshape with the thumb pointing up and gently shake your wrist side to side.' },
        ],
      },
    ],
  },

  colors: {
    pathId: 'colors',
    unitTitleVi: 'ASL Colors',
    goal: 'Sign basic colors using initialized letter handshapes with a light wrist twist.',
    slides: [
      {
        title: 'Initialized Color Signs',
        badge: 'Vocabulary Pattern',
        summary: 'Many ASL color signs take the manual alphabet handshape of their first English letter and add a small wrist twist.',
        keyPoints: [
          { heading: 'B → BLUE, G → GREEN', detail: 'Hold the B or G handshape near shoulder level and twist the wrist gently twice.' },
          { heading: 'Exception: RED', detail: 'RED does not use the letter R; instead, brush your index finger downward from your lower lip.' },
        ],
      },
    ],
  },
};

const SIGN_GUIDES: Record<string, Partial<Sign>> = {
  hello: {
    parameters: {
      handshape: 'Flat open B-hand with fingers together',
      location: 'Side of forehead / temple on dominant side',
      movement: 'Move hand outward and slightly away like a salute',
      nms: 'Warm smile and direct eye contact',
    },
    commonMistake: 'Avoid making a fist or waving too low near your waist.',
    exampleSentence: { aslGloss: 'HELLO! YOU GOOD?', vietnamese: 'Hello! How are you?', english: 'Hello! How are you?' },
  },
  goodbye: {
    parameters: {
      handshape: 'Open hand with fingers relaxed together',
      location: 'In front of dominant shoulder',
      movement: 'Fold and open fingers downward twice toward palm',
    },
    commonMistake: 'Bend at the knuckles rather than swinging the whole arm.',
  },
  please: {
    parameters: {
      handshape: 'Open flat palm, fingers together',
      location: 'Center of chest',
      movement: 'Rub flat palm in a smooth circle over your chest',
      nms: 'Polite, attentive expression',
    },
    commonMistake: 'Do not close into a fist—a circular fist on the chest means SORRY.',
  },
  thankyou: {
    parameters: {
      handshape: 'Flat hand, fingers together',
      location: 'Fingertips lightly touching chin/lower lip',
      movement: 'Move hand smoothly forward and down toward the listener',
      nms: 'Slight nod and friendly expression',
    },
    commonMistake: 'Start at the chin, not the cheek (which can look like MOTHER) or forehead.',
  },
  sorry: {
    parameters: {
      handshape: 'Closed S-fist (or A-fist)',
      location: 'Center of chest',
      movement: 'Rub fist in a circular motion across your chest 1–2 times',
      nms: 'Slightly furrowed brows showing apology',
    },
    commonMistake: 'Keep fingers closed in a fist; an open palm changes the sign to PLEASE.',
  },
  yes: {
    parameters: {
      handshape: 'Closed S-fist (thumb across front of fingers)',
      location: 'Shoulder height in neutral signing space',
      movement: 'Nod the wrist up and down twice like a nodding head',
      nms: 'Slight head nod matching hand motion',
    },
    commonMistake: 'Pivot from the wrist rather than bouncing the entire forearm.',
  },
  no: {
    parameters: {
      handshape: 'Index and middle fingers extended, thumb opposite',
      location: 'Shoulder height on dominant side',
      movement: 'Snap index and middle fingertips closed onto thumb 1–2 times',
      nms: 'Subtle head shake for emphasis',
    },
    commonMistake: 'Use both index and middle fingers together, not only the index finger.',
  },
  help: {
    parameters: {
      handshape: 'Dominant A-fist (thumb up) resting on flat non-dominant palm',
      location: 'In front of chest',
      movement: 'Lift both hands upward together smoothly',
    },
    commonMistake: 'Keep the supporting bottom palm flat and facing up.',
    exampleSentence: { aslGloss: 'PLEASE HELP I', vietnamese: 'Please help me.', english: 'Please help me.' },
  },
  want: {
    parameters: {
      handshape: 'Both hands open in loose claw shapes, palms up',
      location: 'In front of chest',
      movement: 'Pull both claw hands inward toward your torso',
    },
    commonMistake: 'Pull straight toward yourself; flipping hands outward turns it into DON\'T WANT.',
  },
  need: {
    parameters: {
      handshape: 'Crooked index finger (X-handshape), other fingers closed',
      location: 'In front of chest',
      movement: 'Bend wrist downward sharply once or twice',
    },
    commonMistake: 'Keep the index finger clearly hooked like an X.',
  },
  understand: {
    parameters: {
      handshape: 'Closed S-fist flicking index finger straight up',
      location: 'Near forehead',
      movement: 'Flick index finger upward like a lightbulb turning on',
      nms: 'Nod if confirming; raise eyebrows if asking "Understand?"',
    },
    commonMistake: 'Sign near the forehead, not down at chest level.',
  },
  like: {
    parameters: {
      handshape: 'Open hand on chest, middle finger and thumb apart',
      location: 'Center of chest',
      movement: 'Pull hand forward while pinching middle finger and thumb together',
    },
    commonMistake: 'Do not confuse with LOVE (arms crossed over chest).',
    exampleSentence: { aslGloss: 'I LIKE BOOK', vietnamese: 'I like books.', english: 'I like books.' },
  },
  eat: {
    parameters: {
      handshape: 'Flat O-handshape (fingertips pinched to thumb)',
      location: 'In front of mouth',
      movement: 'Tap fingertips toward mouth once or twice',
    },
    commonMistake: 'Point fingertips toward the mouth rather than making a closed fist.',
  },
  food: {
    parameters: {
      handshape: 'Flat O-handshape (fingertips pinched together)',
      location: 'In front of mouth',
      movement: 'Tap lips lightly twice with fingertips',
    },
    commonMistake: 'Keep fingertips pinched in a flat O rather than open flat palm.',
    exampleSentence: { aslGloss: 'I BUY FOOD', vietnamese: 'I am buying food.', english: 'I am buying food.' },
  },
  drink: {
    parameters: {
      handshape: 'Curved C-handshape as if holding a cup',
      location: 'In front of mouth',
      movement: 'Tilt the C-hand upward toward your mouth once',
    },
    commonMistake: 'Keep the hand curved in a clear C-shape rather than a tight fist.',
    exampleSentence: { aslGloss: 'I DRINK WATER', vietnamese: 'I am drinking water.', english: 'I am drinking water.' },
  },
  sleep: {
    parameters: {
      handshape: 'Open 5-hand in front of face',
      location: 'Forehead down to chin',
      movement: 'Draw hand downward while closing fingertips together as eyes close',
      nms: 'Relaxed, slightly closed eyes or gentle head tilt',
    },
    commonMistake: 'Close the fingers smoothly into a pinched O as the hand lowers.',
  },
  work: {
    parameters: {
      handshape: 'Two S-fists with palms facing down',
      location: 'In front of torso',
      movement: 'Tap the base of dominant fist onto back of non-dominant wrist twice',
    },
    commonMistake: 'Tap at the wrists—clapping flat palms together means SCHOOL.',
  },
  school: {
    parameters: {
      handshape: 'Two flat hands facing each other (bottom palm up, top palm down)',
      location: 'In front of chest',
      movement: 'Clap palms gently together twice',
    },
    commonMistake: 'Keep the bottom hand steady palm-up while the top hand claps down.',
    exampleSentence: { aslGloss: 'TOMORROW I GO SCHOOL', vietnamese: 'Tomorrow I am going to school.', english: 'Tomorrow I am going to school.' },
  },
  home: {
    parameters: {
      handshape: 'Flat O-handshape (fingertips together)',
      location: 'Cheek on dominant side',
      movement: 'Touch near the corner of the mouth, then move to touch upper cheek near ear',
    },
    commonMistake: 'Tap two distinct spots (mouth then cheek); tapping the mouth twice means FOOD.',
    exampleSentence: { aslGloss: 'WE GO HOME', vietnamese: 'We are going home.', english: 'We are going home.' },
  },
  book: {
    parameters: {
      handshape: 'Two flat palms pressed together',
      location: 'In front of chest',
      movement: 'Keep pinky edges touching as a spine and open palms outward like a book',
    },
    commonMistake: 'Keep the bottom pinky edges hinged together when opening.',
    exampleSentence: { aslGloss: 'I READ BOOK', vietnamese: 'I am reading a book.', english: 'I am reading a book.' },
  },
  buy: {
    parameters: {
      handshape: 'Dominant flat O-hand resting on flat palm-up non-dominant hand',
      location: 'In front of chest/waist',
      movement: 'Lift dominant hand off the palm and sweep forward as if handing over money',
    },
    commonMistake: 'Keep the base palm flat and facing upward.',
    exampleSentence: { aslGloss: 'YOU BUY COFFEE?', vietnamese: 'Are you buying coffee?', english: 'Are you buying coffee?' },
  },
  coffee: {
    parameters: {
      handshape: 'Two S-fists stacked vertically',
      location: 'In front of chest',
      movement: 'Circle the top fist over the bottom fist twice like grinding beans',
    },
    commonMistake: 'Hold the bottom fist still and rotate only the top fist.',
  },
  come: {
    parameters: {
      handshape: 'Both index fingers extended pointing toward each other',
      location: 'In front of chest',
      movement: 'Arc both index fingers inward toward your body',
    },
    commonMistake: 'Opposite of GO: COME pulls toward yourself, while GO pushes away.',
  },
  game: {
    parameters: {
      handshape: 'Two A-fists with thumbs pointing up/inward',
      location: 'In front of chest',
      movement: 'Tap knuckles of both fists together twice',
    },
    commonMistake: 'Do not confuse with FRIEND (hooked index fingers).',
  },
  go: {
    parameters: {
      handshape: 'Both index fingers extended',
      location: 'In front of chest',
      movement: 'Arc both index fingers forward away from your body',
    },
    commonMistake: 'Move cleanly away from your torso in the direction of travel.',
  },
  i: {
    parameters: {
      handshape: 'Index finger extended, other fingers closed',
      location: 'Center of chest',
      movement: 'Point index fingertip lightly onto center of your chest',
    },
    commonMistake: 'Do not use the pinky finger (which is the alphabet letter I).',
  },
  you: {
    parameters: {
      handshape: 'Index finger extended',
      location: 'Chest level pointing forward',
      movement: 'Point index finger directly toward the listener',
    },
    commonMistake: 'Point at chest/shoulder height toward the listener, not upward.',
  },
  he: {
    parameters: {
      handshape: 'Index finger extended',
      location: 'To the left or right in signing space',
      movement: 'Point toward a neutral side spot representing a third person',
    },
    commonMistake: 'ASL third-person pointing is gender-neutral (He/She/They).',
  },
  we: {
    parameters: {
      handshape: 'Index finger extended',
      location: 'From dominant shoulder across to non-dominant shoulder',
      movement: 'Tap dominant shoulder, then arc across to tap the opposite shoulder',
    },
    commonMistake: 'Touch both shoulders in an arc rather than pointing at just one spot.',
  },
  market: {
    parameters: {
      handshape: 'Two flat hands or loose fists alternating',
      location: 'In front of chest',
      movement: 'Move hands alternately forward and back in a trading motion',
    },
    commonMistake: 'Keep the motion compact within chest space.',
  },
  morning: {
    parameters: {
      handshape: 'Non-dominant arm bent across chest; dominant hand flat palm-up',
      location: 'Non-dominant hand tucked under dominant elbow crease',
      movement: 'Raise dominant forearm upward like the sun rising above the horizon',
    },
    commonMistake: 'Remember the sun rising: the dominant arm lifts upward.',
  },
  movie: {
    parameters: {
      handshape: 'Non-dominant flat hand upright; dominant 5-hand resting across it',
      location: 'In front of chest',
      movement: 'Hold bottom hand steady and wiggle dominant hand side to side like a film reel',
    },
    commonMistake: 'Only wiggle the dominant wrist while keeping the base hand still.',
  },
  play: {
    parameters: {
      handshape: 'Both hands in Y-handshape (thumb and pinky extended)',
      location: 'Both sides in front of chest',
      movement: 'Twist both wrists back and forth playfully',
    },
    commonMistake: 'Keep thumbs and pinkies clearly extended while twisting.',
  },
  read: {
    parameters: {
      handshape: 'Non-dominant flat palm (page); dominant V-hand (eyes)',
      location: 'In front of chest',
      movement: 'Sweep V-fingertips downward across the open palm like eyes scanning lines',
    },
    commonMistake: 'Scan vertically down the open palm using two V-fingers.',
  },
  study: {
    parameters: {
      handshape: 'Non-dominant flat palm-up; dominant 5-hand',
      location: 'In front of chest',
      movement: 'Wiggle dominant fingers slightly while facing them toward the open palm',
    },
    commonMistake: 'Unlike READ (two V-fingers scanning), STUDY wiggles all five fingers toward the palm.',
  },
  today: {
    parameters: {
      handshape: 'Both hands in Y-handshape, palms facing up',
      location: 'Directly in front of chest (present space)',
      movement: 'Drop both hands lightly downward twice right in front of your torso',
    },
    commonMistake: 'Keep the motion close to your body to represent "right now / today".',
  },
  tomorrow: {
    parameters: {
      handshape: 'A-handshape (fist with thumb along side)',
      location: 'Side of cheek',
      movement: 'Touch cheek with thumb side, then arc forward into future space',
    },
    commonMistake: 'Arcing forward means TOMORROW; arcing backward over the shoulder means YESTERDAY.',
  },
  watch: {
    parameters: {
      handshape: 'Dominant V-handshape (index + middle fingers)',
      location: 'Near eyes / cheek level',
      movement: 'Aim both fingertips outward toward what you are watching',
    },
    commonMistake: 'Keep the V-hand aimed steadily at the target object.',
  },
  water: {
    parameters: {
      handshape: 'W-handshape (index, middle, and ring fingers up)',
      location: 'Side of chin',
      movement: 'Tap index finger side lightly against chin twice',
    },
    commonMistake: 'Use all 3 fingers of a W-handshape rather than a 2-finger V.',
  },
  mother: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Chin (lower female face zone)',
      movement: 'Tap thumb tip lightly against chin 1–2 times',
    },
    commonMistake: 'Chin is MOTHER; forehead is FATHER.',
  },
  father: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Forehead (upper male face zone)',
      movement: 'Tap thumb tip lightly against forehead 1–2 times',
    },
    commonMistake: 'Keep the open hand at the forehead, not lower down the face.',
  },
  baby: {
    parameters: {
      handshape: 'Forearms stacked horizontally, palms up as if cradling an infant',
      location: 'In front of chest',
      movement: 'Rock arms gently side to side',
    },
    commonMistake: 'Keep forearms relaxed with a gentle rocking rhythm.',
  },
  friend: {
    parameters: {
      handshape: 'Both index fingers bent into hooks (X-handshape)',
      location: 'In front of chest',
      movement: 'Hook index fingers together, then flip and re-hook with the other finger on top',
    },
    commonMistake: 'Hook the index fingers together rather than tapping fists (GAME).',
  },
  one: {
    parameters: {
      handshape: 'Index finger straight up, other fingers closed',
      location: 'Shoulder height, palm facing INWARD toward you',
      movement: 'Hold steady and clear',
    },
    commonMistake: 'For counting 1–5 in ASL, keep your palm facing inward.',
  },
  two: {
    parameters: {
      handshape: 'Index and middle fingers up in a V',
      location: 'Shoulder height, palm facing INWARD',
      movement: 'Hold steady with fingers separated',
    },
  },
  three: {
    parameters: {
      handshape: 'Thumb, index, and middle fingers extended',
      location: 'Shoulder height, palm facing INWARD',
      movement: 'Hold steady with all 3 digits clear',
    },
    commonMistake: 'ASL 3 uses Thumb + Index + Middle. Index + Middle + Ring is the letter W or number 6.',
  },
  five: {
    parameters: {
      handshape: 'All 5 fingers spread wide',
      location: 'Shoulder height, palm facing INWARD',
      movement: 'Hold steady',
    },
  },
  ten: {
    parameters: {
      handshape: 'A-fist with thumb pointing straight up',
      location: 'Shoulder height, palm angled sideways',
      movement: 'Shake wrist gently side to side',
    },
    commonMistake: 'Add a small side-to-side wrist shake rather than holding still.',
  },
  blue: {
    parameters: {
      handshape: 'B-handshape (4 fingers straight together, thumb across palm)',
      location: 'Shoulder height, palm facing outward',
      movement: 'Twist wrist gently back and forth twice',
    },
  },
  red: {
    parameters: {
      handshape: 'Index finger extended, other fingers closed',
      location: 'Just below lower lip',
      movement: 'Brush index fingertip downward from lower lip 1–2 times',
    },
    commonMistake: 'RED does not use the letter R; brush downward from the lips.',
  },
  green: {
    parameters: {
      handshape: 'G-handshape (index and thumb extended parallel sideways)',
      location: 'Shoulder height',
      movement: 'Twist wrist gently back and forth twice',
    },
  },
  bye: {
    parameters: {
      handshape: 'Open flat B-hand facing the listener',
      location: 'Shoulder height',
      movement: 'Fold fingers downward toward your palm smoothly twice',
      nms: 'Friendly smile and eye contact',
    },
    commonMistake: 'Bend at the knuckles rather than waving the whole elbow.',
  },
  fine: {
    parameters: {
      handshape: 'Open 5-hand, fingers spread gently',
      location: 'Center of chest',
      movement: 'Tap thumb tip cleanly onto center of chest once or twice',
      nms: 'Relaxed nod when answering "I am fine"',
    },
  },
  wake: {
    parameters: {
      handshape: 'Flat O / pinched index and thumb on both hands',
      location: 'Beside the outer corners of both eyes',
      movement: 'Pop index fingers and thumbs wide open cleanly at the same time',
      nms: 'Alert, wide-eyed expression',
    },
  },
  night: {
    parameters: {
      handshape: 'Non-dominant arm horizontal; dominant bent hand',
      location: 'In front of torso',
      movement: 'Arc bent dominant wrist downward over back of non-dominant hand',
    },
    commonMistake: 'Remember the sun setting over the horizon—opposite direction of MORNING.',
  },
  yesterday: {
    parameters: {
      handshape: 'A-handshape (fist with thumb up/along side)',
      location: 'Lower cheek moving toward ear',
      movement: 'Touch cheek with thumb tip then arc backward over shoulder',
    },
    commonMistake: 'Arc backward for YESTERDAY; arcing forward means TOMORROW.',
  },
  mom: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Chin (lower female face zone)',
      movement: 'Tap thumb tip lightly against chin twice',
    },
    commonMistake: 'Keep the open hand at the chin; touching the forehead means DAD.',
  },
  dad: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Forehead (upper male face zone)',
      movement: 'Tap thumb tip lightly against forehead twice',
    },
  },
  brother: {
    parameters: {
      handshape: 'Starts with 1-index at forehead, transitions to flat L/gun hand',
      location: 'Forehead down to neutral chest space',
      movement: 'Touch forehead then drop dominant hand beside stationary non-dominant hand',
    },
  },
  child: {
    parameters: {
      handshape: 'Flat palm facing down',
      location: 'Side of torso at child-height',
      movement: 'Pat downward gently once or twice',
    },
  },
  happy: {
    parameters: {
      handshape: 'Open flat palm(s)',
      location: 'Center of chest',
      movement: 'Brush upward off the chest repeatedly in small joyful arcs',
      nms: 'Bright smile',
    },
  },
  sad: {
    parameters: {
      handshape: 'Both open 5-hands, palms facing face',
      location: 'In front of face',
      movement: 'Slide both open hands smoothly downward together',
      nms: 'Slightly lowered head and sad brows',
    },
  },
  look: {
    parameters: {
      handshape: 'Dominant V-handshape',
      location: 'Just below eye level',
      movement: 'Turn fingertips outward toward what you are looking at',
    },
  },
  give: {
    parameters: {
      handshape: 'Flat O-handshape, palm up/inward',
      location: 'In front of chest',
      movement: 'Arc hand forward while opening slightly toward the recipient',
    },
  },
  open: {
    parameters: {
      handshape: 'Two flat B-hands edge-to-edge, palms facing out/down',
      location: 'In front of chest',
      movement: 'Pivot both hands apart outward cleanly like opening double doors',
    },
  },
  yellow: {
    parameters: {
      handshape: 'Y-handshape (thumb and pinky extended)',
      location: 'Shoulder height',
      movement: 'Twist wrist gently side to side twice',
    },
  },
  white: {
    parameters: {
      handshape: 'Open 5-hand resting flat on chest',
      location: 'Center of chest',
      movement: 'Pull hand straight forward while pinching all 5 fingertips together into a flat O',
    },
  },
  black: {
    parameters: {
      handshape: 'Index finger extended horizontally',
      location: 'Across forehead above eyebrows',
      movement: 'Slide index finger cleanly across forehead from center to temple',
    },
  },
  shirt: {
    parameters: {
      handshape: 'Thumb and index pinch',
      location: 'Near dominant shoulder/collarbone',
      movement: 'Lightly pinch and tug shirt fabric forward twice',
    },
  },
  shoe: {
    parameters: {
      handshape: 'Both S-fists facing downward',
      location: 'In front of torso',
      movement: 'Tap the inner sides of both fists together twice',
    },
  },
  store: {
    parameters: {
      handshape: 'Both flat O-hands pointing downward',
      location: 'In front of chest',
      movement: 'Pivot wrists outward twice smoothly',
    },
  },
  room: {
    parameters: {
      handshape: 'Two flat B-hands parallel',
      location: 'In front of torso',
      movement: 'Hold hands parallel to show two walls, then turn to frame the front and back walls',
    },
  },
  have: {
    parameters: {
      handshape: 'Both bent B-hands (fingertips bent inward)',
      location: 'Upper chest on both sides',
      movement: 'Tap fingertips cleanly onto chest once',
    },
  },
  can: {
    parameters: {
      handshape: 'Both S-fists, palms facing down',
      location: 'In front of waist/chest',
      movement: 'Nod both fists firmly downward together once',
    },
  },
  find: {
    parameters: {
      handshape: 'Open hand transitioning into thumb-index pinch (F-hand)',
      location: 'Lower front signing space',
      movement: 'Drop hand slightly and snap thumb and index together lifting upward',
    },
  },
  who: {
    parameters: {
      handshape: 'L-handshape with thumb resting lightly on chin',
      location: 'Chin',
      movement: 'Bend index finger downward twice',
      nms: 'Furrowed eyebrows (WH-question)',
    },
  },
  where: {
    parameters: {
      handshape: 'Index finger extended straight up',
      location: 'Shoulder height',
      movement: 'Wag index finger briskly side to side',
      nms: 'Furrowed eyebrows (WH-question)',
    },
  },
  bath: {
    parameters: {
      handshape: 'Both A-fists facing chest',
      location: 'Center of chest',
      movement: 'Rub fists up and down alternately in small washing strokes',
    },
  },
  clean: {
    parameters: {
      handshape: 'Two flat open palms',
      location: 'In front of chest',
      movement: 'Sweep dominant palm smoothly forward from wrist to fingertips of bottom palm',
    },
  },
  table: {
    parameters: {
      handshape: 'Both forearms horizontal, stacked vertically',
      location: 'In front of torso',
      movement: 'Pat dominant forearm down twice onto top of non-dominant forearm',
    },
  },
  grandma: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Chin moving forward',
      movement: 'Touch chin with thumb then bounce outward in two small arcs',
    },
  },
  grandpa: {
    parameters: {
      handshape: 'Open 5-hand',
      location: 'Forehead moving forward',
      movement: 'Touch forehead with thumb then bounce outward in two small arcs',
    },
  },
  aunt: {
    parameters: {
      handshape: 'A-handshape',
      location: 'Side of lower cheek/chin',
      movement: 'Hold near lower cheek and twist wrist gently twice',
    },
  },
  uncle: {
    parameters: {
      handshape: 'U-handshape',
      location: 'Near temple/forehead',
      movement: 'Hold near temple and twist wrist gently twice',
    },
  },
  boy: {
    parameters: {
      handshape: 'Flat C-hand closing into flat O',
      location: 'Side of forehead',
      movement: 'Pinch fingertips closed toward thumb twice as if grabbing a cap brim',
    },
  },
  brown: {
    parameters: {
      handshape: 'B-handshape (4 fingers together)',
      location: 'Side of cheek',
      movement: 'Slide index-finger edge straight down along cheek',
    },
  },
  orange: {
    parameters: {
      handshape: 'C-handshape',
      location: 'Directly in front of chin',
      movement: 'Squeeze hand twice into an S-fist as if squeezing an orange',
    },
  },
};

function buildAlphabetGuide(sign: Sign): Partial<Sign> {
  const letter = sign.title.toUpperCase();
  const isDynamic = letter === 'J' || letter === 'Z';
  const paramMap: Record<string, SignParameters> = {
    A: { handshape: 'Closed fist with thumb resting upright along the side of the index finger', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    B: { handshape: '4 fingers straight up together, thumb folded across palm', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    C: { handshape: 'Fingers and thumb curved cleanly into a C shape', location: 'Shoulder height, angled sideways', movement: 'Hold steady' },
    D: { handshape: 'Index finger straight up; other fingers curve to touch thumb forming a D', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    E: { handshape: 'All 4 fingertips curled down onto the top edge of the thumb', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    F: { handshape: 'Index finger and thumb touch (OK sign), other 3 fingers spread up', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    G: { handshape: 'Index finger and thumb extended parallel pointing sideways', location: 'Shoulder height, wrist turned sideways', movement: 'Hold steady' },
    H: { handshape: 'Index and middle fingers extended together pointing sideways', location: 'Shoulder height', movement: 'Hold steady' },
    I: { handshape: 'Pinky finger straight up, other fingers closed in a fist', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    J: { handshape: 'Start in I handshape (pinky finger up)', location: 'Shoulder height', movement: 'Trace a curved J path in the air with your pinky' },
    K: { handshape: 'Index and middle fingers in a V with thumb placed between their base', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    L: { handshape: 'Index finger straight up and thumb straight out forming an L', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    M: { handshape: 'Fold 3 fingers (index, middle, ring) over the tucked thumb', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    N: { handshape: 'Fold 2 fingers (index, middle) over the tucked thumb', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    O: { handshape: 'Curve all fingers and thumb together into a round O shape', location: 'Shoulder height, angled slightly sideways', movement: 'Hold steady' },
    P: { handshape: 'Same as K handshape, tilted downward from the wrist', location: 'Chest/shoulder height, pointing down', movement: 'Hold steady' },
    Q: { handshape: 'Same as G handshape, tilted downward from the wrist', location: 'Chest/shoulder height, pointing down', movement: 'Hold steady' },
    R: { handshape: 'Index and middle fingers extended and crossed', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    S: { handshape: 'Closed fist with thumb wrapped across the front of the fingers', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    T: { handshape: 'Fist with thumb tucked between the index and middle fingers', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    U: { handshape: 'Index and middle fingers extended straight up and pressed together', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    V: { handshape: 'Index and middle fingers extended up and spread into a V', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    W: { handshape: 'Index, middle, and ring fingers extended and spread into a W', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    X: { handshape: 'Index finger raised and bent into a hook, other fingers closed', location: 'Shoulder height, angled sideways', movement: 'Hold steady' },
    Y: { handshape: 'Thumb and pinky extended out, middle 3 fingers closed', location: 'Shoulder height, palm forward', movement: 'Hold steady' },
    Z: { handshape: 'Index finger extended', location: 'Shoulder height', movement: 'Trace a crisp Z path in the air' },
  };
  return {
    parameters: paramMap[letter] || {
      handshape: sign.description,
      location: 'Dominant shoulder height',
      movement: isDynamic ? 'Trace letter path smoothly in the air' : 'Hold handshape steady facing viewer',
    },
  };
}

export function getUnitGuide(pathId?: string): UnitGuide | null {
  if (!pathId) return null;
  return UNIT_GUIDES[pathId] || null;
}

export function enrichSign(sign: Sign): Sign {
  const id = sign.id.toLowerCase();
  const isAlphabet = id.startsWith('asl_') || sign.category === 'Alphabet';
  const preset = SIGN_GUIDES[id] || (isAlphabet ? buildAlphabetGuide(sign) : undefined);

  return {
    ...sign,
    parameters: sign.parameters || preset?.parameters,
    commonMistake: sign.commonMistake || preset?.commonMistake,
    exampleSentence: sign.exampleSentence || preset?.exampleSentence,
    aiCameraSupported:
      typeof sign.aiCameraSupported === 'boolean'
        ? sign.aiCameraSupported
        : AI_SUPPORTED_SIGN_IDS.has(id),
  };
}
