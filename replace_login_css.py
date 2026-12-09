with open('src/index.css', 'r') as f:
    content = f.read()

# Find the login section boundaries
start_marker = '/* ==========================================================================\n   LOGIN split-screen refinado\n   ========================================================================== */'
end_marker = '/* ==========================================================================\n   DASHBOARD bento ultra-denso\n   ========================================================================== */'

start_idx = content.find(start_marker)
end_idx = content.find(end_marker)

if start_idx != -1 and end_idx != -1:
    # Replace the section
    new_section = '''/* ==========================================================================
   LOGIN split-screen refinado — Glassmorphism Card con reflejos
   ========================================================================== */
.login-page {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  place-items: stretch;
  min-height: 100vh;
  padding: 0;
  background: var(--color-bg);
  position: relative;
  overflow: hidden;
}

/* Floating ambient shapes for depth */
.floating-shapes {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.floating-shape {
  position: absolute;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(227, 168, 28, 0.15), rgba(227, 168, 28, 0.02));
  filter: blur(40px);
  animation: float-shape var(--duration) var(--ease-fluid) infinite;
  animation-delay: var(--delay);
  left: var(--x);
  top: var(--y);
  width: var(--size);
  height: var(--size);
  opacity: 0.4;
}

@keyframes float-shape {
  0%, 100% {
    transform: translate(0, 0) scale(1);
    opacity: 0.3;
  }
  25% {
    transform: translate(30px, -20px) scale(1.1);
    opacity: 0.5;
  }
  50% {
    transform: translate(-20px, 30px) scale(0.9);
    opacity: 0.4;
  }
  75% {
    transform: translate(15px, 25px) scale(1.05);
    opacity: 0.5;
  }
}

.login-aside {
  position: relative;
  display: flex;
  align-items: center;
  padding: var(--space-8) clamp(var(--space-6), 5vw, 5rem);
  color: #f7f9fc;
  background:
    radial-gradient(700px 400px at 15% 10%, rgba(227, 168, 28, 0.32), transparent 55%),
    radial-gradient(800px 500px at 90% 90%, rgba(42, 58, 77, 0.5), transparent 55%),
    linear-gradient(150deg, #1e2a38, #0f1720 70%);
  overflow: hidden;
  z-index: 1;
}

.login-aside::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.35;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.35'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
}

.login-aside-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-width: 28rem;
  animation: refactor-slide var(--duration-slow) var(--ease-spring) both;
}

.login-aside-brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-2);
}

.login-aside-brand img {
  width: 48px;
  height: 48px;
  object-fit: contain;
  padding: 3px;
  border-radius: var(--radius-md);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: var(--shadow-md);
}

.login-aside-brand strong { font-size: var(--text-xl); letter-spacing: 0.04em; }

.login-aside h2 {
  margin: 0;
  font-size: clamp(1.4rem, 0.9rem + 2vw, 2rem);
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 800;
}

.login-aside-lead {
  margin: 0;
  color: rgba(247, 249, 252, 0.78);
  font-size: var(--text-md);
  line-height: var(--leading-relaxed);
}

.login-highlights {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: var(--space-2) 0 0;
  padding: 0;
  list-style: none;
}

.login-highlights li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(6px);
  font-weight: 600;
  font-size: var(--text-sm);
  animation: refactor-fade var(--duration-slow) var(--ease-fluid) both;
  transition: transform var(--duration-base) var(--ease-fluid), background var(--duration-base) var(--ease-fluid);
}

.login-highlights li:hover {
  transform: translateX(4px);
  background: rgba(255, 255, 255, 0.08);
}

.login-highlights li:nth-child(1) { animation-delay: 100ms; }
.login-highlights li:nth-child(2) { animation-delay: 180ms; }
.login-highlights li:nth-child(3) { animation-delay: 260ms; }

.login-highlights span {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border-radius: var(--radius-sm);
  background: rgba(227, 168, 28, 0.22);
  font-size: var(--text-base);
  color: var(--brand-gold-strong);
}

/* Glassmorphism Login Card */
.login-container {
  align-self: center;
  justify-self: center;
  max-width: 420px;
  width: 100%;
  margin: auto;
  padding: 0;
  animation: refactor-pop var(--duration-slow) var(--ease-spring) both;
}

.login-card {
  position: relative;
  border-radius: var(--radius-2xl);
  overflow: hidden;
  /* Glassmorphism base - handled by .glass-strong */
}

/* Reflection/Shine overlay - subtle diagonal shine */
.login-card-reflection {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.12) 0%,
    rgba(255, 255, 255, 0.04) 25%,
    transparent 50%,
    rgba(227, 168, 28, 0.03) 75%,
    transparent 100%
  );
  opacity: 0.8;
}

/* Moving shimmer sweep */
.login-card-shine {
  position: absolute;
  inset: -50%;
  pointer-events: none;
  border-radius: inherit;
  background: linear-gradient(
    115deg,
    transparent 40%,
    rgba(255, 255, 255, 0.18) 50%,
    transparent 60%
  );
  opacity: 0;
  animation: shine-sweep 3s var(--ease-fluid) infinite;
}

@keyframes shine-sweep {
  0% { transform: translateX(-100%) translateY(-100%); opacity: 0; }
  20% { opacity: 0.6; }
  40% { opacity: 0; }
  100% { transform: translateX(100%) translateY(100%); opacity: 0; }
}

.login-card-content {
  position: relative;
  z-index: 1;
  padding: var(--space-6) var(--space-5);
}

.login-container .login-brand { margin-bottom: var(--space-4); }

.login-brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.login-brand img {
  width: 40px;
  height: 40px;
  object-fit: contain;
  border-radius: var(--radius-md);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: var(--shadow-md);
}

.login-brand strong { color: #fff; letter-spacing: 0.04em; font-size: var(--text-base); }
.login-brand p { color: var(--brand-gold-soft); font-size: var(--text-xs); }

.login-brand p {
  margin: 0;
  color: var(--color-text-muted);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  font-size: 0.72rem;
  font-weight: 700;
}

.login-container h1 {
  margin: 0 0 var(--space-1);
  font-size: var(--text-2xl);
  font-weight: 800;
  line-height: var(--leading-tight);
  text-align: center;
}

.login-subtitle {
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
  text-align: center;
  font-size: var(--text-sm);
}

.mode-notice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid color-mix(in srgb, var(--color-accent) 30%, transparent);
  background: var(--color-accent-soft);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
}

.mode-notice svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--color-accent-strong);
}

.mode-notice strong {
  color: var(--color-text);
  font-size: var(--text-sm);
}

.error-message {
  margin: 0 0 var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid color-mix(in srgb, var(--color-danger) 34%, transparent);
  color: var(--color-danger);
  background: var(--color-danger-soft);
  font-size: var(--text-sm);
  animation: shake 0.4s var(--ease-spring);
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3).
}

.form-group {
  display: flex.
  flex-direction: column.
  gap: var(--space-1).
}

.login-form label {
  font-weight: 700.
  font-size: var(--text-xs).
  color: var(--color-text-muted).
  text-transform: uppercase.
  letter-spacing: 0.04em.
}

/* Input wrapper with icon */
.input-wrapper {
  position: relative.
  display: flex.
  align-items: center.
}

.input-wrapper .input-icon {
  position: absolute.
  left: var(--space-3).
  width: 20px.
  height: 20px.
  color: var(--color-text-subtle).
  pointer-events: none.
  transition: color var(--duration-base) var(--ease-fluid), transform var(--duration-base) var(--ease-fluid).
  z-index: 2.
}

.input-wrapper:focus-within .input-icon {
  color: var(--color-accent-strong).
  transform: scale(1.1).
}

.password-wrapper .input-icon {
  left: var(--space-3).
}

.login-form input {
  width: 100%.
  padding: var(--space-2) var(--space-3) var(--space-2) calc(var(--space-3) + 24px).
  border-radius: var(--radius-sm).
  border: 1px solid var(--color-border).
  background: var(--color-bg-elevated).
  color: var(--color-text).
  font-size: var(--text-sm).
  min-height: 44px.
  transition: border-color var(--duration-fast) var(--ease-fluid),
              box-shadow var(--duration-fast) var(--ease-fluid),
              background var(--duration-base) var(--ease-fluid).
}

.login-form input:focus {
  outline: none.
  border-color: var(--color-accent).
  box-shadow: 0 0 0 3px var(--color-accent-soft).
  background: var(--color-bg-elevated).
}

.login-form input::placeholder {
  color: var(--color-text-subtle).
  opacity: 0.7.
}

.password-wrapper input {
  padding-right: 48px.
}

/* Password toggle button */
.password-toggle {
  position: absolute.
  right: var(--space-2).
  top: 50%.
  transform: translateY(-50%).
  display: grid.
  place-items: center.
  width: 36px.
  height: 36px.
  border: 0.
  border-radius: var(--radius-sm).
  background: transparent.
  color: var(--color-text-subtle).
  cursor: pointer.
  transition: color var(--duration-fast) var(--ease-fluid), background var(--duration-fast) var(--ease-fluid).
}

.password-toggle:hover {
  color: var(--color-accent-strong).
  background: var(--color-accent-soft).
}

.password-toggle:focus-visible {
  outline: 2px solid var(--color-accent).
  outline-offset: 2px.
}

.password-toggle svg {
  width: 20px.
  height: 20px.
}

/* Animated icons */
.icon-bounce:hover { animation: icon-bounce 0.4s var(--ease-spring); }
.icon-spin:hover { animation: icon-spin 0.6s var(--ease-fluid); }
.icon-pulse:hover { animation: pulse-soft 1s var(--ease-fluid) infinite; }

@keyframes icon-bounce {
  0%, 100% { transform: translateY(0) scale(1); }
  30% { transform: translateY(-3px) scale(1.15); }
  60% { transform: translateY(1px) scale(0.95); }
}

@keyframes icon-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Submit button */
.btn-primary {
  display: inline-flex.
  align-items: center.
  justify-content: center.
  gap: var(--space-2).
  width: 100%.
  padding: var(--space-3) var(--space-4).
  border-radius: var(--radius-md).
  border: 1px solid var(--color-accent-strong).
  background: var(--color-accent).
  color: var(--color-on-accent).
  font-weight: 700.
  font-size: var(--text-sm).
  cursor: pointer.
  text-decoration: none.
  transition: background var(--duration-base) var(--ease-fluid),
              border-color var(--duration-base) var(--ease-fluid),
              box-shadow var(--duration-base) var(--ease-fluid),
              transform var(--duration-fast) var(--ease-fluid).
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), var(--shadow-xs).
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-accent-strong).
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), var(--shadow-sm).
  transform: translateY(-1px).
}

.btn-primary:active:not(:disabled) {
  transform: scale(0.98).
}

.btn-primary:disabled {
  opacity: 0.7.
  cursor: not-allowed.
  transform: none.
}

.btn-spinner {
  width: 18px.
  height: 18px.
  animation: spin 1s linear infinite.
  color: currentColor.
}

.footer-text {
  margin: var(--space-4) 0 0.
  color: var(--color-text-muted).
  text-align: center.
  font-size: var(--text-xs).
}

.link-button {
  padding: 0.
  border: 0.
  background: none.
  color: var(--color-accent-strong).
  font: inherit.
  font-weight: 700.
  cursor: pointer.
  text-decoration: underline.
  transition: color var(--duration-fast) var(--ease-fluid).
}

.link-button:hover {
  color: var(--color-accent).
  text-decoration: none.
}

.sr-only {
  position: absolute.
  width: 1px.
  height: 1px.
  padding: 0.
  overflow: hidden.
  clip-path: inset(50%).
  white-space: nowrap.
  border: 0.
}

/* Animaciones login */
@keyframes refactor-fade {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes refactor-slide {
  from { opacity: 0; transform: translateX(-16px); }
  to { opacity: 1; transform: translateX(0); }
}

@keyframes refactor-pop {
  from { opacity: 0; transform: scale(0.96) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

/* ==========================================================================
   DASHBOARD bento ultra-denso
   ========================================================================== */'''

    new_content = content[:start_idx] + new_section + content[end_idx:]
    with open('src/index.css', 'w') as f:
        f.write(new_content)
    print("Done!")
else:
    print("Markers not found!")
    print(f"start_idx: {start_idx}, end_idx: {end_idx}")