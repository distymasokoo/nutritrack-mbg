import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, useInView } from 'motion/react';

gsap.registerPlugin(ScrollTrigger);

const QUERY = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/**
 * Lenis smooth scroll, disinkronkan dengan ticker GSAP dan ScrollTrigger.update.
 * Mati total jika pengguna memilih prefers-reduced-motion.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [reduced]);

  return <>{children}</>;
}

/**
 * Judul section: teks dipecah per kata lalu muncul kata demi kata saat di-scroll (GSAP + ScrollTrigger).
 * Hanya dipakai untuk judul section.
 */
export function AnimatedHeading({
  text,
  as: Tag = 'h2',
  className = '',
}: {
  text: string;
  as?: ElementType;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll('.split-word'), {
        yPercent: 110,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
        stagger: 0.07,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [reduced, text]);

  const words = text.split(' ');
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden align-bottom">
          <span className="split-word">{w}</span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Tag>
  );
}

/** Wadah kartu: anak-anak MotionCard muncul bergiliran (stagger) saat masuk viewport. */
export function CardGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  // Status "sudah terlihat" disimpan, supaya kartu yang baru dirender (mis. setelah filter berubah)
  // ikut beranimasi ke "show" dan tidak tertahan di opacity 0.
  const inView = useInView(ref, { once: true, amount: 0.15 });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduced ? false : 'hidden'}
      animate={reduced || inView ? 'show' : 'hidden'}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
    >
      {children}
    </motion.div>
  );
}

/** Kartu dengan animasi muncul (whileInView via CardGrid) dan hover sedikit naik + bayangan. */
export function MotionCard({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const reduced = usePrefersReducedMotion();
  return (
    <motion.div
      className={className}
      onClick={onClick}
      variants={
        reduced
          ? undefined
          : { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } } }
      }
      whileHover={reduced ? undefined : { y: -6, boxShadow: '0 18px 40px -18px rgba(11, 45, 107, 0.45)' }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
    >
      {children}
    </motion.div>
  );
}
