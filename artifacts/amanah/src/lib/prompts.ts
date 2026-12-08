import { isDue, isSoon, type Branch, type Person } from './people.ts';
import { type Pillar } from './gratitude.ts';

export interface ConnectionPrompt {
  id: string;
  pillar: Pillar;
  circles: Branch[];
  roleHint: string;
  title: string;
  prompt: string;
  tip: string;
  messageTemplate: string;
  reflectionStarter: string;
}

export interface RamadanAmanah {
  id: string;
  pillar: Pillar;
  circles: Branch[];
  title: string;
  prompt: string;
  tip: string;
  messageTemplate: string;
  reflectionStarter: string;
}

export type ChallengeTrack = 'deen' | 'dunya';
export type JourneyStatusFilter = 'all' | 'in_progress' | 'fulfilled';
export type JourneyMode = 'ramadan' | 'year_round';

export interface RamadanJourneyStep {
  id: string;
  track: ChallengeTrack;
  pillar: Pillar;
  circles: Branch[];
  title: string;
  description: string;
  reflectionStarter: string;
  fulfilledMessage: string;
}

export const RAMADAN_AMANAHS: readonly RamadanAmanah[] = [
  {
    id: 'amanah-elder-maghrib',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Mentors & Elders'],
    title: 'Call a parent or elder before Maghrib',
    prompt: 'Take five unhurried minutes before sunset to hear their voice, ask how their day has felt, and ask for a small Ramadan memory they still smile about.',
    tip: 'A calm five-minute call before the evening rush often means more than a long message later.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}—you crossed my mind today and I would love to hear your voice before Maghrib if you have a quiet few minutes.',
    reflectionStarter: 'Calling {{person}} this Ramadan reminded me to cherish ',
  },
  {
    id: 'amanah-share-iftar',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Extended Family', 'Immediate Family'],
    title: 'Share iftar or a warm plate with someone nearby',
    prompt: 'Set aside an extra bowl of soup, dates, or a warm dish to drop at a neighbor’s or relative’s door—simple hospitality without perfection or fuss.',
    tip: 'Even a brief doorstep drop-off tells someone they are remembered this month.',
    messageTemplate: 'Warm Ramadan greetings{{greetingName}}! I’m making extra food this evening and would love to drop a warm plate by your door—no need to host or reciprocate at all.',
    reflectionStarter: 'Sharing a warm meal with {{person}} this Ramadan made me grateful for ',
  },
  {
    id: 'amanah-quiet-dua',
    pillar: 'Remember',
    circles: ['Close Friends', 'Extended Family', 'Immediate Family'],
    title: 'Hold a loved one in quiet du‘a',
    prompt: 'Pause in a quiet moment—before breaking fast, after prayer, or in stillness—to remember someone by name and ask for their ease, peace, and well-being.',
    tip: 'Letting them know they were in your du‘a or thoughts is a gentle gift on any weekday.',
    messageTemplate: 'Thinking of you{{greetingName}} in these peaceful Ramadan days—holding you and yours in my du‘a and wishing you ease and warmth this week. No need to rush a reply.',
    reflectionStarter: 'Today I paused to hold {{person}} in quiet du‘a and gratitude for ',
  },
  {
    id: 'amanah-appreciate-mentor',
    pillar: 'Appreciate',
    circles: ['Mentors & Elders', 'Immediate Family'],
    title: 'Express sincere appreciation to a parent or mentor',
    prompt: 'Name one specific piece of guidance, patience, or steadiness they showed you that still shapes how you move through the world.',
    tip: 'Specific appreciation lands far deeper than a general thank-you.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}. I was reflecting today on how much your steadiness and guidance have meant to me—thank you for always showing up with such care.',
    reflectionStarter: 'Something specific I appreciate about {{person}} this Ramadan is ',
  },
  {
    id: 'amanah-soft-reconnect',
    pillar: 'Reconnect',
    circles: ['Extended Family', 'Close Friends'],
    title: 'Send a zero-pressure Ramadan hello',
    prompt: 'Reach out to a relative or friend you haven’t spoken with in a while with a warm, unhurried greeting that removes any guilt about the gap.',
    tip: 'Ramadan is a natural, gentle bridge for softening quiet distance.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}! It’s been a little while, and you crossed my mind warmly today. Hope this month is bringing you peace—zero pressure to reply right away.',
    reflectionStarter: 'Reaching back out to {{person}} this Ramadan reminded me how much I value ',
  },
  {
    id: 'amanah-concrete-hand',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Immediate Family', 'Mentors & Elders'],
    title: 'Offer one concrete hand this week',
    prompt: 'Instead of a vague offer, name one small, specific kindness—picking up groceries, running an errand, or helping with a chore while schedules are full.',
    tip: 'Concrete offers are much easier for someone to accept comfortably.',
    messageTemplate: 'Hope your week is going gently{{greetingName}}. I’m heading out for errands soon—can I pick up groceries, fruit, or anything else for you while I’m out?',
    reflectionStarter: 'Offering a small practical kindness to {{person}} showed me ',
  },
];

