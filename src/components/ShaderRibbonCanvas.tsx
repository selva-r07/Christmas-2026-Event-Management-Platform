import { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform float u_time;
uniform vec2 u_resolution;

float ribbonBand(float y, float center, float coreWidth, float haloWidth) {
  float d = abs(y - center);
  float core = smoothstep(coreWidth, 0.0, d);
  float halo = smoothstep(haloWidth, 0.0, d) * 0.42;
  return core + halo;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float x = uv.x;
  float y = uv.y;
  float t = u_time;

  // Ribbon 1 — Indigo (#6366F1)
  float y1 = 0.58
    + sin(x * 3.1 + t * 0.42 + 0.2) * 0.095
    + sin(x * 6.7 - t * 0.29 + 1.1) * 0.038;
  float b1 = ribbonBand(y, y1, 0.018, 0.085);
  vec3 c1 = vec3(0.388, 0.400, 0.945) * b1 * 0.95;

  // Ribbon 2 — Violet (#8B5CF6)
  float y2 = 0.54
    + sin(x * 2.5 - t * 0.36 + 2.1) * 0.11
    + sin(x * 5.3 + t * 0.24 + 0.4) * 0.042;
  float b2 = ribbonBand(y, y2, 0.016, 0.082);
  vec3 c2 = vec3(0.545, 0.361, 0.965) * b2 * 0.85;

  // Ribbon 3 — Cyan (#22D3EE)
  float y3 = 0.61
    + sin(x * 3.7 + t * 0.31 + 4.0) * 0.085
    + sin(x * 7.4 - t * 0.38 + 2.7) * 0.032;
  float b3 = ribbonBand(y, y3, 0.014, 0.075);
  vec3 c3 = vec3(0.133, 0.827, 0.933) * b3 * 0.78;

  // Soft atmospheric center bloom where ribbons converge
  vec2 delta = (uv - vec2(0.52, 0.57)) * vec2(1.0, 1.35);
  float centerGlow = exp(-dot(delta, delta) * 4.5) * 0.16;
  vec3 glowColor = vec3(0.388, 0.400, 0.945) * centerGlow;

  // Additive blend so overlaps brighten toward pale bloom
  vec3 sumColor = c1 + c2 + c3 + glowColor;
  float alpha = clamp(max(max(sumColor.r, sumColor.g), sumColor.b), 0.0, 1.0);

  gl_FragColor = vec4(min(sumColor, vec3(1.0)), alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function draw2DFallback(ctx: CanvasRenderingContext2D, width: number, height: number, t: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const centerGrad = ctx.createRadialGradient(
    width * 0.52,
    height * 0.43,
    0,
    width * 0.52,
    height * 0.43,
    Math.max(width, height) * 0.45
  );
  centerGrad.addColorStop(0, 'rgba(99, 102, 241, 0.18)');
  centerGrad.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, width, height);

  const ribbons = [
    {
      color: 'rgba(99, 102, 241, 0.55)',
      glowColor: 'rgba(99, 102, 241, 0.18)',
      base: 0.42,
      f1: 3.1,
      s1: 0.42,
      p1: 0.2,
      a1: 0.095,
      f2: 6.7,
      s2: -0.29,
      p2: 1.1,
      a2: 0.038,
    },
    {
      color: 'rgba(139, 92, 246, 0.5)',
      glowColor: 'rgba(139, 92, 246, 0.16)',
      base: 0.46,
      f1: 2.5,
      s1: -0.36,
      p1: 2.1,
      a1: 0.11,
      f2: 5.3,
      s2: 0.24,
      p2: 0.4,
      a2: 0.042,
    },
    {
      color: 'rgba(34, 211, 238, 0.45)',
      glowColor: 'rgba(34, 211, 238, 0.14)',
      base: 0.39,
      f1: 3.7,
      s1: 0.31,
      p1: 4.0,
      a1: 0.085,
      f2: 7.4,
      s2: -0.38,
      p2: 2.7,
      a2: 0.032,
    },
  ];

  const steps = 96;
  for (const r of ribbons) {
    const buildPath = () => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const xNorm = i / steps;
        const px = xNorm * width;
        const yNorm =
          r.base -
          Math.sin(xNorm * r.f1 + t * r.s1 + r.p1) * r.a1 -
          Math.sin(xNorm * r.f2 + t * r.s2 + r.p2) * r.a2;
        const py = yNorm * height;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    };

    buildPath();
    ctx.strokeStyle = r.glowColor;
    ctx.lineWidth = Math.max(18, height * 0.045);
    ctx.stroke();

    buildPath();
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(4, height * 0.011);
    ctx.stroke();
  }

  ctx.restore();
}

interface ShaderRibbonCanvasProps {
  reducedMotion: boolean;
}

export function ShaderRibbonCanvas({ reducedMotion }: ShaderRibbonCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let disposed = false;
    let contextLost = false;
    let isVisible = !document.hidden;
    let isIntersecting = true;
    let elapsedSec = 0;
    let lastTickMs = performance.now();

    const gl =
      (canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false }) as
        | WebGLRenderingContext
        | null) ||
      (canvas.getContext('experimental-webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      }) as WebGLRenderingContext | null);

    let program: WebGLProgram | null = null;
    let uTimeLoc: WebGLUniformLocation | null = null;
    let uResLoc: WebGLUniformLocation | null = null;
    let buffer: WebGLBuffer | null = null;

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (vs && fs) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.deleteProgram(program);
            program = null;
          }
        }
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }

      if (program) {
        gl.useProgram(program);
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const posLoc = gl.getAttribLocation(program, 'a_position');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
        uTimeLoc = gl.getUniformLocation(program, 'u_time');
        uResLoc = gl.getUniformLocation(program, 'u_resolution');
      }
    }

    const ctx2d = !gl || !program ? canvas.getContext('2d') : null;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.floor(rect.width * dpr));
      const nextH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const renderFrame = (timeSec: number) => {
      if (gl && program && !contextLost) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(uTimeLoc, timeSec);
        gl.uniform2f(uResLoc, canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        draw2DFallback(ctx2d, canvas.width, canvas.height, timeSec);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (disposed || reducedMotion || !isVisible || !isIntersecting || contextLost) {
        rafId = 0;
        return;
      }
      const deltaSec = Math.min(0.1, Math.max(0, (now - lastTickMs) * 0.001));
      lastTickMs = now;
      elapsedSec += deltaSec;
      renderFrame(elapsedSec);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (disposed || reducedMotion || !isVisible || !isIntersecting || contextLost || rafId) {
        return;
      }
      lastTickMs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    syncSize();
    if (reducedMotion) {
      renderFrame(2.4);
    } else {
      startLoop();
    }

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      if (reducedMotion) {
        renderFrame(2.4);
      }
    });
    resizeObserver.observe(canvas);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isIntersecting = entry ? entry.isIntersecting : true;
              if (isIntersecting) startLoop();
              else stopLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(canvas);

    const onVisibilityChange = () => {
      isVisible = !document.hidden;
      if (isVisible) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      stopLoop();
    };
    const onContextRestored = () => {
      contextLost = false;
      syncSize();
      if (reducedMotion) renderFrame(2.4);
      else startLoop();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (gl && program) {
        if (buffer) gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none block"
    />
  );
}
