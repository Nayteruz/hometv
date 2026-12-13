import type { ISeenaVkSource } from '@/components/seenaApi';

export interface IPlyrSource {
  src: string;
  type: string;
  size: number;
}

// Качество VK/CDN уже приходит высотой кадра в пикселях.
const PREFERRED_QUALITY = '1080';

/** Качества VK/CDN в виде источников Plyr: 1080p первым, остальные как есть. */
export const toVkPlyrSources = (sources: ISeenaVkSource[]): IPlyrSource[] => {
  const preferred =
    sources.find((item) => item.quality === PREFERRED_QUALITY) ?? sources[0];
  const ordered = preferred
    ? [preferred, ...sources.filter((item) => item !== preferred)]
    : sources;

  return ordered.map((item) => ({
    src: item.url,
    type: 'video/mp4',
    size: Number(item.quality) || 0,
  }));
};