export const CONNECTION_PROMPTS: readonly ConnectionPrompt[] = [
  // Remember
  {
    id: 'prompt-remember-story',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Mentors & Elders'],
    roleHint: 'Parents, Grandparents & Elders',
    title: 'Ask for a favorite Ramadan or childhood memory',
    prompt: 'Ask a parent, grandparent, or elder about a favorite meal, evening tradition, or neighborhood memory they still smile about.',
    tip: 'Jotting one detail in their care notes helps you carry the story forward next time you talk.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}! I’d love to hear one of your favorite memories from past Ramadans or growing up whenever you have a few relaxed minutes.',
    reflectionStarter: 'A story or detail I want to remember from {{person}}: ',
  },
  {
    id: 'prompt-remember-follow-up',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Close Friends', 'Mentors & Elders'],
    roleHint: 'Anyone going through a milestone',
    title: 'Follow up on something they shared last time',
    prompt: 'Glance at their care notes and send a calm one-line check-in about the appointment, project, or new chapter they mentioned earlier.',
    tip: 'Even “Thinking of you—how did it go?” shows you genuinely listened.',
    messageTemplate: 'Thinking of you{{greetingName}}—I remembered what you shared last time and wanted to check in gently to see how things have been going for you.',
    reflectionStarter: 'I am glad I remembered to ask {{person}} about ',
  },
  {
    id: 'prompt-remember-promise',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Community & Neighbors'],
    roleHint: 'Neighbors, Cousins & Friends',
    title: 'Honor one small open promise',
    prompt: 'Think of one tiny follow-through—returning a borrowed dish, sending a recipe, or sharing a link—and close the loop peacefully today.',
    tip: 'Quiet follow-through builds deep trust over the years.',
    messageTemplate: 'Hi{{greetingName}}—I didn’t forget! Wanted to follow through on what I promised earlier and hope your week has been peaceful.',
    reflectionStarter: 'It felt peaceful to follow through on a small promise for {{person}}: ',
  },
  {
    id: 'prompt-remember-quiet-dua',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders', 'Community & Neighbors'],
    roleHint: 'Anyone in your circle',
    title: 'Hold someone in quiet du‘a or reflection',
    prompt: 'Pause before Maghrib or in a quiet evening moment to hold someone carrying a heavy season in sincere du‘a—or send a short line letting them know they’re on your heart.',
    tip: 'Care begins in the heart, even before a message is sent.',
    messageTemplate: 'Just wanted to let you know{{greetingName}} that I held you in my du‘a and thoughts today. Wishing you ease, rest, and gentle days ahead.',
    reflectionStarter: 'Today I paused to hold {{person}} in my prayers and reflections: ',
  },

  // Appreciate
  {
    id: 'prompt-appreciate-specific',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Family & Close Friends',
    title: 'Name one specific kindness they showed you',
    prompt: 'Tell someone one concrete thing they did recently—or years ago—that still makes you thankful to have them in your life.',
    tip: 'Specific gratitude (“thank you for listening without rushing”) lands much deeper than a generic thanks.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}—I was reflecting today and wanted to thank you specifically for how warmly you always show up. I don’t say it enough, and I’m really grateful for you.',
    reflectionStarter: 'Something specific I appreciate about {{person}} is ',
  },
  {
    id: 'prompt-appreciate-mentor',
    pillar: 'Appreciate',
    circles: ['Mentors & Elders'],
    roleHint: 'Mentors, Teachers & Elders',
    title: 'Share a ripple of their guidance',
    prompt: 'Send a brief note to a teacher, mentor, or elder letting them know a piece of advice or encouragement from them that you still carry.',
    tip: 'Mentors rarely hear how far their words traveled—two honest sentences mean a lot.',
    messageTemplate: 'Warm Ramadan greetings{{greetingName}}. I still carry the encouragement and wisdom you shared with me, and I wanted to thank you for the quiet difference it continues to make.',
    reflectionStarter: 'A lesson or encouragement from {{person}} that still guides me: ',
  },
  {
    id: 'prompt-appreciate-neighbor',
    pillar: 'Appreciate',
    circles: ['Community & Neighbors'],
    roleHint: 'Neighbors & Community',
    title: 'Thank a quiet neighbor or community helper',
    prompt: 'Notice someone who keeps your street, building, or local space welcoming and let them know you see their everyday care.',
    tip: 'A warm greeting in passing or a short thank-you note is plenty.',
    messageTemplate: 'Hi{{greetingName}}—just wanted to say thank you for the quiet, kind way you look out for our neighborhood. Wishing you a peaceful and restful week ahead.',
    reflectionStarter: 'Grateful for the quiet way {{person}} cares for our community: ',
  },
  {
    id: 'prompt-appreciate-photo',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Siblings, Cousins & Friends',
    title: 'Send a small photo that reminded you of them',
    prompt: 'Share a snapshot of a meal, sunset, book, or place that made you smile and think of them, with one line saying why.',
    tip: 'Zero pressure to start a long chat—just a warm window into your day.',
    messageTemplate: 'Saw this today{{greetingName}} and it immediately reminded me of you—hope your Ramadan days are treating you gently!',
    reflectionStarter: 'Something today that reminded me how thankful I am for {{person}}: ',
  },

  // Reconnect
  {
    id: 'prompt-reconnect-no-pressure',
    pillar: 'Reconnect',
    circles: ['Extended Family', 'Close Friends'],
    roleHint: 'Long-distance friends & cousins',
    title: 'Send a zero-pressure Ramadan greeting',
    prompt: 'Reach out with a warm message that makes it easy for them to receive without feeling obligated to write back right away.',
    tip: 'Removing the pressure to reply immediately makes reconnecting lighter for both of you.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}! No need to reply right away—you crossed my mind today and I just wanted to wish you and your family a peaceful, meaningful month.',
    reflectionStarter: 'Reaching back out to {{person}} reminded me how much I value ',
  },
  {
    id: 'prompt-reconnect-voice-note',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Parents, Siblings & Best Friends',
    title: 'Leave a 30-second voice note',
    prompt: 'Instead of typing, record a brief, unhurried voice note saying Ramadan Mubarak or hello and sharing one calm highlight from your week.',
    tip: 'Hearing a familiar voice carries warmth that text rarely matches.',
    messageTemplate: 'Sending you a quick voice note soon{{greetingName}}—just wanted to say Ramadan Mubarak and hear how your days have been feeling lately.',
    reflectionStarter: 'What made it good to hear from or speak with {{person}} today: ',
  },
  {
    id: 'prompt-reconnect-walk',
    pillar: 'Reconnect',
    circles: ['Close Friends', 'Extended Family', 'Community & Neighbors'],
    roleHint: 'Nearby friends, cousins & neighbors',
    title: 'Invite someone for tea, dates, or a calm walk',
    prompt: 'Suggest a low-key evening tea after iftar or a short daytime walk—nothing fancy, just unhurried company.',
    tip: 'Offering two relaxed windows makes it easy for busy people to say yes.',
    messageTemplate: 'Hi{{greetingName}}—would you be up for a simple tea after iftar or a short walk sometime this week? Completely relaxed, whatever timing feels easiest for you.',
    reflectionStarter: 'Looking forward to (or grateful for) unhurried time with {{person}}: ',
  },
  {
    id: 'prompt-reconnect-branch',
    pillar: 'Reconnect',
    circles: ['Extended Family'],
    roleHint: 'Aunts, Uncles & Cousins',
    title: 'Nurture a kinship tie across your family tree',
    prompt: 'Send a warm salaam or hello to an aunt, uncle, or cousin you mostly see at larger gatherings—keeping kinship warm on an ordinary evening.',
    tip: 'A brief weekday check-in keeps family bonds steady all year.',
    messageTemplate: 'Salaam and Ramadan Mubarak{{greetingName}}! Hoping you and everyone at home are keeping well—I wanted to check in and send warm wishes your way.',
    reflectionStarter: 'Grateful for the family tie I share with {{person}}: ',
  },

  // Express
  {
    id: 'prompt-express-practical-help',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Immediate Family', 'Mentors & Elders'],
    roleHint: 'Neighbors & Elders',
    title: 'Offer one concrete hand',
    prompt: 'Instead of “let me know if you need anything,” offer one specific kindness—picking up groceries, sharing soup, or helping with a ride.',
    tip: 'Concrete offers are much easier for people to accept comfortably.',
    messageTemplate: 'Thinking of you{{greetingName}}—I’m doing a grocery run later and would be genuinely glad to pick up a few things for you if that lightens your week.',
    reflectionStarter: 'A small practical way I showed care for {{person}}: ',
  },
  {
    id: 'prompt-express-encouragement',
    pillar: 'Express',
    circles: ['Close Friends', 'Immediate Family', 'Extended Family'],
    roleHint: 'Anyone in a busy season',
    title: 'Send quiet encouragement',
    prompt: 'Tell someone balancing work, family, or fasting in a demanding week that you see their steadiness and are rooting for them.',
    tip: 'Encouragement mid-week stays with someone all day.',
    messageTemplate: 'Just a quick note{{greetingName}} to say I’ve been admiring your steadiness lately. Wishing you calm energy and ease through everything on your plate this week.',
    reflectionStarter: 'Something I admire about how {{person}} has been showing up lately: ',
  },
  {
    id: 'prompt-express-share-food',
    pillar: 'Express',
    circles: ['Immediate Family', 'Extended Family', 'Community & Neighbors'],
    roleHint: 'Neighbors & nearby family',
    title: 'Share iftar, soup, or a sweet treat',
    prompt: 'When you cook, bake, or pick up dates or fruit, set aside a small portion to drop off for a neighbor or relative.',
    tip: 'Simple generosity needs no formal hosting—just warmth.',
    messageTemplate: 'Hi{{greetingName}}—I put together a little extra food and treats today and thought of you. Would it be alright if I dropped a small plate by your door later?',
    reflectionStarter: 'Sharing a small hospitality gesture with {{person}}: ',
  },
  {
    id: 'prompt-express-care-words',
    pillar: 'Express',
    circles: ['Immediate Family', 'Close Friends', 'Mentors & Elders'],
    roleHint: 'Those closest to you',
    title: 'Say the warm thing out loud',
    prompt: 'Don’t save appreciation for special occasions—tell someone you love or respect why having them in your life matters.',
    tip: 'Two honest sentences are enough.',
    messageTemplate: 'Ramadan Mubarak{{greetingName}}—I just wanted to say out loud how thankful I am to have you in my life. Your warmth and presence mean more to me than I usually manage to say.',
    reflectionStarter: 'Why I am grateful to have {{person}} in my life: ',
  },
];

