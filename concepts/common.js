// Fills the parts every concept shares (bio, actions, facts, contact) and runs scroll reveals.
import { PERSON, esc } from './data.js';

const $ = (id) => document.getElementById(id);

export function renderCommon() {
  if ($('who')) $('who').innerHTML = `I’m <strong>${esc(PERSON.name)}</strong>, an ${esc(PERSON.role)}. ${esc(PERSON.bio)}`;
  if ($('actions')) $('actions').innerHTML = `
    <a class="btn btn-primary" href="#contact">Start a project</a>
    <a class="btn btn-ghost" href="${PERSON.resume}" download="Ayush_Kumar_Resume.pdf">Download resume</a>`;
  if ($('facts')) $('facts').innerHTML = PERSON.facts.map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join('');
  if ($('mail')) { $('mail').href = `mailto:${PERSON.email}`; $('mail').textContent = PERSON.email; }
  if ($('socials')) $('socials').innerHTML = `
    <a class="btn btn-ghost" href="${PERSON.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
    <a class="btn btn-ghost" href="${PERSON.github}" target="_blank" rel="noopener">GitHub</a>
    <a class="btn btn-ghost" href="${PERSON.calendly}" target="_blank" rel="noopener">Schedule a call</a>`;
}

export function reveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.rv').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 60}ms`; io.observe(el); });
}

// Damped scroll value for the 3D scene. Native scroll stays untouched; only the camera eases.
export function smoothScroll(lambda = 6) {
  const s = { target: scrollY, value: scrollY };
  addEventListener('scroll', () => { s.target = scrollY; }, { passive: true });
  s.step = (dt) => { s.value += (s.target - s.value) * (1 - Math.exp(-lambda * dt)); return s.value; };
  return s;
}

// Which "shape" the scene should show: section index + eased transition near each section's end.
export function sectionMorph(sections, y) {
  const mid = y + innerHeight * 0.5;
  const tops = sections.map((s) => s.offsetTop);
  let i = 0;
  while (i < tops.length - 1 && mid >= tops[i + 1]) i++;
  if (i >= tops.length - 1) return tops.length - 1;
  const t = (mid - tops[i]) / (tops[i + 1] - tops[i]);
  const k = Math.min(1, Math.max(0, (t - 0.55) / 0.45));
  return i + k * k * (3 - 2 * k);
}

// Run a render loop only while the tab is visible.
export function loop(fn) {
  let last = performance.now(), id = 0;
  // rAF's timestamp can be earlier than the start stamp, so never pass a negative step (it would undamp springs)
  const tick = (now) => { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; fn(dt, now / 1000); id = requestAnimationFrame(tick); };
  const start = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(id); id = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}
