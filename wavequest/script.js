/**
 * WaveQuest Web Controller
 * Implements high-fidelity, minimal mathematical wave animations on HTML5 Canvas.
 */

document.addEventListener('DOMContentLoaded', () => {
    
    // ----------------------------------------------------------------
    // 1. Hero Canvas: Subtle Superposition Background Waves
    // ----------------------------------------------------------------
    const heroCanvas = document.getElementById('hero-canvas');
    if (heroCanvas) {
        const ctx = heroCanvas.getContext('2d');
        let time = 0;

        function resizeHeroCanvas() {
            heroCanvas.width = heroCanvas.parentElement.clientWidth;
            heroCanvas.height = heroCanvas.parentElement.clientHeight;
        }

        resizeHeroCanvas();
        window.addEventListener('resize', resizeHeroCanvas);

        function animateHero() {
            ctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
            
            const width = heroCanvas.width;
            const height = heroCanvas.height;
            const centerY = height * 0.5;

            // Renders 2 ultra-thin, low-opacity overlapping sinusoidal paths
            const waves = [
                { amp: 35, freq: 0.002, speed: 0.015, color: 'rgba(255, 255, 255, 0.06)' },
                { amp: 20, freq: 0.004, speed: -0.02, color: 'rgba(0, 229, 255, 0.04)' }
            ];

            waves.forEach(wave => {
                ctx.beginPath();
                ctx.strokeStyle = wave.color;
                ctx.lineWidth = 1;
                
                for (let x = 0; x < width; x += 3) {
                    // Muted amplitude fade towards the edges
                    const edgeFade = Math.sin((x / width) * Math.PI);
                    const y = centerY + Math.sin(x * wave.freq + time * wave.speed) * wave.amp * edgeFade;
                    
                    if (x === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }
                ctx.stroke();
            });

            time += 1.0;
            requestAnimationFrame(animateHero);
        }

        animateHero();
    }

    // ----------------------------------------------------------------
    // 2. Showcase Canvas: Active Laboratory Oscilloscope Sweeps (Beats/Interference)
    // ----------------------------------------------------------------
    const osciCanvas = document.getElementById('oscilloscope-canvas');
    if (osciCanvas) {
        const ctx = osciCanvas.getContext('2d');
        let sweepTime = 0;

        function resizeOsciCanvas() {
            const rect = osciCanvas.getBoundingClientRect();
            osciCanvas.width = rect.width;
            osciCanvas.height = rect.height;
        }

        resizeOsciCanvas();
        window.addEventListener('resize', resizeOsciCanvas);

        function animateOscilloscope() {
            ctx.clearRect(0, 0, osciCanvas.width, osciCanvas.height);
            
            const w = osciCanvas.width;
            const h = osciCanvas.height;
            const centerY = h / 2;

            // Draw clean grid lines
            ctx.strokeStyle = '#08080a';
            ctx.lineWidth = 1;
            
            // Horizontals
            for (let y = 0; y < h; y += 30) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            // Verticals
            for (let x = 0; x < w; x += 30) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }

            // Draw Oscilloscope Sweep (Simulating beating frequencies)
            ctx.beginPath();
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 1.25;
            ctx.shadowColor = 'rgba(0, 229, 255, 0.4)';
            ctx.shadowBlur = 4;

            const padding = 20;
            const plotWidth = w - padding * 2;

            for (let px = 0; px <= plotWidth; px++) {
                const normX = px / plotWidth; // 0 to 1
                
                // Beat math model: sum of two close sine waves
                // y = A * cos((f1 - f2)/2 * x) * sin((f1 + f2)/2 * x)
                const f1 = 35.0;
                const f2 = 38.0;
                
                const xVal = normX * 4 * Math.PI;
                const envelope = Math.cos((f1 - f2) * 0.5 * xVal + sweepTime * 0.05);
                const carrier = Math.sin((f1 + f2) * 0.5 * xVal + sweepTime * 0.3);
                
                const yOffset = envelope * carrier * (h * 0.28);
                const screenX = padding + px;
                const screenY = centerY - yOffset;

                if (px === 0) {
                    ctx.moveTo(screenX, screenY);
                } else {
                    ctx.lineTo(screenX, screenY);
                }
            }
            ctx.stroke();

            // Reset shadows
            ctx.shadowBlur = 0;

            // Sweeping dot indicator on the right edge
            sweepTime += 0.1;
            requestAnimationFrame(animateOscilloscope);
        }

        animateOscilloscope();
    }

});

// The teaser video loads only when someone presses play: no sound or YouTube requests before that.
document.querySelectorAll('.yt-facade').forEach((button) => {
    button.addEventListener('click', () => {
        const id = button.dataset.yt;
        const frame = document.createElement('iframe');
        frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&rel=0&playsinline=1&modestbranding=1`;
        frame.title = 'WaveQuest teaser';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        button.replaceWith(frame);
        frame.focus();
    }, { once: true });
});
