import { useEffect, useRef, useState } from 'react';
import { motion, useSpring } from 'framer-motion';

// Only fine pointers get the custom cursor; touch devices keep the native behaviour.
export default function CustomCursor() {
  const [fine] = useState(() => typeof window !== 'undefined' && matchMedia('(pointer: fine)').matches);
  return fine ? <Cursor /> : null;
}

const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], .cursor-pointer';

function Cursor() {
  const [isHovering, setIsHovering] = useState(false);
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const visibleRef = useRef(false);

  // Smooth & zero-lag cursor physics using Motion Values
  const springConfig = { damping: 25, stiffness: 400, mass: 0.1 };
  const cursorX = useSpring(-100, springConfig);
  const cursorY = useSpring(-100, springConfig);

  useEffect(() => {
    const handleMouseMove = (e) => {
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);
      if (!visibleRef.current) { visibleRef.current = true; setIsVisible(true); }
    };

    const handleMouseOver = (e) => {
      // Selector match only: getComputedStyle on every mouseover forces style recalculation.
      setIsHovering(!!e.target.closest?.(INTERACTIVE));
    };

    const handleMouseDown = () => setIsMouseDown(true);
    const handleMouseUp = () => setIsMouseDown(false);
    const handleMouseLeave = () => { visibleRef.current = false; setIsVisible(false); };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseover', handleMouseOver);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    document.body.addEventListener('mouseleave', handleMouseLeave);

    document.body.style.cursor = 'none';

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.removeEventListener('mouseleave', handleMouseLeave);
      document.body.style.cursor = 'auto';
    };
  }, [cursorX, cursorY]);

  return (
    <>
      <motion.div
        className="fixed top-0 left-0 w-2.5 h-2.5 bg-[rgb(var(--accent))] rounded-full pointer-events-none z-[9999] shadow-[0_0_10px_rgb(var(--accent))]"
        style={{
          x: cursorX,
          y: cursorY,
          translateX: '-50%',
          translateY: '-50%',
          opacity: isVisible ? 1 : 0,
        }}
        animate={{
          scale: isMouseDown ? 0.5 : isHovering ? 0 : 1,
        }}
        transition={{ duration: 0.15 }}
      />

      <motion.div
        className="fixed top-0 left-0 rounded-full pointer-events-none z-[9998] border border-[rgb(var(--accent)/0.4)] backdrop-blur-[1px] bg-[rgb(var(--accent)/0.05)]"
        style={{
          x: cursorX,
          y: cursorY,
          translateX: '-50%',
          translateY: '-50%',
          opacity: isVisible ? 1 : 0,
        }}
        animate={{
          width: isHovering ? 48 : 32,
          height: isHovering ? 48 : 32,
          scale: isMouseDown ? 0.85 : 1,
          borderColor: isHovering ? 'rgb(var(--accent))' : 'rgb(var(--accent) / 0.4)',
          backgroundColor: isHovering ? 'rgb(var(--accent) / 0.15)' : 'rgb(var(--accent) / 0.03)',
        }}
        transition={{ type: 'spring', damping: 20, stiffness: 300, mass: 0.2 }}
      />
    </>
  );
}