export const WELCOME_INTRO_PREFERENCE = 'welcome_intro_seen';

export function hasSeenWelcomeIntro(preferences: Record<string, unknown>): boolean {
  return preferences[WELCOME_INTRO_PREFERENCE] === true;
}