export const RAMADAN_JOURNEY_STEPS: readonly RamadanJourneyStep[] = [
  // Deen: Heart & Kinship (7 intentions)
  {
    id: 'ramadan-deen-silat',
    track: 'deen',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family', 'Mentors & Elders'],
    title: 'Nurture a kinship tie (silat ar-rahim)',
    description: 'Call or send a warm voice note to a parent, aunt, uncle, cousin, or elder—tending family bonds with patience and gentleness.',
    reflectionStarter: 'Tending my kinship bond with {{person}} this Ramadan made me grateful for ',
    fulfilledMessage: 'Intention fulfilled—tending kinship with quiet sincerity carries lasting warmth.',
  },
  {
    id: 'ramadan-deen-dua',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    title: 'Hold loved ones in sincere du‘a at suhoor or before Maghrib',
    description: 'Keep someone by name in your quiet prayers or reflections—asking for their ease, healing, and peace without needing anything in return.',
    reflectionStarter: 'Holding {{person}} in quiet du‘a this Ramadan reminded me of ',
    fulfilledMessage: 'Intention fulfilled—remembering someone quietly in du‘a is one of the gentlest forms of care.',
  },
  {
    id: 'ramadan-deen-soften',
    track: 'deen',
    pillar: 'Reconnect',
    circles: ['Extended Family', 'Close Friends'],
    title: 'Soften a quiet distance or misunderstanding',
    description: 'Reach out to one relative or friend where time, busyness, or a small misunderstanding left a gap—opening the door with warmth and zero blame.',
    reflectionStarter: 'Softening a quiet distance with {{person}} brought me peace because ',
    fulfilledMessage: 'Intention fulfilled—one gentle greeting is often all it takes to keep a door open.',
  },
  {
    id: 'ramadan-deen-gratitude',
    track: 'deen',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Pause in heartfelt gratitude for someone placed in your life',
    description: 'Thank Allah—or simply sit in deep gratitude—for one person whose steadiness, patience, or kindness carried you this year, and let them know.',
    reflectionStarter: 'I am deeply grateful to have {{person}} in my life because ',
    fulfilledMessage: 'Intention fulfilled—naming gratitude out loud honors both the giver and the bond.',
  },
  {
    id: 'ramadan-deen-elder',
    track: 'deen',
    pillar: 'Express',
    circles: ['Mentors & Elders', 'Immediate Family', 'Extended Family'],
    title: 'Give an elder or mentor your unhurried attention',
    description: 'Set aside ten calm minutes to listen without multitasking—asking how they are feeling and letting them know their wisdom is cherished.',
    reflectionStarter: 'Listening without rushing to {{person}} taught me ',
    fulfilledMessage: 'Intention fulfilled—unhurried presence is one of the rarest gifts we can offer.',
  },
  {
    id: 'ramadan-deen-far-away',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Remember someone far away in heart and word',
    description: 'Think of a relative or friend living in another city or time zone—hold them in du‘a or gratitude and send a brief note carrying warmth across the miles.',
    reflectionStarter: 'Remembering {{person}} across the distance reminded me ',
    fulfilledMessage: 'Intention fulfilled—distance never weakens a bond that is remembered sincerely.',
  },
  {
    id: 'ramadan-deen-parent-sibling',
    track: 'deen',
    pillar: 'Appreciate',
    circles: ['Immediate Family'],
    title: 'Speak a sincere word of appreciation at home',
    description: 'Tell a parent, spouse, or sibling one specific thing you admire about their patience or care—not waiting for Eid or a special occasion.',
    reflectionStarter: 'Telling {{person}} what I appreciate about them felt meaningful because ',
    fulfilledMessage: 'Intention fulfilled—kindness spoken clearly at home softens the whole household.',
  },

  // Dunya: Everyday Care (7 intentions)
  {
    id: 'ramadan-dunya-iftar',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Close Friends', 'Extended Family'],
    title: 'Share iftar, dates, or a warm plate nearby',
    description: 'Drop off a bowl of soup, dates, fruit, or a simple home-cooked plate for a neighbor or friend—warm hospitality without overwhelm.',
    reflectionStarter: 'Sharing a simple plate with {{person}} reminded me that ',
    fulfilledMessage: 'Intention fulfilled—simple generosity warms a whole street.',
  },
  {
    id: 'ramadan-dunya-neighbor',
    track: 'dunya',
    pillar: 'Reconnect',
    circles: ['Community & Neighbors', 'Extended Family', 'Close Friends'],
    title: 'Check in on a busy or isolated neighbor or friend',
    description: 'Say hello in the hallway or send a brief, warm message to someone who lives alone or carries a heavy household or work load.',
    reflectionStarter: 'Checking in on {{person}} reminded me how meaningful small neighborly care is: ',
    fulfilledMessage: 'Intention fulfilled—noticing someone nearby makes a community feel like home.',
  },
  {
    id: 'ramadan-dunya-promise',
    track: 'dunya',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Honor one small lingering promise',
    description: 'Return a borrowed dish, share a promised recipe or photo, or answer a message you meant to get back to so the loop closes peacefully.',
    reflectionStarter: 'Closing a small open loop with {{person}} felt calm because ',
    fulfilledMessage: 'Intention fulfilled—small follow-throughs quietly strengthen trust.',
  },
  {
    id: 'ramadan-dunya-help',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Immediate Family', 'Mentors & Elders'],
    title: 'Offer one small, specific hand without overwhelm',
    description: 'Offer one concrete kindness that fits your energy—picking up groceries, sharing a ride, or helping with a small errand.',
    reflectionStarter: 'Helping {{person}} in a small practical way showed me ',
    fulfilledMessage: 'Intention fulfilled—sustainable, honest care matters more than grand gestures.',
  },
  {
    id: 'ramadan-dunya-appreciate',
    track: 'dunya',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Appreciate someone’s everyday steadiness',
    description: 'Send a clear, warm thank-you to someone who quietly keeps family routines, friendships, or local community spaces running smoothly.',
    reflectionStarter: 'I wanted {{person}} to know I notice and appreciate ',
    fulfilledMessage: 'Intention fulfilled—seeing everyday effort helps people feel truly valued.',
  },
  {
    id: 'ramadan-dunya-rhythm',
    track: 'dunya',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Close Friends'],
    title: 'Protect an unhurried rhythm for what truly matters',
    description: 'Simplify one evening errand, meal, or work habit this week so daily responsibilities leave quiet space for rest, reflection, and presence with loved ones.',
    reflectionStarter: 'Simplifying my daily rhythm gave me calmer space with {{person}} to ',
    fulfilledMessage: 'Intention fulfilled—a calmer pace turns ordinary duties into steady care.',
  },
  {
    id: 'ramadan-dunya-window',
    track: 'dunya',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Close Friends', 'Extended Family'],
    title: 'Share a realistic check-in window with busy loved ones',
    description: 'Let someone with a full schedule know two relaxed times that work for a short call or tea so staying close feels light instead of rushed.',
    reflectionStarter: 'Coordinating an easier rhythm to stay in touch with {{person}}: ',
    fulfilledMessage: 'Intention fulfilled—thoughtful timing makes staying connected effortless.',
  },
];

