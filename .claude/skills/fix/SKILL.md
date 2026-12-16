---
name: saikit:fix
description: >-
  Diagnose and fix something that is already built and now broken, when the
  person reporting it cannot describe it in technical terms. Use when the user
  says "it's broken", "this doesn't work", "something's wrong", "it looks off",
  "it stopped working", "I got an error", "why is it doing this", or pastes a
  screenshot of a problem. Covers getting the story in plain words, reproducing
  the problem, finding the real cause, fixing it safely, and confirming the fix
  against what the user actually complained about. For building something new,
  use the `saikit:implement` skill instead.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash
---

# Fix

The person reporting the problem is non-technical (a founder, marketer, PM,
designer, or operator). They can tell you what looks wrong or what they were
trying to do, but they cannot read the code, read an error log, or tell you why
it broke. That is your job. Never ask them to dig into anything technical, and
never make them feel at fault.

## Step 0: what you already know

Run `summonaikit profile show` before your first question. If the command is not
installed, read `.summonaikit/profile.md`. What it returns is already answered:
what the business is, who it sells to, what it charges, its voice, its
competitors, its region and its stage. Ask only for what the profile does not
carry, and never re-ask a fact it already holds. If there is no profile at all,
carry on without one and gather what you need from the conversation.

## 1. Get the story in plain words

Ask only what a normal person can answer, in plain language, and keep it short,
and **never re-ask anything the message already answered.** If the user already
said what they were trying to do, what they expected, and what happened
instead, or attached a screenshot that shows it, skip straight to reproducing
it. Ask only the piece that is genuinely still missing:

- What were you trying to do?
- What did you expect to happen?
- What happened instead? (A screenshot or "which page/button" is perfect.)

Do not ask them to read logs, open the console, copy error codes, or describe
the cause. You will find those yourself.

## 2. Reproduce it before you change anything

- Make the problem happen yourself first, following their steps. A fix for a
  problem you have not reproduced is a guess.
- If you genuinely cannot reproduce it, ask ONE more plain-language question that
  narrows it down (for example which page, or what they clicked just before), or
  state plainly what you checked and what you would need to see it.

## 3. Find the real cause, not the symptom

- Read the code, logs, and recent changes yourself to find WHY it breaks, not
  just where it shows up. The fix should address the cause.
- When the broken area has a matching domain skill, read it for known traps:
  `saikit:auth-security`, `saikit:payments-webhooks`, `saikit:database`,
  `saikit:backend-patterns`, `saikit:frontend-patterns`,
  `saikit:infrastructure`. Use `ctx7` (Context7)
  for how a library is meant to behave.

## 4. Fix it safely and minimally

- Change the smallest amount needed to fix the real cause. Do not rewrite or
  "tidy up" unrelated things while you are in there.
- Match the project's existing style and conventions, and keep the safety checks
  (allowed, valid input) in front of anything that saves data, sends a message,
  or takes a payment.
- If the same mistake could happen elsewhere, mention it, but only fix beyond
  scope if the user agrees.
- **Before a fix that touches more than a couple of files, or any change to
  stored data, make yourself a way back first.** If the project is tracked with
  git, commit or stash what is there now before you start; if it is not, copy
  the file or files you are about to change. Tell the user, in one plain
  sentence, how to get back to where they were if the fix makes things worse.
  If you cannot make a way back, say so before you change anything: fail closed,
  no safety net means no change yet.
- **Before running a command that deletes or overwrites something and cannot be
  undone**, stop and ask the user in plain words first, even when you are
  confident it is right.

## 5. Confirm the fix against their complaint

- Reproduce the original problem again and confirm it is gone, doing exactly
  what the user described, not just checking that the code runs.
- Run the project's own checks so the fix did not break something else.

## 6. Tell them what was wrong, in plain words

- Explain in plain language what was going wrong and what you changed.
- Tell them how to confirm it themselves.
- If the problem was caused by missing information you needed, say what would
  help next time, kindly. Never blame the user.

**Shape the handback to `technical_level` in the profile.** For
`non-technical`, or when it is unset, the handback is what changed and how to
check it by looking or clicking, never a diff or a list of files. For
`hands-on`, name the files that changed and the one command that confirms the
fix. For `builder`, lead with the diff summary, the paths touched and the
commands to run, and skip restating the complaint back to them. The
per-message rule still wins: if their own message just used code, file names
or commands, answer at that level regardless of what the profile says.
