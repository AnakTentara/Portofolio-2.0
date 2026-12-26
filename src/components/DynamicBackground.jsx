import React, { useEffect, useRef, useState, useMemo } from 'react';

const DynamicBackground = ({ children }) => {
  const canvasRef = useRef(null);
  const blendOverlayRef = useRef(null);
  const [devicePerformance, setDevicePerformance] = useState('high'); // high, medium, low
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  
  // Detect device performance level on mount
  useEffect(() => {
    // Simple performance detection based on device memory and CPU cores
    const detectPerformance = () => {
      // Check if navigator.deviceMemory is available (Chrome/Edge)
      const memory = navigator.deviceMemory || 4; // Default to 4GB if not available
      const cores = navigator.hardwareConcurrency || 4; // Default to 4 cores if not available
      
      if (memory >= 4 && cores >= 4) {
        return 'high';
      } else if (memory >= 2 && cores >= 2) {
        return 'medium';
      } else {
        return 'low';
      }
    };
    
    setDevicePerformance(detectPerformance());
  }, []);
  
  // Lightweight performance config
  const config = useMemo(() => {
    const configs = {
      high: { particleCount: 12, connectionDistance: 105, intervalMs: 55 },
      medium: { particleCount: 8, connectionDistance: 90, intervalMs: 70 },
      low: { particleCount: 5, connectionDistance: 80, intervalMs: 90 },
    };
    return configs[devicePerformance];
  }, [devicePerformance]);
  
  useEffect(() => {
    const handleScroll = () => {
      const sy = window.scrollY;
      if (blendOverlayRef.current) {
        blendOverlayRef.current.style.opacity = String(Math.min(1, sy / 300));
        blendOverlayRef.current.style.transform = `translateY(${Math.min(sy * 0.1, 30)}px)`;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let lastDraw = 0;

    // Set canvas dimensions
    const handleResize = () => {
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };

    window.addEventListener('resize', handleResize, { passive: true });
    handleResize();

    const particles = [];
    for (let i = 0; i < config.particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 1.4 + 0.5,
        color: `rgba(${Math.floor(Math.random() * 100)}, ${Math.floor(Math.random() * 150 + 100)}, 255, ${Math.random() * 0.35 + 0.1})`,
        speedX: Math.random() * 0.4 - 0.2,
        speedY: Math.random() * 0.4 - 0.2
      });
    }

    const distSqMax = config.connectionDistance * config.connectionDistance;

    const animate = (timestamp = 0) => {
      animationFrameId = requestAnimationFrame(animate);

      // Pause while Hero canvas is visible on screen so only ONE canvas paints at a time
      if (document.hidden || window.scrollY < window.innerHeight * 0.6 || timestamp - lastDraw < config.intervalMs) {
        return;
      }
      lastDraw = timestamp;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
        if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const op = particles[j];
          const dx = p.x - op.x;
          const dy = p.y - op.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < distSqMax) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(150, 150, 255, ${0.07 * (1 - dSq / distSqMax)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(op.x, op.y);
            ctx.stroke();
          }
        }
      }
    };

    animationFrameId = requestAnimationFrame(animate);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [config]);
  
  return (
    <div className="relative dynamic-background-content">
      <canvas 
        ref={canvasRef} 
        className="fixed top-0 left-0 w-full h-full z-[-1]"
        style={{ pointerEvents: 'none' }}
      />
      
      {/* Transition overlay between Hero and About sections - updated directly via ref */}
      <div
        ref={blendOverlayRef}
        className="fixed top-0 left-0 w-full h-full z-[-1] pointer-events-none section-blend-overlay"
        style={{
          backgroundColor: isDark ? 'rgba(6, 8, 20, 0.75)' : 'rgba(248, 250, 252, 0.75)',
          opacity: 0,
          transform: 'translateY(0px)',
          transition: 'background-color 0.5s ease'
        }}
      />
      
      {children}
    </div>
  );
};

export default DynamicBackground; 