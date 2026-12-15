import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

// One observer for every reveal on the page; each element is released after its first appearance.
let observer;
const observe = (el) => {
  observer ??= new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.dataset.in = '';
      observer.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -60px 0px' });
  observer.observe(el);
  return () => observer.unobserve(el);
};

/** Fade-and-rise on first view. A plain CSS transition, so it runs on the compositor. */
export default function Reveal({ children, delay = 0, className, as: Tag = 'div' }) {
  const ref = useRef(null);
  useEffect(() => observe(ref.current), []);
  return (
    <Tag ref={ref} className={cn('reveal', className)} style={delay ? { '--reveal-delay': `${delay}s` } : undefined}>
      {children}
    </Tag>
  );
}
