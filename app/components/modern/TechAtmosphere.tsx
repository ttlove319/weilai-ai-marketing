'use client';

import { useEffect, useRef } from 'react';

export default function TechAtmosphere() {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    let frame = 0;
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      layer.style.setProperty('--scroll-progress', String(progress));
      frame = 0;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || window.matchMedia('(pointer: coarse)').matches) return;

    let frame = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;

    const render = () => {
      frame = 0;
      currentX += (targetX - currentX) * 0.12;
      currentY += (targetY - currentY) * 0.12;
      layer.style.setProperty('--cursor-x', `${currentX}px`);
      layer.style.setProperty('--cursor-y', `${currentY}px`);
      if (Math.abs(targetX - currentX) > .2 || Math.abs(targetY - currentY) > .2) {
        frame = requestAnimationFrame(render);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      layer.dataset.active = 'true';
      if (!frame) frame = requestAnimationFrame(render);
    };
    const onPointerLeave = () => { layer.dataset.active = 'false'; };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onPointerLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <div ref={layerRef} className="tech-atmosphere" aria-hidden="true">
      <div className="reading-progress" />
      <div className="tech-grid" />
      <div className="cursor-aura" />
      <div className="cursor-reticle"><i /><i /><i /></div>
      <div className="ambient-orb ambient-orb-a" />
      <div className="ambient-orb ambient-orb-b" />
      <div className="scan-beam" />
    </div>
  );
}