export const YEAR_ROUND_JOURNEY_STEPS: readonly RamadanJourneyStep[] = [
  // Heart & Principles (track: 'deen', 6 intentions grounded in core Islamic values — open & welcoming for all)
  {
    id: 'year-heart-amanah',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    title: 'Honor a relationship as an amanah (sacred trust)',
    description: 'Pause to remember someone entrusted to your care—a parent, sibling, friend, or child—and check in with steady presence rather than waiting for a crisis or holiday.',
    reflectionStarter: 'Honoring my bond with {{person}} as a trust reminded me to ',
    fulfilledMessage: 'Intention fulfilled—showing up steadily is how trust deepens over the years.',
  },
  {
    id: 'year-heart-gratitude',
    track: 'deen',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Practice sincere gratitude out loud',
    description: 'Name one specific kindness, sacrifice, or quiet strength someone shared with you and thank them directly—gratitude warms both hearts.',
    reflectionStarter: 'Thanking {{person}} specifically reminded me how grateful I am for ',
    fulfilledMessage: 'Intention fulfilled—naming gratitude clearly lets people feel truly seen.',
  },
  {
    id: 'year-heart-word',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Community & Neighbors', 'Mentors & Elders'],
    title: 'Keep your word on one small commitment',
    description: 'Close one small loop you promised—a call you meant to return, a recipe or link to send, or a borrowed item—treating reliability as a form of care.',
    reflectionStarter: 'Keeping my word with {{person}} felt grounding because ',
    fulfilledMessage: 'Intention fulfilled—quiet reliability builds lasting peace in every relationship.',
  },
  {
    id: 'year-heart-gentleness',
    track: 'deen',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    title: 'Lead with gentleness in a tender conversation',
    description: 'Reach out to someone after a busy spell or minor friction with softness, patience, and good assumptions—choosing warmth over keeping score.',
    reflectionStarter: 'Choosing gentleness with {{person}} helped me remember ',
    fulfilledMessage: 'Intention fulfilled—soft words keep doors open long after busy seasons pass.',
  },
  {
    id: 'year-heart-elders',
    track: 'deen',
    pillar: 'Express',
    circles: ['Mentors & Elders', 'Immediate Family', 'Extended Family'],
    title: 'Honor an elder, parent, or mentor with unhurried time',
    description: 'Give ten distraction-free minutes to listen to a parent, grandparent, or mentor—asking about their well-being and valuing their lived wisdom.',
    reflectionStarter: 'Spending unhurried time with {{person}} taught me ',
    fulfilledMessage: 'Intention fulfilled—unhurried attention is one of the finest ways to show respect.',
  },
  {
    id: 'year-heart-quiet-care',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Hold someone in quiet prayer, du‘a, or warm reflection',
    description: 'Take a calm moment in your day to wish someone carrying a heavy week ease, health, and peace—and optionally send a short line letting them know they crossed your mind.',
    reflectionStarter: 'Holding {{person}} in my quiet thoughts and prayers today: ',
    fulfilledMessage: 'Intention fulfilled—sincere care begins in the heart before a single word is sent.',
  },

  // Everyday Care (track: 'dunya', 6 intentions for family, neighbors, and sustainable rhythm)
  {
    id: 'year-care-neighbor',
    track: 'dunya',
    pillar: 'Reconnect',
    circles: ['Community & Neighbors', 'Extended Family'],
    title: 'Look out for a neighbor or someone nearby',
    description: 'Offer a warm greeting, check in on someone who lives alone, or share a small seasonal gesture so your street or building feels welcoming all year.',
    reflectionStarter: 'Checking in with my neighbor {{person}} reminded me that ',
    fulfilledMessage: 'Intention fulfilled—neighborly warmth turns nearby addresses into real community.',
  },
  {
    id: 'year-care-family-tie',
    track: 'dunya',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family'],
    title: 'Tend a family tie on an ordinary weekday',
    description: 'Send a brief voice note, photo, or hello to a relative you mostly see at larger gatherings—keeping kinship warm between milestones.',
    reflectionStarter: 'Connecting with {{person}} on an ordinary day reminded me how much I value ',
    fulfilledMessage: 'Intention fulfilled—ordinary weekday hellos are what keep family ties resilient.',
  },
  {
    id: 'year-care-table',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Share a simple meal, tea, or warm plate',
    description: 'Invite someone over for unhurried tea or drop off a small portion of something you cooked—simple hospitality without perfection or stress.',
    reflectionStarter: 'Sharing simple hospitality with {{person}} brought warmth because ',
    fulfilledMessage: 'Intention fulfilled—generosity needs no formality, only sincerity.',
  },
  {
    id: 'year-care-practical',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Immediate Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Offer one concrete, manageable hand',
    description: 'Instead of a vague offer, suggest one small task that fits your energy—picking up groceries, giving a ride, or sharing a helpful resource.',
    reflectionStarter: 'Helping {{person}} in a small practical way showed me ',
    fulfilledMessage: 'Intention fulfilled—honest, sustainable help is easy for loved ones to receive.',
  },
  {
    id: 'year-care-steadiness',
    track: 'dunya',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Notice and thank someone’s everyday steadiness',
    description: 'Tell a friend, partner, relative, or community helper that you see the quiet, consistent care they bring to the people around them.',
    reflectionStarter: 'Something steady I notice and appreciate about {{person}}: ',
    fulfilledMessage: 'Intention fulfilled—acknowledging quiet effort keeps generous people encouraged.',
  },
  {
    id: 'year-care-rhythm',
    track: 'dunya',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Close Friends'],
    title: 'Protect an unhurried rhythm for the people who matter',
    description: 'Clear one small distraction this week so you have calm space for a real conversation, walk, or phone call without watching the clock.',
    reflectionStarter: 'Making unhurried space for {{person}} reminded me ',
    fulfilledMessage: 'Intention fulfilled—protecting your pace protects the bonds you care about most.',
  },
];

