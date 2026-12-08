import type {
  ISeenaEpisodeSource,
  ISeenaStream,
} from '@/components/seenaApi';

export const SEENA_SOURCE_NAMES: Record<ISeenaStream['source'], string> = {
  veoveo: 'Veoveo',
  vk: 'VK / CDN',
  hdvb: 'HDVB',
};

/** «Veoveo · Оригинал» — подпись источника фильма. */
export const streamSourceLabel = (stream: ISeenaStream): string =>
  `${SEENA_SOURCE_NAMES[stream.source]}${stream.label ? ` · ${stream.label}` : ''}`;

/** «Оригинал · Veoveo» — подпись озвучки серии. */
export const voiceSourceLabel = (source: ISeenaEpisodeSource): string =>
  `${source.label} · ${SEENA_SOURCE_NAMES[source.source]}`;
