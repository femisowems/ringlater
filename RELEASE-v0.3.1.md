## RingLater v0.3.1

SMS receipt copy rewrite — the texted note now sounds like a person.

### Before
> RingLater RL-QT7J: A caller asked to speak at Thu, Dec 31, 3:22 PM. Reason: Existing job — Testing 123.... If you missed it, please return the call.

### After (scheduled)
> Hi, it's Alex, (437) 555-0100. Could we speak Thu, Dec 31 at 3:22 PM? Re: Existing job - Testing 123. Sent with RingLater (ref RL-QT7J).

### After (call now)
> Hi, it's Alex, (437) 555-0100 - calling now about Existing job - Testing 123. If we miss each other, please call me back. Sent with RingLater (ref RL-QT7J).

- Who + callback number first (when you've added them in Options), clear ask, reference last. Without name/mobile it degrades gracefully (“Hi, could we speak …?”).
- The missed-call line appears only on Call-now notes — never before a scheduled time.
- Your proof is a concise confirmation: number, time, reason, ref, T-5 reminder.
- Trailing punctuation in your detail is normalized (no “123....”); plain ASCII punctuation, no emoji, so a typical note fits two GSM SMS segments.
- Reminder notifications use the same voice. Times are device-local with no timezone abbreviation (documented in README).
- No reschedule/cancel link yet — that needs the web app, which is the next decision.

### Update
Download ringlater-extension-v0.3.1.zip below, unzip into the same permanent folder (replace contents), then chrome://extensions -> Reload.

Built by StarterDev.
