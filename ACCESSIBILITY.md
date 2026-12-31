# Accessibility

RingLater's popup replaces a phone app opening, so it has to be at least as
easy to use as dialling. Current goals and state, honestly stated:

## What we do

- The popup is a labelled modal dialog (`role="dialog"`, `aria-modal`) with
  focus moved into it on open, a focus trap while open, focus restored on
  close, and `Esc` / backdrop click to dismiss.
- Every control is a real button/input with a visible label or `aria-label`;
  reason chips expose `aria-pressed`; the booking toggle exposes
  `aria-expanded`; errors use `role="alert"`.
- Tap targets are at least 44px; focus outlines are visible
  (`:focus-visible`); text remains usable when the page is zoomed.
- Colour is never the only signal: choices are labelled with words and clock
  times, and the status line is text, not just a coloured dot.
- Emergency numbers are never intercepted, and “Just dial” is always one
  click away — accessibility includes not trapping anyone.

## Honest limits

- No formal accessibility audit has been done yet, and no WCAG conformance
  claim is made. The targets above are design goals checked by hand.
- Screen-reader testing across Chrome/VoiceOver/NVDA combinations is still
  pending, as is a reduced-motion pass (the popup currently has no
  animation to reduce). Label/heading greys were darkened in v0.4.0 after a
  contrast spot-check; a full contrast audit is still pending.

## Reporting a barrier

If RingLater is hard to use with your setup, open an issue (555 numbers only)
or email **femi@starterdev.com**. Describe your browser, OS, assistive
technology, and where you got stuck. Accessibility bugs are treated as bugs,
not feature requests.
