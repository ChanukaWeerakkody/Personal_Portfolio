import { cn } from '@/lib/utils';

/** Solid card with a cursor-following spotlight and border glow (see `.spot` and useSpotlight). */
export default function SpotlightCard({ className, children, as: Tag = 'div', ...props }) {
  return (
    <Tag className={cn('glass spot rounded-2xl', className)} {...props}>
      {children}
    </Tag>
  );
}
