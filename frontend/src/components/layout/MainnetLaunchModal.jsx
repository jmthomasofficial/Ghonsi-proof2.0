'use client';
import { useEffect, useState, useRef } from 'react';

const STORAGE_KEY = 'ghonsi_mainnet_seen';
const MAX_SHOWS = 2;

// ─── Confetti particle config ────────────────────────────────────────────────
const COLORS = ['#C19A4A', '#e8c97a', '#ffffff', '#f4d589', '#a07835', '#ffedb0'];
const TOTAL = 110;

function randomBetween(a, b) {
    return a + Math.random() * (b - a);
}

function makeParticle(i) {
    // All particles burst from the cone tip — bottom-left-ish of canvas
    return {
        id: i,
        x: 0,           // will be set relative to cone
        y: 0,
        vx: randomBetween(1.5, 6.5),
        vy: randomBetween(-9, -3),
        rotation: randomBetween(0, 360),
        rotationSpeed: randomBetween(-8, 8),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: randomBetween(5, 11),
        shape: Math.random() > 0.4 ? 'rect' : 'circle',
        opacity: 1,
        delay: randomBetween(0, 180), // ms delay so they don't all fire simultaneously
        born: false,
    };
}

export default function MainnetLaunchModal() {
    const [show, setShow] = useState(false);
    const [visible, setVisible] = useState(false); // for entrance animation
    const canvasRef = useRef(null);
    const particlesRef = useRef([]);
    const rafRef = useRef(null);
    const startTimeRef = useRef(null);

    useEffect(() => {
        try {
            const seen = parseInt(localStorage.getItem(STORAGE_KEY) || '0');
            if (seen < MAX_SHOWS) {
                setShow(true);
                // slight delay so DOM mounts before we trigger entrance
                setTimeout(() => setVisible(true), 50);
            }
        } catch {
            // localStorage blocked (incognito etc.) — show once
            setShow(true);
            setTimeout(() => setVisible(true), 50);
        }
    }, []);

    // ─── Canvas confetti ──────────────────────────────────────────────────────
    useEffect(() => {
        if (!show) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // Resize canvas to fill modal
        const resize = () => {
            canvas.width = canvas.offsetWidth;
            canvas.height = canvas.offsetHeight;
        };
        resize();
        window.addEventListener('resize', resize);

        // Cone tip position: ~15% from left, ~80% from top
        const getConeX = () => canvas.width * 0.15;
        const getConeY = () => canvas.height * 0.80;

        // Init particles
        particlesRef.current = Array.from({ length: TOTAL }, (_, i) => {
            const p = makeParticle(i);
            return p;
        });

        const gravity = 0.18;
        startTimeRef.current = performance.now();

        const draw = (now) => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const elapsed = now - startTimeRef.current;
            const cx = getConeX();
            const cy = getConeY();

            particlesRef.current.forEach((p) => {
                if (elapsed < p.delay) return; // staggered burst

                if (!p.born) {
                    p.x = cx;
                    p.y = cy;
                    p.born = true;
                }

                p.vy += gravity;
                p.x += p.vx;
                p.y += p.vy;
                p.rotation += p.rotationSpeed;

                // Fade out as they fall below the canvas
                if (p.y > canvas.height * 0.9) {
                    p.opacity = Math.max(0, p.opacity - 0.03);
                }

                ctx.save();
                ctx.globalAlpha = p.opacity;
                ctx.translate(p.x, p.y);
                ctx.rotate((p.rotation * Math.PI) / 180);
                ctx.fillStyle = p.color;

                if (p.shape === 'rect') {
                    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            });

            // Keep running for 4 seconds, then let it die
            if (elapsed < 4000 || particlesRef.current.some((p) => p.opacity > 0)) {
                rafRef.current = requestAnimationFrame(draw);
            }
        };

        rafRef.current = requestAnimationFrame(draw);
        return () => {
            cancelAnimationFrame(rafRef.current);
            window.removeEventListener('resize', resize);
        };
    }, [show]);

    const dismiss = () => {
        setVisible(false);
        setTimeout(() => {
            setShow(false);
            try {
                const seen = parseInt(localStorage.getItem(STORAGE_KEY) || '0');
                localStorage.setItem(STORAGE_KEY, String(seen + 1));
            } catch { }
        }, 350);
    };

    if (!show) return null;

    return (
        <div
            onClick={dismiss}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
                background: 'rgba(0,0,0,0.65)',
                backdropFilter: 'blur(4px)',
                opacity: visible ? 1 : 0,
                transition: 'opacity 0.35s ease',
            }}
        >
            {/* Modal card */}
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    position: 'relative',
                    background: 'linear-gradient(135deg, #0B0F1B 0%, #141926 60%, #1a1f2e 100%)',
                    border: '1px solid rgba(193,154,74,0.35)',
                    borderRadius: '20px',
                    maxWidth: '460px',
                    width: '100%',
                    overflow: 'hidden',
                    boxShadow: '0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(193,154,74,0.15)',
                    transform: visible ? 'translateY(0) scale(1)' : 'translateY(24px) scale(0.97)',
                    transition: 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1)',
                }}
            >
                {/* Canvas for confetti — absolute, fills card */}
                <canvas
                    ref={canvasRef}
                    style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: 'none',
                        zIndex: 2,
                    }}
                />

                {/* Glow accent top */}
                <div
                    style={{
                        position: 'absolute',
                        top: '-60px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '200px',
                        height: '120px',
                        background: 'radial-gradient(ellipse, rgba(193,154,74,0.25) 0%, transparent 70%)',
                        pointerEvents: 'none',
                        zIndex: 1,
                    }}
                />

                {/* Content */}
                <div style={{ position: 'relative', zIndex: 3, padding: '40px 32px 32px' }}>
                    {/* Close */}
                    <button
                        onClick={dismiss}
                        style={{
                            position: 'absolute',
                            top: '16px',
                            right: '16px',
                            background: 'rgba(255,255,255,0.08)',
                            border: 'none',
                            borderRadius: '50%',
                            width: '32px',
                            height: '32px',
                            color: '#9ca3af',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '16px',
                            lineHeight: 1,
                        }}
                    >
                        ×
                    </button>

                    {/* Emoji badge */}
                    <div
                        style={{
                            width: '64px',
                            height: '64px',
                            borderRadius: '16px',
                            background: 'linear-gradient(135deg, rgba(193,154,74,0.2), rgba(193,154,74,0.05))',
                            border: '1px solid rgba(193,154,74,0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '32px',
                            marginBottom: '20px',
                        }}
                    >
                        🚀
                    </div>

                    {/* Eyebrow */}
                    <p
                        style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            color: '#C19A4A',
                            marginBottom: '8px',
                        }}
                    >
                        We're live on Solana Mainnet
                    </p>

                    {/* Headline */}
                    <h2
                        style={{
                            fontSize: '26px',
                            fontWeight: 700,
                            color: '#ffffff',
                            lineHeight: 1.25,
                            marginBottom: '14px',
                        }}
                    >
                        Ghonsi Proof just got real.
                    </h2>

                    {/* Body */}
                    <p
                        style={{
                            fontSize: '14px',
                            color: '#9ca3af',
                            lineHeight: 1.65,
                            marginBottom: '24px',
                        }}
                    >
                        We've upgraded from devnet to Solana mainnet — your proofs are now permanently
                        anchored on-chain with real, verifiable records. Each submission uses{' '}
                        <span style={{ color: '#e8c97a' }}>real SOL</span>, so make them count.
                    </p>

                    {/* What's new pills */}
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                            marginBottom: '28px',
                        }}
                    >
                        {[
                            '⛓️ On-chain proofs',
                            '💰 $0.20 SOL fee per proof',
                            '🔒 Immutable records',
                            '✅ Real wallet required',
                        ].map((item) => (
                            <span
                                key={item}
                                style={{
                                    padding: '5px 12px',
                                    borderRadius: '999px',
                                    background: 'rgba(193,154,74,0.1)',
                                    border: '1px solid rgba(193,154,74,0.2)',
                                    color: '#e8c97a',
                                    fontSize: '12px',
                                    fontWeight: 500,
                                }}
                            >
                                {item}
                            </span>
                        ))}
                    </div>

                    {/* CTA */}
                    <button
                        onClick={dismiss}
                        style={{
                            width: '100%',
                            padding: '13px 24px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #C19A4A, #a07835)',
                            border: 'none',
                            color: '#0B0F1B',
                            fontWeight: 700,
                            fontSize: '15px',
                            cursor: 'pointer',
                            letterSpacing: '0.02em',
                        }}
                    >
                        Got it — Let's go 🔥
                    </button>

                    <p
                        style={{
                            textAlign: 'center',
                            marginTop: '12px',
                            fontSize: '11px',
                            color: '#4b5563',
                        }}
                    >
                        Built on Solana · Ghonsi Proof 2026
                    </p>
                </div>

                {/* Confetti cone — bottom left decorative SVG */}
                <div
                    style={{
                        position: 'absolute',
                        bottom: '16px',
                        left: '16px',
                        zIndex: 4,
                        pointerEvents: 'none',
                        opacity: 0.9,
                    }}
                >
                    <svg width="48" height="56" viewBox="0 0 48 56" fill="none" xmlns="http://www.w3.org/2000/svg">
                        {/* Cone body */}
                        <path
                            d="M6 52 L24 4 L42 52 Z"
                            fill="url(#coneGrad)"
                            stroke="rgba(193,154,74,0.4)"
                            strokeWidth="1"
                        />
                        {/* Cone stripes */}
                        <path d="M10 44 L24 10 L38 44" fill="none" stroke="rgba(232,201,122,0.2)" strokeWidth="6" />
                        <path d="M14 48 L24 18 L34 48" fill="none" stroke="rgba(0,0,0,0.15)" strokeWidth="4" />
                        {/* Opening rim */}
                        <ellipse cx="24" cy="52" rx="18" ry="5" fill="rgba(193,154,74,0.25)" stroke="rgba(193,154,74,0.5)" strokeWidth="1" />
                        {/* Burst sparks from tip */}
                        <circle cx="24" cy="4" r="2.5" fill="#e8c97a" opacity="0.9" />
                        <line x1="24" y1="4" x2="14" y2="-4" stroke="#C19A4A" strokeWidth="1.5" opacity="0.7" />
                        <line x1="24" y1="4" x2="34" y2="-4" stroke="#C19A4A" strokeWidth="1.5" opacity="0.7" />
                        <line x1="24" y1="4" x2="24" y2="-6" stroke="#e8c97a" strokeWidth="1.5" opacity="0.8" />
                        <line x1="24" y1="4" x2="10" y2="-1" stroke="#C19A4A" strokeWidth="1" opacity="0.5" />
                        <line x1="24" y1="4" x2="38" y2="-1" stroke="#C19A4A" strokeWidth="1" opacity="0.5" />
                        <defs>
                            <linearGradient id="coneGrad" x1="6" y1="52" x2="42" y2="4" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#7a5c28" />
                                <stop offset="50%" stopColor="#C19A4A" />
                                <stop offset="100%" stopColor="#e8c97a" />
                            </linearGradient>
                        </defs>
                    </svg>
                </div>
            </div>
        </div>
    );
}