
import React, { useRef, useEffect } from 'react';
import { VisualTheme } from '../types';

interface Props {
  analyser: AnalyserNode | null;
  theme: VisualTheme;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
}

const VisualizerCanvas: React.FC<Props> = ({ analyser, theme }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const particles = useRef<Particle[]>([]);

  // 初始化粒子背景
  useEffect(() => {
    particles.current = Array.from({ length: 50 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      size: Math.random() * 1.5 + 0.5,
      speedX: (Math.random() - 0.5) * 0.2,
      speedY: (Math.random() - 0.5) * 0.2,
      alpha: Math.random(),
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', resize);
    resize();

    // 通用圆角矩形绘制函数
    const drawRoundedRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
      radius: number
    ) => {
      if (height < 2) return;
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
      const bufferLength = analyser ? analyser.frequencyBinCount : 128;
      const dataArray = new Uint8Array(bufferLength);
      
      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
      }

      // 计算低音能量用于动态反馈
      let bassSum = 0;
      for (let i = 0; i < 8; i++) bassSum += dataArray[i];
      const bassEnergy = bassSum / (8 * 255);

      // 1. 背景绘制
      ctx.fillStyle = '#050505';
      ctx.globalAlpha = 0.18; // 增加拖尾感
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1.0;

      // 2. 粒子运动
      particles.current.forEach(p => {
        p.x += p.speedX * (1 + bassEnergy * 12);
        p.y += p.speedY * (1 + bassEnergy * 12);
        
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * (0.2 + bassEnergy)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. 声浪参数设置
      const centerX = canvas.width / 2;
      const baseline = canvas.height * 0.7; // 基准线设在屏幕下方 70% 处
      const displayCount = Math.floor(bufferLength * 0.6); // 忽略极高频
      const gap = 3;
      const totalWidth = canvas.width * 0.95;
      const barWidth = Math.max(2, (totalWidth / (displayCount * 2)) - gap);

      for (let i = 0; i < displayCount; i++) {
        // 增加增益让视觉效果更明显
        const gain = 1.8;
        const rawHeight = (dataArray[i] / 255) * (canvas.height * 0.5) * gain;
        const barHeight = Math.max(4, rawHeight);
        
        const xOffset = i * (barWidth + gap);
        
        // 颜色渐变：从底部到顶部的颜色变化
        const gradient = ctx.createLinearGradient(0, baseline, 0, baseline - barHeight);
        gradient.addColorStop(0, theme.secondaryColor);
        gradient.addColorStop(0.8, theme.primaryColor);
        gradient.addColorStop(1, '#ffffff'); // 顶部带点白光，增加冲击感

        ctx.fillStyle = gradient;

        // 强重音时的辉光效果
        if (dataArray[i] > 220) {
          ctx.shadowBlur = 25;
          ctx.shadowColor = theme.primaryColor;
        } else {
          ctx.shadowBlur = 0;
        }

        // 绘制向上跳动的条形（左右对称）
        const drawBar = (x: number) => {
          drawRoundedRect(ctx, x, baseline - barHeight, barWidth, barHeight, barWidth / 2);
        };

        drawBar(centerX + xOffset); // 右侧
        drawBar(centerX - xOffset - barWidth); // 左侧镜像

        // 4. 倒影（淡出效果）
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

      // 5. 屏幕震动
      if (bassEnergy > 0.8) {
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, theme]);

  return (
    <canvas 
      ref={canvasRef} 
      className="fixed inset-0 z-0 bg-[#050505]"
    />
  );
};

export default VisualizerCanvas;
