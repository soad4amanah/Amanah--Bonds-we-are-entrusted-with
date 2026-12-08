import { type Branch } from './people.ts';
import { type Pillar } from './gratitude.ts';

export interface ConnectionPrompt {
  id: string;
  pillar: Pillar;
  circles: Branch[];
  roleHint: string;
  title: string;
  prompt: string;
  tip: string;
  reflectionStarter: string;
}

export type ChallengeTrack = 'deen' | 'dunya';

export interface PreRamadanStep {
  id: string;
  track: ChallengeTrack;
  pillar: Pillar;
  circles: Branch[];
  title: string;
  description: string;
  reflectionStarter: string;
}

export const CONNECTION_PROMPTS: readonly ConnectionPrompt[] = [
  // Remember
  {
    id: 'prompt-remember-story',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Mentors & Elders'],
    roleHint: 'Parents, Grandparents & Elders',
    title: 'Ask for a small memory',
    prompt: 'Ask an elder or parent about a favorite childhood meal, neighborhood, or season they still smile about.',
    tip: 'Jotting one detail in their care notes helps you carry the story forward next time you talk.',
    reflectionStarter: 'A story or detail I want to remember from our conversation: ',
  },
  {
    id: 'prompt-remember-follow-up',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Close Friends', 'Mentors & Elders'],
    roleHint: 'Anyone going through a milestone',
    title: 'Follow up on something they mentioned',
    prompt: 'Look at someone’s care notes and send a one-line check-in about the appointment, project, or new chapter they shared last time.',
    tip: 'Even “Thinking of you—how did it go?” shows you genuinely listened.',
    reflectionStarter: 'I am glad I remembered to ask about ',
  },
  {
    id: 'prompt-remember-promise',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Community & Neighbors'],
    roleHint: 'Neighbors, Cousins & Friends',
    title: 'Close a small open loop',
    prompt: 'Think of one tiny promise—returning a borrowed dish, sending a recipe, or sharing a link—and take two minutes to send it today.',
    tip: 'Small follow-throughs quietly build deep trust over the years.',
    reflectionStarter: 'It felt good to follow through on a small promise for ',
  },
  {
    id: 'prompt-remember-quiet-dua',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders', 'Community & Neighbors'],
    roleHint: 'Anyone in your circle',
    title: 'Hold someone quietly in mind',
    prompt: 'Pause for a calm minute to remember someone carrying a heavy season—offer a quiet du‘a or sincere wish for their ease.',
    tip: 'Care begins in the heart, even before a message is sent.',
    reflectionStarter: 'Today I paused to hold in my thoughts and prayers: ',
  },

  // Appreciate
  {
    id: 'prompt-appreciate-specific',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Family & Close Friends',
    title: 'Name one specific kindness',
    prompt: 'Tell someone one small thing they did recently—or years ago—that still makes you grateful.',
    tip: 'Specific gratitude (“thank you for always listening without rushing”) lands much deeper than a generic thanks.',
    reflectionStarter: 'Something specific I appreciate about them is ',
  },
  {
    id: 'prompt-appreciate-mentor',
    pillar: 'Appreciate',
    circles: ['Mentors & Elders'],
    roleHint: 'Mentors, Teachers & Elders',
    title: 'Share a ripple of their guidance',
    prompt: 'Send a brief note to a teacher, mentor, or elder letting them know a piece of advice or encouragement you still use.',
    tip: 'Mentors rarely hear how far their words traveled—a two-sentence update means a lot.',
    reflectionStarter: 'A lesson or encouragement from them that still guides me: ',
  },
  {
    id: 'prompt-appreciate-neighbor',
    pillar: 'Appreciate',
    circles: ['Community & Neighbors'],
    roleHint: 'Neighbors & Community',
    title: 'Thank a quiet community helper',
    prompt: 'Notice someone who keeps your street, building, or local center warm and let them know you see their effort.',
    tip: 'A warm greeting in passing or a short thank-you note is plenty.',
    reflectionStarter: 'Grateful for the quiet way they care for our community: ',
  },
  {
    id: 'prompt-appreciate-photo',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Siblings, Cousins & Friends',
    title: 'Send a photo that reminded you of them',
    prompt: 'Share a snapshot of a plant, book, meal, or place that made you think of them, with a line saying why.',
    tip: 'Zero pressure to start a long chat—just a warm window into your day.',
    reflectionStarter: 'Something today that reminded me how thankful I am for them: ',
  },

  // Reconnect
  {
    id: 'prompt-reconnect-no-pressure',
    pillar: 'Reconnect',
    circles: ['Extended Family', 'Close Friends'],
    roleHint: 'Long-distance friends & cousins',
    title: 'Send a zero-pressure hello',
    prompt: 'Try: “No need to reply right away—you crossed my mind today and I just wanted to hope you and yours are well.”',
    tip: 'Removing the pressure to reply immediately makes reconnecting easier for both of you.',
    reflectionStarter: 'Reaching back out reminded me how much I value ',
  },
  {
    id: 'prompt-reconnect-voice-note',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    roleHint: 'Parents, Siblings & Best Friends',
    title: 'Leave a 30-second voice note',
    prompt: 'Instead of typing a text, record a brief, unhurried voice note saying hello and sharing one small highlight from your week.',
    tip: 'Hearing a familiar voice carries warmth that text rarely matches.',
    reflectionStarter: 'What made it good to hear from or speak with them today: ',
  },
  {
    id: 'prompt-reconnect-walk',
    pillar: 'Reconnect',
    circles: ['Close Friends', 'Extended Family', 'Community & Neighbors'],
    roleHint: 'Nearby friends, cousins & neighbors',
    title: 'Suggest a simple tea or walk',
    prompt: 'Invite someone nearby for a low-key 20-minute walk, tea, or coffee—nothing fancy, just unhurried company.',
    tip: 'Offering two relaxed times makes it easy for busy people to say yes.',
    reflectionStarter: 'Looking forward to (or grateful for) unhurried time with ',
  },
  {
    id: 'prompt-reconnect-branch',
    pillar: 'Reconnect',
    circles: ['Extended Family'],
    roleHint: 'Aunts, Uncles & Cousins',
    title: 'Check in across a family branch',
    prompt: 'Send a warm salaam or hello to an aunt, uncle, or cousin you mostly see at larger gatherings.',
    tip: 'Checking in on an ordinary weekday keeps family ties warm all year.',
    reflectionStarter: 'Grateful for the family tie I share with ',
  },

  // Express
  {
    id: 'prompt-express-practical-help',
    pillar: 'Express',
    circles: ['Community & Neighbors', 'Immediate Family', 'Mentors & Elders'],
    roleHint: 'Neighbors & Elders',
    title: 'Offer one concrete hand',
    prompt: 'Instead of “let me know if you need anything,” offer one specific kindness—picking up groceries, sharing extra food, or a ride.',
    tip: 'Concrete offers are much easier for people to accept comfortably.',
    reflectionStarter: 'A small practical way I could show care for ',
  },
  {
    id: 'prompt-express-encouragement',
    pillar: 'Express',
    circles: ['Close Friends', 'Immediate Family', 'Extended Family'],
    roleHint: 'Anyone in a busy season',
    title: 'Send quiet encouragement',
    prompt: 'Tell someone working hard toward a goal that you’re proud of their steadiness and rooting for them.',
    tip: 'Encouragement before a big week or deadline stays with someone all day.',
    reflectionStarter: 'Something I admire about how they’ve been showing up lately: ',
  },
  {
    id: 'prompt-express-share-food',
    pillar: 'Express',
    circles: ['Immediate Family', 'Extended Family', 'Community & Neighbors'],
    roleHint: 'Neighbors & nearby family',
    title: 'Share a warm plate or treat',
    prompt: 'When you cook a pot of soup, bake, or pick up fruit, set aside a small portion to drop off for a neighbor or relative.',
    tip: 'A simple doorstep drop-off says “you are remembered” without needing a long visit.',
    reflectionStarter: 'Sharing a small hospitality gesture with ',
  },
  {
    id: 'prompt-express-care-words',
    pillar: 'Express',
    circles: ['Immediate Family', 'Close Friends', 'Mentors & Elders'],
    roleHint: 'Those closest to you',
    title: 'Say the warm thing out loud',
    prompt: 'Don’t save appreciation for special occasions—tell someone you love or respect why having them in your life matters.',
    tip: 'Two honest sentences are enough.',
    reflectionStarter: 'Why I am grateful to have them in my life: ',
  },
];

