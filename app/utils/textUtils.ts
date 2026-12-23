export const cleanTextForSpeech = (text: string): string => {
  // Remove emojis
  const noEmoji = text.replace(/[\u{1F600}-\u{1F6FF}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F018}-\u{1F0F5}\u{1F200}-\u{1F270}]/gu, '');
  
  // Remove punctuation (both Chinese and English)
  // Keep spaces to separate words, but remove other punctuation
  const noPunctuation = noEmoji.replace(/[!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~，。！？、；：“”‘’（）【】《》]/g, ' ');
  
  // Collapse multiple spaces into one and trim
  return noPunctuation.replace(/\s+/g, ' ').trim();
};

export const cleanMarkdownForTTS = (text: string): string => {
  if (!text) return '';

  // 1. Remove emojis (Basic range + extended)
  let cleaned = text.replace(/[\u{1F600}-\u{1F6FF}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F018}-\u{1F0F5}\u{1F200}-\u{1F270}]/gu, '');

  // 2. Remove Markdown
  // Bold/Italic
  cleaned = cleaned.replace(/(\*\*|__)(.*?)\1/g, '$2');
  cleaned = cleaned.replace(/(\*|_)(.*?)\1/g, '$2');
  // Links [text](url) -> text
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  // Images ![alt](url) -> '' (or alt text?) -> usually skip images for TTS or just read alt? User probably wants clean text. Let's skip images or just read alt.
  // The regex above matches images too if we don't handle ! separately.
  // ![alt](url) matches [alt](url) part with the previous regex if not careful.
  // Better:
  cleaned = cleaned.replace(/!\[([^\]]*)\]\([^)]+\)/g, ''); // Remove images completely
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); // Keep link text
  
  // Headers #
  cleaned = cleaned.replace(/^#+\s+/gm, '');
  
  // Code blocks ```...```
  cleaned = cleaned.replace(/```[\s\S]*?```/g, ''); // Remove code blocks entirely? Or read code?
  // Usually reading code is annoying. Let's remove code blocks or replace with "代码块".
  // User said "washing", implies simplified text.
  
  // Inline code `...`
  cleaned = cleaned.replace(/`([^`]+)`/g, '$1');

  // Blockquotes >
  cleaned = cleaned.replace(/^\s*>\s+/gm, '');
  
  // Lists * or - or 1.
  cleaned = cleaned.replace(/^\s*[-*+]\s+/gm, '');
  cleaned = cleaned.replace(/^\s*\d+\.\s+/gm, '');

  // 3. Collapse whitespace but preserve some structure if needed? TTS usually ignores newlines.
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return cleaned;
};

export const stripHtml = (html: string | null | undefined): string => {
  if (!html) return '';
  return html.replace(/<[^>]*>?/gm, '').trim();
};

export const decodeHtmlEntities = (text: string | null | undefined): string => {
  if (!text) return '';

  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };

  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code: string) => {
    if (!code) return m;
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      const num = parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      if (!Number.isFinite(num)) return m;
      try {
        return String.fromCodePoint(num);
      } catch {
        return m;
      }
    }
    return Object.prototype.hasOwnProperty.call(named, code) ? named[code] : m;
  });
};

export const richTextToPlainText = (input: string | null | undefined): string => {
  if (!input) return '';

  const decoded = decodeHtmlEntities(input);
  const withoutTags = decoded
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|ol|ul|blockquote|pre|code)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/<[^>]*$/g, ' ');

  return withoutTags.replace(/\s+/g, ' ').trim();
};
