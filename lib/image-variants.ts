import manifest from './image-variants.json';

type Variant = {
  width: number;
  height: number;
  card: string;
  large?: string;
  crop?: { aspect: string; y: number; src: string };
  tiles?: { src: string; height: number }[];
};

// Only published assets with verified derivatives have entries. Other uploads
// keep using the original until their derivatives are available.
const images = new Map<string, Variant>(Object.entries(manifest));
export const imageVariant = (src: string) => images.get(src);