export const PRE_RAMADAN_STEPS: readonly PreRamadanStep[] = [
  // Deen — Heart, Gratitude & Kinship Care
  {
    id: 'pre-deen-elders',
    track: 'deen',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Extended Family', 'Mentors & Elders'],
    title: 'Greet a parent, elder, or relative ahead of the month',
    description: 'Reach out with a warm greeting or voice note before Ramadan arrives—ask how they are feeling and let them know they are in your thoughts.',
    reflectionStarter: 'Before Ramadan begins, I reached out to an elder or relative and felt grateful for ',
  },
  {
    id: 'pre-deen-dua',
    track: 'deen',
    pillar: 'Remember',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends'],
    title: 'Keep a quiet du‘a or gratitude list for loved ones',
    description: 'Note three people who could use ease, healing, or peace right now so you remember them sincerely in your quiet moments and prayers.',
    reflectionStarter: 'Three loved ones I want to hold in quiet du‘a and reflection ahead of Ramadan: ',
  },
  {
    id: 'pre-deen-gratitude',
    track: 'deen',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Record one sincere gratitude reflection',
    description: 'Pause to thank God—or simply sit in quiet gratitude—for someone whose steadiness carried you through the past year.',
    reflectionStarter: 'Entering this season, I am deeply thankful for ',
  },
  {
    id: 'pre-deen-soften',
    track: 'deen',
    pillar: 'Reconnect',
    circles: ['Extended Family', 'Close Friends'],
    title: 'Soften a quiet distance with kindness',
    description: 'Think of one family tie or friendship that drifted without ill will, and send a gentle, warm hello to open the door again.',
    reflectionStarter: 'Sending a gentle hello to reconnect with ',
  },
  {
    id: 'pre-deen-intention',
    track: 'deen',
    pillar: 'Express',
    circles: ['Immediate Family', 'Close Friends', 'Mentors & Elders'],
    title: 'Set a calm intention for 2–3 people to tend',
    description: 'Choose a small handful of relationships to care for thoughtfully this month—steady sincerity matters far more than doing everything at once.',
    reflectionStarter: 'My calm intention for tending my circle this month: ',
  },

  // Dunya — Practical, Everyday & Neighborly Care
  {
    id: 'pre-dunya-neighbor',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Community & Neighbors'],
    title: 'Check in on a neighbor who lives alone or carries a lot',
    description: 'Say hello in the hallway or send a quick message asking if they could use a hand with groceries, errands, or a shared warm meal.',
    reflectionStarter: 'Checking in on my neighbor reminded me that ',
  },
  {
    id: 'pre-dunya-promises',
    track: 'dunya',
    pillar: 'Remember',
    circles: ['Extended Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Clear one small lingering promise before routines shift',
    description: 'Return a borrowed item, send a promised recipe or photo, or answer a message you’ve been meaning to get back to before schedules get full.',
    reflectionStarter: 'Clearing a small promise before the month begins felt peaceful because ',
  },
  {
    id: 'pre-dunya-rhythms',
    track: 'dunya',
    pillar: 'Reconnect',
    circles: ['Immediate Family', 'Close Friends'],
    title: 'Share a realistic check-in rhythm with busy loved ones',
    description: 'Let close family or friends know when evenings or mornings are easiest to call so staying connected feels light instead of rushed.',
    reflectionStarter: 'Coordinating an easier rhythm to stay in touch with ',
  },
  {
    id: 'pre-dunya-meal',
    track: 'dunya',
    pillar: 'Appreciate',
    circles: ['Immediate Family', 'Extended Family', 'Close Friends', 'Community & Neighbors'],
    title: 'Plan one simple shared meal, tea, or walk',
    description: 'Put a relaxed visit or shared plate on the calendar ahead of time—good hospitality doesn’t need perfection, just warmth.',
    reflectionStarter: 'Looking forward to sharing simple hospitality with ',
  },
  {
    id: 'pre-dunya-community',
    track: 'dunya',
    pillar: 'Express',
    circles: ['Mentors & Elders', 'Community & Neighbors'],
    title: 'Ask a local organizer or mentor how you can help',
    description: 'Send a quick note to someone coordinating a pantry, neighborhood meal, or community effort to ask what small practical support would be useful.',
    reflectionStarter: 'Offering practical support to our community with ',
  },
];

export const PROMPTS_PROGRESS_KEY = 'amanah.promptsProgress.v1';

export interface PromptsProgress {
  completedPromptIds: string[];
  completedChallengeIds: string[];
}

interface StoredProgress {
  version: 1;
  completedPromptIds: string[];
  completedChallengeIds: string[];
}

export type ProgressLoadResult =
  | { status: 'ok'; progress: PromptsProgress }
  | { status: 'corrupt'; error: string; raw: string };

export function emptyProgress(): PromptsProgress {
  return { completedPromptIds: [], completedChallengeIds: [] };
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
    return {
      status: 'ok',
      progress: {
        completedPromptIds: [...new Set(data.completedPromptIds)],
        completedChallengeIds: [...new Set(data.completedChallengeIds)],
      },
    };
  } catch (e) {
    return { status: 'corrupt', error: e instanceof Error ? e.message : String(e), raw };
  }
}

export function savePromptsProgress(progress: PromptsProgress) {
  const data: StoredProgress = {
    version: 1,
    completedPromptIds: [...new Set(progress.completedPromptIds)],
    completedChallengeIds: [...new Set(progress.completedChallengeIds)],
  };
  const serialized = JSON.stringify(data);
  if (localStorage.getItem(PROMPTS_PROGRESS_KEY) !== serialized) {
    localStorage.setItem(PROMPTS_PROGRESS_KEY, serialized);
  }
}

export function toggleProgressId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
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
