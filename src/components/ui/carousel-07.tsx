"use client";

import * as React from "react";
import { motion, useMotionValue, useTransform, useReducedMotion, animate, type PanInfo, type MotionValue } from "motion/react";
import { Badge } from "./badge";
import "./carousel-07.css";

export interface CarouselSlide {
  id: string;
  image: React.ReactNode;
  title: string;
  description: string;
  badge: string;
}

interface CarouselConfig {
  distanceDivisor: number;
  velocityDivisor: number;
  sensitivity: number;
  xMultiplier: number;
  yMultiplier: number;
  rotationMultiplier: number;
  scaleReduction: number;
}

const getCarouselConfig = (width: number): CarouselConfig => {
  if (width < 640) return { distanceDivisor: 120, velocityDivisor: 500, sensitivity: 180, xMultiplier: 90, yMultiplier: 20, rotationMultiplier: 8, scaleReduction: 0.06 };
  if (width < 1024) return { distanceDivisor: 160, velocityDivisor: 650, sensitivity: 220, xMultiplier: 130, yMultiplier: 30, rotationMultiplier: 10, scaleReduction: 0.09 };
  return { distanceDivisor: 200, velocityDivisor: 800, sensitivity: 250, xMultiplier: 170, yMultiplier: 40, rotationMultiplier: 12, scaleReduction: 0.12 };
};

const wrap = (index: number, total: number) => ((index % total) + total) % total;

/** Carousel 07: supplied stacked-card design, adapted to real batches and scoped CSS.
 * The stage handles horizontal panning without an overlay that would block card clicks.
 */
export default function CarouselStacked({ slides, onOpen }: { slides: CarouselSlide[]; onOpen(id: string): void }) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const scrollProgress = useMotionValue(0);
  const startProgress = React.useRef(0);
  const targetProgress = React.useRef(0);
  const dragged = React.useRef(false);
  const [width, setWidth] = React.useState(320);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState("");
  const reduceMotion = useReducedMotion();
  const total = slides.length;
  const config = getCarouselConfig(width);

  React.useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setWidth(stage.getBoundingClientRect().width || 320);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, [total > 0]);

  React.useEffect(() => () => scrollProgress.stop(), [scrollProgress]);

  function settle(target: number, moveFocus = false) {
    scrollProgress.stop();
    targetProgress.current = target;
    const next = wrap(target, total);
    setActiveIndex(next);
    const announce = () => {
      if (moveFocus) stageRef.current?.querySelector<HTMLButtonElement>(`[data-slide-index="${next}"] button`)?.focus({ preventScroll: true });
      setAnnouncement(`${slides[next].title}. ${next + 1} of ${total}. ${slides[next].description}.`);
    };
    if (reduceMotion) {
      scrollProgress.set(target);
      announce();
    } else {
      animate(scrollProgress, target, { type: "spring", stiffness: 200, damping: 30, mass: 1, onComplete: announce });
    }
  }

  function pan(_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) {
    if (total < 2 || (!dragged.current && (Math.abs(info.offset.x) < 6 || Math.abs(info.offset.x) <= Math.abs(info.offset.y)))) return;
    dragged.current = true;
    if (!reduceMotion) scrollProgress.set(startProgress.current - info.offset.x / config.sensitivity);
  }

  function endPan(_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) {
    if (!dragged.current || total < 2) return;
    const shift = Math.round(-info.offset.x / config.distanceDivisor - info.velocity.x / config.velocityDivisor);
    settle(Math.round(startProgress.current) + Math.max(-3, Math.min(3, shift)));
  }

  if (!total) return null;

  return <section className="carousel07" aria-label="Batches by finish date" aria-roledescription="carousel">
    <motion.div ref={stageRef} className="carousel07-stage" data-active-index={activeIndex}
      onPointerDownCapture={() => {
        scrollProgress.stop();
        startProgress.current = scrollProgress.get();
        dragged.current = false;
      }}
      onPan={pan} onPanEnd={endPan}
      onClickCapture={(event) => {
        if (dragged.current && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); }
      }}
      onKeyDown={(event) => {
        if (total < 2 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        // Wait until the destination is visible before moving focus to it.
        settle(event.key === "Home" ? 0 : event.key === "End" ? total - 1 : targetProgress.current + (event.key === "ArrowRight" ? 1 : -1), true);
      }}>
      {slides.map((slide, index) => <Card key={slide.id} slide={slide} index={index} total={total}
        active={index === activeIndex} progress={scrollProgress} config={config}
        onOpen={(button) => {
          scrollProgress.stop();
          scrollProgress.set(index);
          targetProgress.current = index;
          setActiveIndex(index);
          button.focus({ preventScroll: true });
          onOpen(slide.id);
        }} />)}
    </motion.div>
    <p className="sr-only" role="status">{announcement}</p>
  </section>;
}

function Card({ slide, index, total, active, progress, config, onOpen }: {
  slide: CarouselSlide;
  index: number;
  total: number;
  active: boolean;
  progress: MotionValue<number>;
  config: CarouselConfig;
  onOpen(button: HTMLButtonElement): void;
}) {
  const offset = useTransform(progress, (value) => {
    let diff = (index - value) % total;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  });
  const x = useTransform(offset, (value) => value * config.xMultiplier);
  const rotate = useTransform(offset, (value) => Math.abs(value) < 0.05 ? 0 : value * config.rotationMultiplier);
  const y = useTransform(offset, (value) => Math.abs(value) < 0.05 ? 0 : Math.abs(value) * config.yMultiplier);
  const scale = useTransform(offset, (value) => Math.max(0.5, 1 - Math.abs(value) * config.scaleReduction));
  // Unlike the demo, one- and two-batch collections must keep their cards visible.
  const opacity = useTransform(offset, [-2.5, -1.5, 0, 1.5, 2.5], [0, 1, 1, 1, 0]);
  const visibility = useTransform(offset, (value) => Math.abs(value) >= 2.5 ? "hidden" : "visible");
  const zIndex = useTransform(offset, (value) => Math.round(100 - Math.abs(value) * 10));
  const shade = useTransform(offset, [-2, -0.5, 0, 0.5, 2], [0.5, 0.2, 0, 0.2, 0.5]);
  const textOpacity = useTransform(offset, [-0.5, 0, 0.5], [0, 1, 0]);

  return <motion.div className="carousel07-slide" role="group" aria-roledescription="slide"
    aria-label={`${index + 1} of ${total}`} aria-hidden={!active}
    data-slide-index={index} data-batch-id={slide.id} data-active={active}
    style={{ x, rotate, y, scale, opacity, visibility, zIndex }}>
    <button className="carousel07-card" type="button" aria-label={`Open ${slide.title}`}
      tabIndex={active ? 0 : -1} onClick={(event) => onOpen(event.currentTarget)}
      onDragStart={(event) => event.preventDefault()}>
      <span className="carousel07-image">{slide.image}</span>
      <motion.span className="carousel07-shade" style={{ opacity: shade }} />
      <span className="carousel07-gradient" />
      <Badge className="carousel07-badge">{slide.badge}</Badge>
      <motion.span className="carousel07-copy" style={{ opacity: textOpacity }}>
        <strong>{slide.title}</strong>
        <span>{slide.description}</span>
      </motion.span>
    </button>
  </motion.div>;
}
