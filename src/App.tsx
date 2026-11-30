
import { useState } from 'react';
import GrandTreeApp from './components/GrandTreeApp';
import LivingCanvas from './components/LivingCanvas';
import './App.css';

type Project = 'menu' | 'tree' | 'canvas';

export default function App() {
  const [project, setProject] = useState<Project>('menu');

  if (project === 'tree' || project === 'canvas') {
    return (
      <div className="project-screen">
        <button
          className="back-button"
          onClick={() => setProject('menu')}
          aria-label="Back to project selection"
        >
          <span className="back-arrow">←</span>
          <span>All Projects</span>
        </button>

        {project === 'tree' ? <GrandTreeApp /> : <LivingCanvas />}
      </div>
    );
  }

  return (
    <main className="studio-page">
      <div className="studio-background">
        <div className="ambient ambient-purple" />
        <div className="ambient ambient-green" />
        <div className="ambient ambient-blue" />
        <div className="grid-overlay" />
      </div>

      <header className="studio-header">
        <a
          className="brand"
          href="#home"
          onClick={(event) => event.preventDefault()}
        >
          <span className="brand-symbol">✳</span>
          <span>STUDIO<span className="brand-light">.DUMIRROR</span></span>
        </a>

        <div className="header-status">
          <span className="status-dot" />
          INTERACTIVE EXPERIENCES
        </div>

        <div className="header-version">
          PERSONAL COLLECTION <span> / 2026</span>
        </div>
      </header>

      <section className="hero-section" id="home">
        <div className="hero-eyebrow">
          <span className="eyebrow-line" />
          A LITTLE SPACE FOR CREATIVITY
          <span className="eyebrow-line" />
        </div>

        <h1 className="hero-title">
          Explore the
          <br />
          <span className="gradient-title">Impossible.</span>
        </h1>

        <p className="hero-description">
          Two interactive worlds. One creative playground.
          <br className="desktop-break" />
          Choose an experience and make it your own.
        </p>

        <div className="hero-decoration">
          <span />
          <span />
          <span />
        </div>
      </section>

      <section className="projects-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">THE COLLECTION</span>
            <h2>Choose your world</h2>
          </div>

          <span className="project-count">02 EXPERIENCES</span>
        </div>

        <div className="project-grid">
          <button
            className="experience-card tree-card"
            onClick={() => setProject('tree')}
          >
            <div className="card-visual tree-visual">
              <div className="visual-glow tree-glow" />

              <div className="tree-art">
                <div className="tree-star">✦</div>
                <div className="tree-layer tree-layer-one" />
                <div className="tree-layer tree-layer-two" />
                <div className="tree-layer tree-layer-three" />
                <div className="tree-trunk" />
                <span className="tree-light light-one" />
                <span className="tree-light light-two" />
                <span className="tree-light light-three" />
                <span className="tree-light light-four" />
              </div>

              <span className="visual-label">01 / MEMORIES</span>
              <span className="visual-corner">↗</span>
            </div>

            <div className="card-content">
              <div className="card-category">
                <span className="category-dot green-dot" />
                GESTURE CONTROL · 3D
              </div>

              <div className="card-title-row">
                <h3>Christmas Tree</h3>
                <span className="card-arrow">↗</span>
              </div>

              <p>
                A universe of memories, lights and movement.
                Bring your memories together with a gesture.
              </p>

              <div className="card-footer">
                <span>EXPLORE EXPERIENCE</span>
                <span className="footer-line" />
              </div>
            </div>
          </button>

          <button
            className="experience-card canvas-card"
            onClick={() => setProject('canvas')}
          >
            <div className="card-visual canvas-visual">
              <div className="visual-glow canvas-glow" />

              <div className="canvas-art">
                <svg
                  viewBox="0 0 400 240"
                  className="canvas-drawing"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="strokeA" x1="30" y1="180" x2="350" y2="30">
                      <stop offset="0%" stopColor="#8B5CF6" />
                      <stop offset="50%" stopColor="#C084FC" />
                      <stop offset="100%" stopColor="#67E8F9" />
                    </linearGradient>

                    <filter id="glow">
                      <feGaussianBlur stdDeviation="7" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  <path
                    d="M25 180 C90 15 135 225 205 105 S320 15 370 95"
                    stroke="url(#strokeA)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    filter="url(#glow)"
                  />

                  <path
                    d="M55 60 C120 190 190 20 260 155 S340 205 380 55"
                    stroke="#8B5CF6"
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity=".7"
                  />

                  <circle cx="205" cy="105" r="7" fill="#E9D5FF" />
                  <circle cx="55" cy="60" r="4" fill="#67E8F9" />
                  <circle cx="370" cy="95" r="5" fill="#C084FC" />
                </svg>

                <span className="canvas-orb orb-one" />
                <span className="canvas-orb orb-two" />
                <span className="canvas-orb orb-three" />
              </div>

              <span className="visual-label">02 / EXPRESSION</span>
              <span className="visual-corner">↗</span>
            </div>

            <div className="card-content">
              <div className="card-category">
                <span className="category-dot purple-dot" />
                CREATIVE TOOLS · 3D
              </div>

              <div className="card-title-row">
                <h3>Living Canvas</h3>
                <span className="card-arrow">↗</span>
              </div>

              <p>
                Turn your movements into glowing strokes.
                Draw in three dimensions and create something unique.
              </p>

              <div className="card-footer">
                <span>EXPLORE EXPERIENCE</span>
                <span className="footer-line" />
              </div>
            </div>
          </button>
        </div>
      </section>

      <footer className="studio-footer">
        <span>MADE TO EXPLORE. BUILT TO PLAY.</span>
        <span className="footer-center">
          <span className="status-dot" />
          TWO WORLDS AVAILABLE
        </span>
        <span>CREATIVE STUDIO © 2026</span>
      </footer>
    </main>
  );
}