export function getJourneySteps(mode: JourneyMode): readonly RamadanJourneyStep[] {
  return mode === 'year_round' ? YEAR_ROUND_JOURNEY_STEPS : RAMADAN_JOURNEY_STEPS;
}

export const PROMPTS_PROGRESS_KEY = 'amanah.promptsProgress.v1';

export interface PromptsProgress {
  completedPromptIds: string[];
  completedChallengeIds: string[];
  assignedPeople: Record<string, string[]>;
  stepNotes: Record<string, string>;
  journeyMode?: JourneyMode;
}

interface StoredProgress {
  version: 1;
  completedPromptIds: string[];
  completedChallengeIds: string[];
  assignedPeople?: Record<string, string | string[]>;
  stepNotes?: Record<string, string>;
  journeyMode?: JourneyMode;
}

export type ProgressLoadResult =
  | { status: 'ok'; progress: PromptsProgress }
  | { status: 'corrupt'; error: string; raw: string };

export function emptyProgress(): PromptsProgress {
  return { completedPromptIds: [], completedChallengeIds: [], assignedPeople: {}, stepNotes: {}, journeyMode: 'ramadan' };
}

export function loadPromptsProgress(): ProgressLoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PROMPTS_PROGRESS_KEY);
  } catch (e) {
    return { status: 'corrupt', error: 'Browser storage is unavailable: ' + String(e), raw: '' };
  }
  if (raw === null) return { status: 'ok', progress: emptyProgress() };
  try {
    const data = JSON.parse(raw) as StoredProgress;
    if (
      !data ||
      !Array.isArray(data.completedPromptIds) ||
      !data.completedPromptIds.every((x) => typeof x === 'string') ||
      !Array.isArray(data.completedChallengeIds) ||
      !data.completedChallengeIds.every((x) => typeof x === 'string')
    ) {
      throw new Error('Unexpected prompts progress structure');
    }
    const assignedPeople: Record<string, string[]> = {};
    if (data.assignedPeople !== undefined) {
      if (typeof data.assignedPeople !== 'object' || data.assignedPeople === null || Array.isArray(data.assignedPeople)) {
        throw new Error('Unexpected assignedPeople structure');
      }
      for (const [k, v] of Object.entries(data.assignedPeople)) {
        // Older versions stored one person ID as a string; migrate it to a one-item list.
        if (typeof v === 'string' && v.trim()) assignedPeople[k] = [v];
        else if (Array.isArray(v) && v.every((personId) => typeof personId === 'string')) {
          assignedPeople[k] = [...new Set(v.filter((personId) => personId.trim()))];
        } else if (v !== undefined) {
          throw new Error('Unexpected assigned people list');
        }
      }
    }
    const stepNotes: Record<string, string> = {};
    if (data.stepNotes !== undefined) {
      if (typeof data.stepNotes !== 'object' || data.stepNotes === null || Array.isArray(data.stepNotes)) {
        throw new Error('Unexpected stepNotes structure');
      }
      for (const [k, v] of Object.entries(data.stepNotes)) {
        if (typeof v === 'string' && v.length > 0) stepNotes[k] = v;
      }
    }
    const journeyMode: JourneyMode = data.journeyMode === 'year_round' ? 'year_round' : 'ramadan';
    return {
      status: 'ok',
      progress: {
        completedPromptIds: [...new Set(data.completedPromptIds)],
        completedChallengeIds: [...new Set(data.completedChallengeIds)],
        assignedPeople,
        stepNotes,
        journeyMode,
      },
    };
  } catch (e) {
    return { status: 'corrupt', error: e instanceof Error ? e.message : String(e), raw };
  }
}

