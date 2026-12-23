const TAG_ALIASES: Record<string, string> = {
  'AI Coding': 'AI编程',
  AICoding: 'AI编程',
  'AI coding': 'AI编程',
  'Artificial Intelligence': '人工智能',
};

export function normalizeTag(tag: string): string {
  const trimmed = tag.trim();
  return TAG_ALIASES[trimmed] || trimmed;
}

export function getTagSearchTerms(tag: string): string[] {
  const normalized = normalizeTag(tag);
  const aliases = Object.entries(TAG_ALIASES)
    .filter(([, canonical]) => canonical === normalized)
    .map(([alias]) => alias);

  return [...new Set([normalized, ...aliases])];
}
