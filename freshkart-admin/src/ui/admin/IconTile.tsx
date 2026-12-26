import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import type { ComponentType, SVGProps } from 'react';

export type TileTone = 'accent' | 'warning' | 'error' | 'info' | 'neutral';
const VARIANT = { accent: 'green', warning: 'yellow', error: 'red', info: 'blue', neutral: 'gray' } as const;
const COLOR = { accent: 'accent', warning: 'warning', error: 'error', info: 'primary', neutral: 'secondary' } as const;

/** A heroicon on a soft tinted square: the leading mark of KPI tiles, drawer headers and form sections. */
export const IconTile = ({ icon, tone = 'accent' }: { icon: ComponentType<SVGProps<SVGSVGElement>>; tone?: TileTone }) => (
  <Card variant={VARIANT[tone]} padding={1}>
    <Icon icon={icon} color={COLOR[tone]} />
  </Card>
);