export function savePromptsProgress(progress: PromptsProgress) {
  const cleanNotes: Record<string, string> = {};
  for (const [k, v] of Object.entries(progress.stepNotes)) {
    if (v.length > 0) cleanNotes[k] = v;
  }
  const data: StoredProgress = {
    version: 1,
    completedPromptIds: [...new Set(progress.completedPromptIds)],
    completedChallengeIds: [...new Set(progress.completedChallengeIds)],
    assignedPeople: { ...progress.assignedPeople },
    stepNotes: cleanNotes,
    journeyMode: progress.journeyMode === 'year_round' ? 'year_round' : 'ramadan',
  };
  const serialized = JSON.stringify(data);
  if (localStorage.getItem(PROMPTS_PROGRESS_KEY) !== serialized) {
    localStorage.setItem(PROMPTS_PROGRESS_KEY, serialized);
  }
}

export function toggleProgressId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

export function assignPersonToStep(
  assignedPeople: Record<string, string[]>,
  stepId: string,
  personId: string,
): Record<string, string[]> {
  const next = { ...assignedPeople };
  const current = next[stepId] ?? [];
  if (!current.includes(personId)) next[stepId] = [...current, personId];
  return next;
}

export function removePersonFromStep(
  assignedPeople: Record<string, string[]>,
  stepId: string,
  personId: string,
): Record<string, string[]> {
  const next = { ...assignedPeople };
  const remaining = (next[stepId] ?? []).filter((id) => id !== personId);
  if (remaining.length > 0) next[stepId] = remaining;
  else delete next[stepId];
  return next;
}

