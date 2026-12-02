import Svg, { Polygon } from 'react-native-svg';

/** Logo do T&D (hexágono com triângulo), a mesma da web e do ícone dos apps. */
export function Logo({ size = 40, color, ink }: { size?: number; color: string; ink: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no">
      <Polygon points="50,4 93,27 93,73 50,96 7,73 7,27" fill={color} />
      <Polygon points="50,18 80,66 20,66" fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
    </Svg>
  );
}
