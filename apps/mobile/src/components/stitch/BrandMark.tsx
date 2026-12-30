import { Image, type ImageStyle, type StyleProp } from 'react-native';

export interface BrandMarkProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}

/** Kredin compass emblem used before the product wordmark. */
export function BrandMark({ size = 32, style, accessibilityLabel = 'Kredin logo' }: BrandMarkProps) {
  return (
    <Image
      source={require('../../../assets/brand-mark.png')}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    />
  );
}
