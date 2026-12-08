import type { ISeenaVkSource } from '@/components/seenaApi';

export interface IPlyrSource {
  src: string;
  type: string;
  size: number;
}

// Plyr берёт меню качества из <source size>, поэтому переводим ярлыки в высоту.
const QUALITY_SIZES: Record<string, number> = {
  '4K': 2160,
  '2K': 1440,
  QHD: 1440,
  'Full HD': 1080,
  HD: 720,
  SD: 480,
  Low: 360,
  Lowest: 240,
  Tiny: 144,
};

/** Качества VK/CDN в виде источников Plyr: Full HD первым, остальные как есть. */
export const toVkPlyrSources = (sources: ISeenaVkSource[]): IPlyrSource[] => {
  const preferred =
    sources.find((item) => item.quality === 'Full HD') ?? sources[0];
  const ordered = preferred
    ? [preferred, ...sources.filter((item) => item !== preferred)]
    : sources;

  return ordered.map((item) => ({
    src: item.url,
    type: 'video/mp4',
    size: QUALITY_SIZES[item.quality] ?? 0,
  }));
};
