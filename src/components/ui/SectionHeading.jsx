import Reveal from './Reveal';

export default function SectionHeading({ eyebrow, title, children }) {
  return (
    <Reveal className="section-heading">
      <p className="eyebrow mb-3">{eyebrow}</p>
      <h2 className="text-balance text-3xl font-semibold leading-[1.1] sm:text-4xl lg:text-5xl">{title}</h2>
      {children && <p className="mt-4 max-w-2xl text-pretty leading-relaxed text-muted md:text-lg">{children}</p>}
    </Reveal>
  );
}
