(function () {
  const TOPICS = [
    { id: "all", label: "All Topics" },
    { id: "saved", label: "Saved" },
    { id: "Mobility & Balance", label: "Mobility & Balance" },
    { id: "Brain & Routines", label: "Brain & Routines" },
    { id: "Hydration & Nutrition", label: "Hydration & Nutrition" },
    { id: "Sleep & Calm", label: "Sleep & Calm" },
    { id: "Medication Habits", label: "Medication Habits" },
    { id: "Caregiver Tips", label: "Caregiver Tips" }
  ];

  const GUIDES = [
    {
      id: "steady-home-floors",
      title: "Keeping Floors and Hallways Steady at Home",
      topic: "Mobility & Balance",
      pathways: ["mobility", "general"],
      readMinutes: 3,
      summary: "Simple room-by-room checks that make everyday walking safer without rearranging your whole home.",
      sections: [
        {
          heading: "Clear the paths you walk most",
          text: "Start with the routes from your bed to the bathroom, and from your favorite chair to the kitchen. Tuck away loose cords, secure or remove small throw rugs, and keep shoes neatly to the side."
        },
        {
          heading: "Add gentle lighting for evenings",
          text: "Warm night lights along hallways and near the bathroom door help your eyes adjust quickly when you wake at night. Keep a small lamp within easy reach of your bed."
        },
        {
          heading: "Wear supportive everyday footwear",
          text: "Closed-back shoes or slippers with textured, non-slip soles help your feet feel steady on wood and tile floors."
        }
      ],
      takeaways: [
        "Walk the same three daily paths once a week to spot new clutter.",
        "Keep everyday items between waist and shoulder height.",
        "Use a sturdy handrail on stairs every single time."
      ]
    },
    {
      id: "chair-exercise-basics",
      title: "Getting Started With Chair-Supported Movement",
      topic: "Mobility & Balance",
      pathways: ["mobility", "general"],
      readMinutes: 4,
      summary: "How to choose a sturdy chair, breathe comfortably, and move at a pace that feels supportive.",
      sections: [
        {
          heading: "Pick a chair that will not roll or tip",
          text: "Use a firm dining chair or sturdy armchair placed on a non-slip surface. Avoid rolling office chairs, low sofas, or lightweight folding stools."
        },
        {
          heading: "Warm up for two quiet minutes",
          text: "Roll your shoulders slowly, lift your heels gently off the floor, and take three soft breaths in through your nose and out through your mouth before bigger movements."
        },
        {
          heading: "Listen closely to comfort cues",
          text: "Gentle stretching should feel comfortable and steady. Pause right away if you notice sharp discomfort, dizziness, or unusual shortness of breath, and speak with a healthcare professional if symptoms linger."
        }
      ],
      takeaways: [
        "Keep both feet flat and a glass of water nearby.",
        "Move smoothly instead of rushing through repetitions.",
        "Short five-minute sessions count just as much as longer ones."
      ]
    },
    {
      id: "morning-anchor-routines",
      title: "Building Calm, Familiar Daily Routines",
      topic: "Brain & Routines",
      pathways: ["cognitive", "general"],
      readMinutes: 3,
      summary: "How simple daily anchors bring calm structure to mornings, afternoons, and evenings.",
      sections: [
        {
          heading: "Pair habits with moments you already enjoy",
          text: "Instead of trying to memorize long checklists, tie one small habit to an existing anchor. Drink a glass of water after opening the curtains, or stretch gently right before lunch."
        },
        {
          heading: "Keep familiar tools in the same spot",
          text: "Placing keys, glasses, a calendar, and your water glass in one dependable place each evening lowers daily guesswork and saves energy."
        },
        {
          heading: "Use quiet visual cues",
          text: "A short written note on the kitchen table or a single Wellora check-in reminder feels calmer than loud alarms going off all day."
        }
      ],
      takeaways: [
        "Start with just one morning anchor and one evening anchor.",
        "Repeat the same gentle order each day whenever possible.",
        "Celebrate small completed steps rather than perfection."
      ]
    },
    {
      id: "gentle-memory-play",
      title: "Making Memory and Word Activities Enjoyable",
      topic: "Brain & Routines",
      pathways: ["cognitive", "general"],
      readMinutes: 3,
      summary: "Why light, low-pressure puzzles, stories, and matching games keep the mind pleasantly engaged.",
      sections: [
        {
          heading: "Keep sessions relaxed and brief",
          text: "Ten quiet minutes of word matching, photo storytelling, or simple puzzles is plenty. Enjoyable engagement matters far more than speed or high scores."
        },
        {
          heading: "Mix familiar favorites with small novelty",
          text: "Return to activities you already love, then try one gentle twist—such as naming foods that start with today's letter or sharing a favorite memory tied to a song."
        },
        {
          heading: "A note about wellness activities",
          text: "Brain games and daily routines are meant for enjoyment and healthy engagement. They are not medical tests or treatments; if you ever have concerns about memory changes, talk with a doctor or nurse."
        }
      ],
      takeaways: [
        "Choose a bright, quiet corner with minimal background noise.",
        "Invite a family member to join for conversation and laughter.",
        "Stop while the activity still feels pleasant and uplifting."
      ]
    },
    {
      id: "hydration-through-the-day",
      title: "Easy Ways to Sip More Water Every Day",
      topic: "Hydration & Nutrition",
      pathways: ["general", "cognitive", "mobility"],
      readMinutes: 3,
      summary: "Gentle habits for staying comfortably hydrated without waiting until you feel thirsty.",
      sections: [
        {
          heading: "Why thirst cues can feel quieter with age",
          text: "As we grow older, the body does not always send a strong thirst signal right away. Sipping small amounts steadily through the day feels much easier than trying to drink large glasses at night."
        },
        {
          heading: "Make water easy to reach and enjoy",
          text: "Keep a favorite lightweight cup beside your chair. Try room-temperature water, a slice of lemon or cucumber, or mild herbal tea for gentle variety."
        },
        {
          heading: "Build a daytime drinking window",
          text: "Focus most of your glasses between morning and early evening so you feel refreshed without interrupting sleep. Ask your doctor about the right daily fluid goal if you have any fluid restrictions."
        }
      ],
      takeaways: [
        "Start the morning with half a glass of water before coffee or tea.",
        "Use Wellora's Hydration Reminders for calm two-hour nudges.",
        "Count soups, herbal tea, and juicy fruits like melon toward daily fluids."
      ]
    },
    {
      id: "balanced-simple-plates",
      title: "Simple Balanced Plates With Everyday Foods",
      topic: "Hydration & Nutrition",
      pathways: ["general", "mobility"],
      readMinutes: 4,
      summary: "Practical ideas for nourishing meals that support steady energy without complicated cooking.",
      sections: [
        {
          heading: "Include a gentle source of protein at each meal",
          text: "Eggs, yogurt, beans, soft fish, tofu, or tender chicken help maintain strength and keep you feeling satisfied longer."
        },
        {
          heading: "Add color that is easy to prepare",
          text: "Frozen vegetables, soft berries, sliced bananas, and pre-washed greens are just as helpful as fresh produce and require far less chopping."
        },
        {
          heading: "Keep easy backup snacks on hand",
          text: "On low-energy days, oatmeal with milk, whole-grain toast with nut butter, or cheese with soft fruit makes a comforting, steady meal."
        }
      ],
      takeaways: [
        "Aim for three smaller meals or lighter meals plus two gentle snacks.",
        "Drink water alongside meals to support digestion.",
        "Speak with a healthcare professional or dietitian for personal dietary advice."
      ]
    },
    {
      id: "calming-evening-wind-down",
      title: "A Peaceful 20-Minute Evening Wind-Down",
      topic: "Sleep & Calm",
      pathways: ["general", "cognitive"],
      readMinutes: 3,
      summary: "Small cues that help your body and mind settle gently into restful sleep.",
      sections: [
        {
          heading: "Dim bright screens a little earlier",
          text: "Warm lamp light tells your brain that evening has arrived. Switching from bright news programs to calm music, reading, or quiet stretching makes drifting off easier."
        },
        {
          heading: "Try slow box breathing in your chair",
          text: "Breathe in softly for four counts, hold for two, and breathe out gently for five. Repeat four times to soften shoulder and jaw tension."
        },
        {
          heading: "Keep the bedroom cool and familiar",
          text: "Consistent bedtime hours, comfortable bedding, and a clear path to the bathroom help you rest more peacefully through the night."
        }
      ],
      takeaways: [
        "Enjoy caffeine earlier in the day rather than late afternoon.",
        "Step into natural morning daylight soon after waking.",
        "Write down tomorrow's one main task so your mind can let go."
      ]
    },
    {
      id: "breathing-for-calm-energy",
      title: "Gentle Breathing Breaks During a Busy Day",
      topic: "Sleep & Calm",
      pathways: ["general", "cognitive", "mobility"],
      readMinutes: 2,
      summary: "Three-minute seated breathing resets you can try whenever you feel tired or tense.",
      sections: [
        {
          heading: "Relax your shoulders first",
          text: "Rest both hands lightly on your lap, soften your jaw, and let your shoulders drop away from your ears."
        },
        {
          heading: "Lengthen the exhale slightly",
          text: "A longer, gentle exhale helps your body settle. Try counting softly: in for three, out for five. Never force the breath or hold until uncomfortable."
        }
      ],
      takeaways: [
        "Use breathing breaks before meals or after gentle walks.",
        "Stop and return to normal breathing if you ever feel lightheaded.",
        "Even three slow breaths can shift the pace of your afternoon."
      ]
    },
    {
      id: "safe-medication-routine",
      title: "Keeping a Calm, Organized Medication List",
      topic: "Medication Habits",
      pathways: ["general", "cognitive", "mobility"],
      readMinutes: 3,
      summary: "Practical organizational tips for keeping track of daily schedules and preparing questions for your pharmacist.",
      sections: [
        {
          heading: "Use one simple weekly organizer",
          text: "Refilling a labeled organizer once a week at a quiet table makes it much easier to see at a glance whether a scheduled time has already passed."
        },
        {
          heading: "Keep your written list up to date",
          text: "Store a clear list of every prescription, over-the-counter vitamin, and supplement in your wallet or on the fridge for appointments and emergencies."
        },
        {
          heading: "Always check changes with your care team",
          text: "Reminder tools like Wellora help you stay organized, but never change dosages or stop a medication without guidance from your doctor or pharmacist."
        }
      ],
      takeaways: [
        "Pair reminders with regular habits like breakfast or brushing teeth.",
        "Bring your full medication bag or list to annual check-ups.",
        "Store medications safely out of direct heat and dampness."
      ]
    },
    {
      id: "caregiver-partnership-tips",
      title: "Supporting a Loved One While Respecting Independence",
      topic: "Caregiver Tips",
      pathways: ["cognitive", "mobility", "general"],
      readMinutes: 4,
      summary: "Warm communication habits for family members and caregivers using Wellora together.",
      sections: [
        {
          heading: "Offer simple choices instead of long lists",
          text: "Asking 'Would you prefer a short seated stretch or a word game?' feels respectful and easier to answer than open-ended plans."
        },
        {
          heading: "Focus on pacing and comfort together",
          text: "Sitting side by side during breathing breaks, drinking water together, or reading a guide aloud turns wellness into shared time rather than a chore."
        },
        {
          heading: "Protect privacy and personal boundaries",
          text: "Only share wellness details that your loved one agrees to share. Wellora's camera tracker runs only on the device and never records or uploads video."
        }
      ],
      takeaways: [
        "Praise effort and comfort, not numbers or streaks.",
        "Schedule short rests for yourself as a caregiver too.",
        "Keep emergency contacts and clinic numbers easy to find."
      ]
    },
    {
      id: "posture-and-standing-tall",
      title: "Comfortable Posture for Easier Breathing and Balance",
      topic: "Mobility & Balance",
      pathways: ["mobility", "general"],
      readMinutes: 3,
      summary: "Gentle posture check-ins you can practice seated or standing beside a sturdy counter.",
      sections: [
        {
          heading: "Think tall, not stiff",
          text: "Imagine a soft string gently lifting the top of your head while your shoulders stay relaxed and wide. Good posture should feel open and easy, never rigid."
        },
        {
          heading: "Check alignment in short bursts",
          text: "Try a 30-second posture check before standing up from a chair or when opening Wellora's 9:16 AI Camera Tracker for Posture Check mode."
        }
      ],
      takeaways: [
        "Keep your chin level rather than looking down at the floor.",
        "Shift weight gently from side to side to feel balanced over both feet.",
        "Stand tall after every 30 minutes of sitting if safe for you."
      ]
    },
    {
      id: "understanding-pwa-reminders",
      title: "How Wellora Hydration and Daily Reminders Work",
      topic: "Caregiver Tips",
      pathways: ["general", "cognitive", "mobility"],
      readMinutes: 2,
      summary: "Quick guide to turning on calm alerts on Android, iPhone, iPad, and desktop browsers.",
      sections: [
        {
          heading: "Android and desktop computers",
          text: "Visit the Reminders page, allow browser notifications, and turn on Push Alerts. Alerts can arrive even when the Wellora tab is closed."
        },
        {
          heading: "iPhone and iPad (iOS 16.4 or newer)",
          text: "Apple only delivers closed-app web notifications after you add Wellora to your Home Screen: tap Share in Safari, choose Add to Home Screen, then open Wellora from that icon and enable Push Alerts."
        }
      ],
      takeaways: [
        "In-app reminder banners also appear automatically whenever Wellora is open.",
        "Set your waking window so reminders stay quiet at night.",
        "You can pause or turn off alerts anytime on the Reminders page."
      ]
    }
  ];

  window.WelloraLibrary = {
    TOPICS: TOPICS,
    GUIDES: GUIDES,
    getById: function (id) {
      return GUIDES.find(function (g) { return g.id === id; }) || null;
    }
  };
})();