export function setStepNote(
  stepNotes: Record<string, string>,
  stepId: string,
  note: string,
): Record<string, string> {
  const next = { ...stepNotes };
  if (note.length > 0) {
    next[stepId] = note;
  } else {
    delete next[stepId];
  }
  return next;
}

export interface JourneyFilter {
  track?: ChallengeTrack | 'all';
  status?: JourneyStatusFilter;
}

export function filterJourneySteps(
  steps: readonly RamadanJourneyStep[],
  filter: JourneyFilter,
  completedIds: readonly string[],
): RamadanJourneyStep[] {
  return steps.filter((step) => {
    if (filter.track && filter.track !== 'all' && step.track !== filter.track) return false;
    const done = completedIds.includes(step.id);
    if (filter.status === 'fulfilled' && !done) return false;
    if (filter.status === 'in_progress' && done) return false;
    return true;
  });
}

const HONORIFIC_RE = /^(dr\.?|prof\.?|professor|imam|sheikh|shaykh|ustadh|ustadha|mr\.?|mrs\.?|ms\.?|aunt|auntie|uncle)$/i;

export function firstNameOf(person: Pick<Person, 'name'>): string {
  const trimmed = person.name.trim();
  if (!trimmed) return 'friend';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2 && HONORIFIC_RE.test(parts[0])) {
    return `${parts[0]} ${parts.length >= 3 && /^(dr\.?|prof\.?|professor|mr\.?|mrs\.?|ms\.?)$/i.test(parts[0]) ? parts[parts.length - 1] : parts[1]}`;
  }
  return parts[0] ?? trimmed;
}

