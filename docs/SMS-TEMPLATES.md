# RingLater SMS template scenarios

Single source of truth for every text message RingLater may need across the
full call lifecycle. One tracking issue links here; do not split this into
per-template issues. Templates marked **exists** are live in the extension
(`lib.js` `receiptTexts`); the rest are drafts for the hosted receipt page /
templates for the hosted receipt page /
web app. As of v0.5.0 the hosted manage page exists (`web/`): links are
created by the extension and carried in the note/proof texts; automatic
SMS *sending* still needs a provider, so change notifications are
previewed on the manage page rather than texted.

## Voice rules

- Friendly and plain. Who + callback number first, clear ask, reference last.
- No emoji and plain ASCII punctuation in SMS (emoji / curly punctuation
  forces UCS-2 encoding and roughly halves segment size).
- Segment guidance: 160 GSM characters per segment, 153 per segment when
  concatenated. Aim for **≤ 2 segments (≤ 306 chars)** for every template,
  ≤ 1 segment where possible. Links count toward length — keep
  `{manageUrl}` short.
- Reference at the end: `Sent with RingLater (ref {ref}).`
- `{manageUrl}` appears only when hosted creation succeeded (v0.5.0+);
  the extension never invents a URL — failure omits the link.
- Times are device-local with no timezone abbreviation (abbreviations are
  ambiguous). Hosted sends should render each side's own timezone and say
  so only when the two sides differ.
- The missed-call line appears only after a call attempt, never before a
  scheduled time.
- Every marketing-adjacent or recurring text needs consent + opt-out
  handling (see Compliance). Transactional receipts still identify the
  sender and carry the ref.

## Variables

| Variable | Meaning |
|---|---|
| `{callerName}` / `{recipientName}` | Display names, may be empty — templates degrade gracefully |
| `{callerMobile}` / `{recipientNumber}` | Callback / dialled number, display format |
| `{businessName}` | Business or owner name in embed/owner flows |
| `{when}` | `Thu, Dec 31 at 3:22 PM` (local to the reader) |
| `{reason}` / `{detail}` | Reason chip + one-line detail, punctuation normalized |
| `{ref}` | Receipt reference, e.g. `RL-QT7J` |
| `{manageUrl}` | Hosted receipt page: confirm / reschedule / cancel / edit (recipient link in note, caller link in proof) |
| `{newWhen}` / `{oldWhen}` | Reschedule times |
| `{lateMinutes}` | Running-late amount |
| `{code}` | Verification code, if ever used |
| `{count}` / `{date}` | Digest / SLA values |

## Scenarios

Priority: **MVP** = needed for hosted receipt page launch. Status:
**exists** = live in extension, **notification** = Chrome notification only
today, **mockup** = shown in mockups, **needed** = not built.

