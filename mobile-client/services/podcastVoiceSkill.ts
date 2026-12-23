import { Article } from '../types';

export interface PodcastVoiceOptions {
  voiceId?: string;
  speedRatio?: number;
  pitchRatio?: number;
}

export function getPodcastVoiceOptions(article: Article): PodcastVoiceOptions {
  const length = (article.content || '').length;
  const options: PodcastVoiceOptions = {};

  if (length > 8000) {
    options.speedRatio = 1.1;
  } else if (length > 3000) {
    options.speedRatio = 1.05;
  } else {
    options.speedRatio = 1.0;
  }

  options.pitchRatio = 1.0;

  if (article.category && article.category.toLowerCase().includes('news')) {
    options.voiceId = 'zh_male_qn_sirius_bigtts';
  }

  return options;
}