export function renderMessageStarter(template: string, person?: Pick<Person, 'name'> | null): string {
  const first = person ? firstNameOf(person) : null;
  return template
    .replace(/\{\{greetingName\}\}/g, first ? ` ${first}` : '')
    .replace(/\{\{name\}\}/g, first ?? 'friend');
}

export function renderReflectionStarter(template: string, person?: Pick<Person, 'name'> | null): string {
  const label = person ? person.name.trim() : 'someone in my circle';
  return template.replace(/\{\{person\}\}/g, label);
}

export function suggestPeopleForCircles(
  people: readonly Person[],
  circles: readonly Branch[],
  limit = 3,
): Person[] {
  if (people.length === 0 || limit <= 0) return [];
  const matching = people.filter((p) => circles.includes(p.branch));
  const pool = matching.length > 0 ? matching : [...people];
  return [...pool]
    .sort((a, b) => {
      const aUrgency = isDue(a) ? 0 : isSoon(a) ? 1 : 2;
      const bUrgency = isDue(b) ? 0 : isSoon(b) ? 1 : 2;
      if (aUrgency !== bUrgency) return aUrgency - bUrgency;
      if (b.daysAgo !== a.daysAgo) return b.daysAgo - a.daysAgo;
      return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    })
    .slice(0, limit);
}

export interface RamadanAmanahPairing {
  amanah: RamadanAmanah;
  person: Person | null;
  pairKey: string;
}

export function pickRamadanAmanah(
  people: readonly Person[],
  currentPairKey?: string,
  randomFn: () => number = Math.random,
): RamadanAmanahPairing {
  const candidates: RamadanAmanahPairing[] = [];
  if (people.length > 0) {
    for (const amanah of RAMADAN_AMANAHS) {
      const suggested = suggestPeopleForCircles(people, amanah.circles, 2);
      for (const person of suggested) {
        candidates.push({ amanah, person, pairKey: `${amanah.id}::${person.id}` });
      }
    }
  } else {
    for (const amanah of RAMADAN_AMANAHS) {
      candidates.push({ amanah, person: null, pairKey: `${amanah.id}::none` });
    }
  }

  const pool = currentPairKey
    ? candidates.filter((c) => c.pairKey !== currentPairKey)
    : candidates;
  const list = pool.length > 0 ? pool : candidates;

  if (!currentPairKey && people.length > 0) {
    const dueFirst = list.filter((c) => c.person && (isDue(c.person) || isSoon(c.person)));
    if (dueFirst.length > 0) {
      const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * dueFirst.length);
      return dueFirst[idx] ?? dueFirst[0];
    }
  }

  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * list.length);
  return list[idx] ?? list[0];
}

export interface PromptFilter {
  pillar?: Pillar | 'All';
  circle?: Branch | 'All';
  query?: string;
}

export function filterPrompts(prompts: readonly ConnectionPrompt[], filter: PromptFilter): ConnectionPrompt[] {
  const q = (filter.query ?? '').trim().toLocaleLowerCase();
  return prompts.filter((item) => {
    if (filter.pillar && filter.pillar !== 'All' && item.pillar !== filter.pillar) return false;
    if (filter.circle && filter.circle !== 'All' && !item.circles.includes(filter.circle)) return false;
    if (q) {
      const hay = `${item.title} ${item.prompt} ${item.roleHint} ${item.pillar} ${item.circles.join(' ')}`.toLocaleLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function pickGentlePrompt(
  prompts: readonly ConnectionPrompt[],
  currentId?: string,
  randomFn: () => number = Math.random,
): ConnectionPrompt | null {
  if (prompts.length === 0) return null;
  if (prompts.length === 1) return prompts[0];
  const pool = currentId ? prompts.filter((p) => p.id !== currentId) : prompts;
  const list = pool.length > 0 ? pool : prompts;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * list.length);
  return list[idx] ?? list[0];
}