### Creation

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 1 | Scheduled note | Caller picks 15/30/60 | Recipient | MVP | exists + manage link (v0.5.0) | `Hi, it's {callerName}, {callerMobile}. Could we speak {when}? Re: {reason} - {detail}. Sent with RingLater (ref {ref}).` | `Manage: {manageUrl}` appended when hosted creation succeeds |
| 2 | Scheduled proof | Caller picks 15/30/60 | Caller | MVP | exists + caller manage link (v0.5.0) | `RingLater proof (ref {ref}): You scheduled a call to {recipientNumber} for {when}. Re: {reason}. Reminder 5 min before.` | |
| 3 | Call-now note | Caller picks Call now | Recipient | Later | exists + manage link (v0.5.0) | `Hi, it's {callerName}, {callerMobile} - calling now about {reason}. If we miss each other, please call me back. Sent with RingLater (ref {ref}).` | Only template with missed-call line at creation |
| 4 | Call-now proof | Caller picks Call now | Caller | Later | exists | `RingLater proof (ref {ref}): You called {recipientNumber} at {when}. Re: {reason}. Keep this as proof of the attempt.` | Attempt only; answered/missed undetectable via tel: |
| 5 | Booked appointment note | Caller books a slot | Recipient | Later | exists + manage link (same as #1) | `Hi, it's {callerName}, {callerMobile}. Could we speak {when}? Re: {reason}. Confirm or pick another time: {manageUrl} (ref {ref}).` | Booked variant adds confirm ask |
| 6 | Booked appointment proof | Caller books a slot | Caller | Later | exists (same as #2) | `RingLater proof (ref {ref}): Booked with {recipientNumber} for {when}. We'll text you when they confirm.` | |
| 7 | Closed / busy alternative offer | Business closed or busy at tap time | Caller | Later | mockup | `Hi, {businessName} can't take calls right now. Next opening {when} - reply YES and we'll hold it, or pick a time: {manageUrl} (ref {ref}).` | Embed model only; never promise before free |

### Confirmation

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 8 | Recipient confirms | Recipient taps Confirm on manage page | Recipient | MVP | page action live; SMS send needed | `Confirmed: call with {callerName} {when}. Need to change it? {manageUrl} (ref {ref}).` | Receipt for the confirmer |
| 9 | Caller notified confirmed | Recipient confirms | Caller | MVP | preview on manage page; SMS send needed | `Good news - {recipientName} confirmed your call {when}. Re: {reason}. Manage: {manageUrl} (ref {ref}).` | The trust moment of the product |

### Reminders

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 10 | T-24h reminder | Booked call tomorrow | Both | Later | needed | `Reminder: call with {otherName} tomorrow, {when}. Re: {reason}. Reschedule: {manageUrl} (ref {ref}).` | Booked only, not 15/30/60 |
| 11 | T-1h reminder | Call in 1 hour | Both | Later | needed | `Reminder: call with {otherName} in 1 hour ({when}). Re: {reason}. (ref {ref})` | |
| 12 | T-5min reminder | Call in 5 minutes | Caller | MVP | notification | `RingLater: call {recipientNumber} in 5 minutes. Re: {reason}. (ref {ref})` | Chrome notification today; SMS once hosted |
| 13 | Starting now | Scheduled time reached | Caller | MVP | notification | `Time to call {recipientNumber}. Re: {reason}. (ref {ref})` | Due alarm today |
| 14 | Starting now (other side) | Scheduled time reached | Recipient | Later | needed | `{callerName} should be calling you now about {reason}. Their number: {callerMobile}. (ref {ref})` | Helps recipient answer unknown number |

### Changes

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 15 | Reschedule by caller | Caller moves the call | Recipient | MVP | page action live; SMS send needed | `Hi, it's {callerName} - can we move our call to {newWhen} instead of {oldWhen}? Re: {reason}. Confirm: {manageUrl} (ref {ref}).` | One parameterized template serves #15/#16 |
| 16 | Reschedule by recipient | Recipient moves the call | Caller | MVP | page action live; SMS send needed | `Hi, it's {recipientName} - can we move our call to {newWhen} instead of {oldWhen}? Re: {reason}. Confirm: {manageUrl} (ref {ref}).` | |
| 17 | Reschedule request needs approval | One side proposes, other must accept | Other side | Later | needed | `{otherName} asked to move your call to {newWhen}. Accept or keep {oldWhen}: {manageUrl} (ref {ref}).` | If reschedules aren't instant |
| 18 | Reschedule accepted / declined | Other side answers #17 | Requester | Later | needed | `Done - your call with {otherName} is now {newWhen}. (ref {ref})` / `{otherName} kept the original time: {oldWhen}. (ref {ref})` | Two variants, one scenario |
| 19 | Cancel by caller | Caller cancels | Recipient | MVP | page action live; SMS send needed | `Hi, it's {callerName} - I need to cancel our call {when}. Sorry about that. Rebook any time: {manageUrl} (ref {ref}).` | One parameterized template serves #19/#20 |
| 20 | Cancel by recipient | Recipient cancels | Caller | MVP | page action live; SMS send needed | `Hi, it's {recipientName} - I need to cancel our call {when}. Sorry about that. Rebook any time: {manageUrl} (ref {ref}).` | |
| 21 | Running late | Either side taps "running late" | Other side | Later | needed | `Hi, it's {name} - running about {lateMinutes} minutes late for our call. Still good? {manageUrl} (ref {ref})` | 5/10 min presets |
| 22 | Callback number changed | Caller updates mobile | Recipient | Later | needed | `Hi, it's {callerName} - please use this number for our call {when}: {callerMobile}. (ref {ref})` | Send from / about the new number carefully |

### Call outcomes

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 23 | Answered / completed thanks | Either side marks done | Other side | Later | needed | `Thanks for the call today. Anything else, just reply here or book again: {manageUrl} (ref {ref}).` | Optional; avoid spammy feel |
| 24 | Missed / no-answer, needs callback | Call attempt unanswered (owner marks, or bridged detection) | Recipient | Later | mockup | `Hi, it's {callerName}, {callerMobile} - sorry we missed each other. Could you call me back about {reason}? (ref {ref})` | Needs outcome marking; tel: can't detect |
| 25 | Voicemail left | Caller marks voicemail left | Recipient | Later | needed | `Hi, it's {callerName} - I left a voicemail about {reason}. Callback: {callerMobile}. (ref {ref})` | |
| 26 | No-show by caller | Recipient marks caller didn't call | Caller | Later | needed | `We had a call booked {when} and didn't hear from you. Rebook here: {manageUrl} (ref {ref}).` | Gentle, no blame |
| 27 | No-show by recipient | Caller marks no answer at booked time | Recipient | Later | needed | `Hi, it's {callerName} - tried you {when} about {reason}. Pick a new time: {manageUrl} (ref {ref}).` | |
| 28 | Callback completed | Missed call later returned + marked | Caller | Later | needed | `All set - {recipientName} returned your call about {reason}. Receipt closed. (ref {ref})` | Closes the loop |

### Expiry

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 29 | Request expired unconfirmed | No confirmation before scheduled time | Caller | Later | needed | `{recipientName} didn't confirm your call for {when}. Try another time: {manageUrl} (ref {ref}).` | Auto-archive policy applies |
| 30 | Manage link expired | Link opened after expiry / already used | Whoever tapped | Later | needed | `That RingLater link has expired. Ask {otherName} to send a fresh one, or book here: {manageUrl}.` | Also a web page state, SMS only if re-sent |

### Compliance / system

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 31 | Consent confirmation (first text) | First RingLater text to a number | Recipient | MVP* | needed | `{callerName} asked RingLater to text you about a call. Reply STOP to opt out. (ref {ref})` | *MVP if hosted SMS sends to non-customers; legal review needed |
| 32 | Opt-out STOP confirmation | Recipient replies STOP | Recipient | MVP* | needed | `You're opted out of RingLater texts. No more messages will be sent.` | Carrier-required behaviour; no ref, no link |
| 33 | HELP reply | Recipient replies HELP | Recipient | Later | needed | `RingLater sends call receipts and reminders for {businessName}. Reply STOP to opt out. Help: {manageUrl}` | |
| 34 | Verification code | Phone verification, if ever | Owner/caller | Later | needed | `Your RingLater code is {code}. It expires in 10 minutes. Never share it.` | Only if accounts verify by SMS |
| 35 | Wrong number / not me | Recipient taps "not me" or replies | Recipient (+ alert caller) | Later | needed | `Sorry about that - we've cancelled that request and won't text this number again. (ref {ref})` | Also suppress number, notify caller separately |

### Business / owner

| # | Scenario | Trigger | To | Priority | Status | Draft template | Notes |
|---|---|---|---|---|---|---|---|
| 36 | New request alert | New scheduled/booked request | Owner | Later | mockup | `New RingLater request: {callerName} ({callerMobile}) wants {when}. Re: {reason}. Queue: {manageUrl} (ref {ref}).` | Owner queue exists in mockup |
| 37 | Daily digest | Morning summary | Owner | Later | needed | `RingLater today: {count} calls booked, first at {when}. Queue: {manageUrl}` | Opt-in only |
| 38 | SLA breach unanswered | Request unconfirmed past threshold | Owner | Later | needed | `Heads up: {callerName}'s request for {when} is still unconfirmed. Reply or confirm: {manageUrl} (ref {ref}).` | Threshold per business |

## MVP set for hosted receipt page launch (6)

1. **#1 Scheduled note** to recipient (exists, with `Manage: {manageUrl}` since v0.5.0)
2. **#2 Scheduled proof** to caller (exists, with caller manage link since v0.5.0)
3. **#9 Caller notified confirmed** (the trust moment; preview only until SMS sending lands)
4. **#12/#13 T-5 + starting-now** reminders to caller (notification today, SMS hosted)
5. **#15/#16 Reschedule** by either side (one parameterized template)
6. **#19/#20 Cancel** by either side (one parameterized template)

Plus compliance floor if hosted SMS reaches non-customers: **#31 consent
confirmation** and **#32 STOP confirmation** are not optional extras — they
ship with the first real send, subject to legal/carrier review.

Everything else waits until the hosted page proves people confirm,
reschedule, and cancel through it.
