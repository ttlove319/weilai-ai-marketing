export const DEFAULT_BANNER_ANIMATION_DURATION_SECONDS = 6;
export const MIN_BANNER_ANIMATION_DURATION_SECONDS = 3;
export const MAX_BANNER_ANIMATION_DURATION_SECONDS = 240;

export type HomeBannerItem = {
  id: string | number;
  image: string;
  title: string;
  subtitle?: string | null;
  link?: string | null;
  animationDuration?: number | null;
  playSound?: boolean | null;
  tagHeading?: string | null;
  tags?: string[] | null;
  tagLink?: string | null;
};
