'use client';

import React, { useRef, useEffect } from 'react';

interface MusicWaveProps {
  isPlaying: boolean;
  analyser: AnalyserNode | null;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
}

const MusicWave: React.FC<MusicWaveProps> = ({ isPlaying, analyser }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const particles = useRef<Particle[]>([]);
  const dprRef = useRef<number>(1);
  const smoothedHeightsRef = useRef<Float32Array | null>(null);

  const theme = {
    primaryColor: '#00f2ff',
    secondaryColor: '#7000ff',
    backgroundColor: 'transparent'
  };

  // Initialize particles
  useEffect(() => {
    particles.current = Array.from({ length: 50 }, () => ({
      x: Math.random() * 500,
      y: Math.random() * 200,
      size: Math.random() * 1.5 + 0.5,
      speedX: (Math.random() - 0.5) * 0.2,
      speedY: (Math.random() - 0.5) * 0.2,
      alpha: Math.random(),
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        const width = rect.width || 300;
        const height = rect.height || 150;
        
        const dpr = window.devicePixelRatio || 1;
        dprRef.current = dpr;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        (canvas as any).logicalWidth = width;
        (canvas as any).logicalHeight = height;
      }
    };

    window.addEventListener('resize', resize);
    setTimeout(resize, 0);

    const drawRoundedRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
      radius: number
    ) => {
      if (height < 1) return;
      const r = Math.min(radius, width / 2, height / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + width - r, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + r);
      ctx.lineTo(x + width, y + height - r);
      ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
      ctx.lineTo(x + r, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
    };

    const render = () => {
      const width = (canvas as any).logicalWidth || canvas.width || 300;
      const height = (canvas as any).logicalHeight || canvas.height || 150;

      const bufferLength = analyser ? analyser.frequencyBinCount : 128;
      const dataArray = new Uint8Array(bufferLength);
      
      let hasSignal = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
        for(let i=0; i<dataArray.length; i++) {
            if(dataArray[i] > 0) {
                hasSignal = true;
                break;
            }
        }
      }

      // Calculate bass energy
      let bassSum = 0;
      if (hasSignal) {
          for (let i = 0; i < 8; i++) bassSum += dataArray[i] || 0;
      } else if (isPlaying) {
          bassSum = (Math.sin(Date.now() / 200) + 1) * 100 * 8;
      }
      const bassEnergy = bassSum / (8 * 255);

      ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
      if (bassEnergy > 0.8) {
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      }

      ctx.clearRect(0, 0, width, height);
      
      // Particles
      particles.current.forEach(p => {
        if (p.x > width) p.x = 0;
        if (p.x < 0) p.x = width;
        if (p.y > height) p.y = 0;
        if (p.y < 0) p.y = height;

        p.x += p.speedX * (1 + bassEnergy * 12);
        p.y += p.speedY * (1 + bassEnergy * 12);
        
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * (0.2 + bassEnergy)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      const centerX = width / 2;
      const baseline = height * 0.7;
      const displayCount = Math.floor(bufferLength * 0.6);
      const gap = 3;
      const totalWidth = width * 0.95;
      const barWidth = Math.max(2, (totalWidth / (displayCount * 2)) - gap);

      if (!smoothedHeightsRef.current || smoothedHeightsRef.current.length !== displayCount) {
        smoothedHeightsRef.current = new Float32Array(displayCount);
      }
      const smoothedHeights = smoothedHeightsRef.current;

      for (let i = 0; i < displayCount; i++) {
        let value = 0;
        
        if (hasSignal) {
          value = dataArray[i] || 0;
        } else if (isPlaying) {
          const time = Date.now() / 400;
          const noise = Math.sin(i * 0.2 + time) * 0.5 + 0.5;
          value = noise * 200 + 30;
        } else {
          value = 4;
        }
        
        const gain = 1.8;
        const rawHeight = (value / 255) * (height * 0.5) * gain;
        const targetHeight = Math.max(4, rawHeight);
        smoothedHeights[i] = smoothedHeights[i] + (targetHeight - smoothedHeights[i]) * 0.35;
        const barHeight = Math.max(4, smoothedHeights[i]);
        
        const xOffset = i * (barWidth + gap);
        
        const gradient = ctx.createLinearGradient(0, baseline, 0, baseline - barHeight);
        gradient.addColorStop(0, theme.secondaryColor);
        gradient.addColorStop(0.8, theme.primaryColor);
        gradient.addColorStop(1, '#ffffff');

        ctx.fillStyle = gradient;

        if (value > 220) {
          ctx.shadowBlur = 25;
          ctx.shadowColor = theme.primaryColor;
        } else {
          ctx.shadowBlur = 0;
        }

        const drawBar = (x: number) => {
          drawRoundedRect(ctx, x, baseline - barHeight, barWidth, barHeight, barWidth / 2);
        };

        drawBar(centerX + xOffset);
        drawBar(centerX - xOffset - barWidth);

        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.15;
        const reflectH = barHeight * 0.3;
        const reflectionGap = 4;

        const drawReflection = (x: number) => {
          drawRoundedRect(ctx, x, baseline + reflectionGap, barWidth, reflectH, barWidth / 2);
        };

        drawReflection(centerX + xOffset);
        drawReflection(centerX - xOffset - barWidth);
        ctx.globalAlpha = 1.0;
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, isPlaying]);

  return (
    <div className="absolute inset-0 pointer-events-none z-0">
      <canvas 
        ref={canvasRef} 
        className="w-full h-full block"
        style={{ mixBlendMode: 'plus-lighter' }} 
      />
    </div>
  );
};

export default MusicWave;
