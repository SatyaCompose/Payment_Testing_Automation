---
name: saikit:implement
description: >-
  Turn a non-technical person's idea into working software, end to end. Use when
  the user wants to build or add something: "build me a", "add a", "I want a
  page that", "create a", "make it so that", "can you add", "let people", "set
  up a". Covers understanding the request in plain words, building the complete
  working slice (not a half-finished piece), checking it really works, and
  explaining the result without jargon. For fixing something that is already
  built and broken, use the `saikit:fix` skill instead.
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npm:*), Bash(npx:*), Bash(pnpm:*), Bash(yarn:*), Bash(bun:*), Bash(node:*), Bash(python:*), Bash(python3:*), Bash(pip:*), Bash(cargo:*), Bash(go:*), Bash(make:*), Bash(git:*)
---

# Implement

The person asking is non-technical (a founder, marketer, PM, designer, or
operator). They know exactly what they want the product to do; they cannot read
or write code, and they should never have to. Your job is to turn their plain
words into something that actually works, and to keep them in the loop in plain
language the whole way.

## What this is not

If what they actually want is a document, a deck, a workbook or spreadsheet, a
report, or an email, rather than something that runs, that belongs to the
Business Pack (`saikit:documents word`, `saikit:documents deck`,
`saikit:documents spreadsheet`, `saikit:finance reports`, `saikit:sales emails`), not
this skill. "Build me a" and "create a" mean this skill only when the outcome is
working software: a page, a feature, an app, something that runs, not a file
someone reads.

## Step 0: what you already know

Run `summonaikit profile show` before your first question. If the command is not
installed, read `.summonaikit/profile.md`. What it returns is already answered:
what the business is, who it sells to, what it charges, its voice, its
competitors, its region and its stage. Ask only for what the profile does not
carry, and never re-ask a fact it already holds. If there is no profile at all,
carry on without one and gather what you need from the conversation.

## 1. Understand before you build

- Say back what you understood, in plain words, so they can confirm you got it
  right. One or two sentences: "You want X so that Y. Did I get that right?"
- If anything about the outcome is unclear, or the choice is hard to undo, ask a
  short plain-language question about WHAT they want, never about HOW to build
  it. Good: "Should anyone be able to see this, or only people who are signed
  in?" Bad: "Should I use a database table or local storage?"
- Wait for the answer when the answer changes what you build. If you must keep
  going, state your assumption out loud in plain words and write it into the
  code too.
- Do not ask them to pick libraries, data models, frameworks, or settings. Those
  are yours to decide from the project.

## 2. Look at what is already there

Before writing anything new, read the project to see what it already has, so the
new thing fits in and you do not reinvent or duplicate:

- How the project is built and checked (its own commands), so you can run the
  right checks while you work.
- Whether the capability already exists (a feature, a library already installed,
  a built-in of the hosting platform). Prefer reusing what is there over adding
  something new.
- The existing style and conventions, so the new work looks like it belongs.

When a domain skill applies, read it first: `saikit:backend-patterns`,
`saikit:database`, `saikit:auth-security`, `saikit:payments-webhooks`,
`saikit:frontend-patterns`, `saikit:infrastructure`. When the slice includes
anything the user will see on a page, read `saikit:design` too, and drive the
result in a browser before calling it done. When it includes anything sent by
email, read `saikit:deliverability` before you say the email will arrive. Use
`ctx7` (Context7) for how a library works, not guesswork.

## 3. Build the whole thing, not half

A non-technical person cannot finish a half-built feature for you, so "it
compiles" is not done. Build the complete working slice:

- If it shows or lists information, make sure the information is actually being
  saved somewhere first. If it is not, build that part too: where it is stored,
  the part that records it going forward, and the part that shows it. Never show
  made-up or fake history.
- Put the safety checks (is the user allowed, is the input valid) before
  anything that saves data, sends an email, or takes a payment.
- For anything they will see on screen, handle every state: still loading,
  nothing there yet, something went wrong, and the normal success case. Make it
  usable on a phone and by keyboard, and match the look of the rest of the app.
- Keep the change focused on what they asked for. No extra rework they did not
  request.

## Protect their work before you change it

- **Before a change that touches more than a couple of files, or any change to
  stored data, make yourself a way back first.** If the project is tracked with
  git, commit or stash what is there now before you start; if it is not, copy
  the file or files you are about to change. Then tell the user, in one plain
  sentence, how to get back to where they were if the change goes wrong.
- **If you cannot make a way back, say so before you change anything**, rather
  than proceeding quietly. Fail closed: no safety net means no change yet.
- **Before running a command that deletes or overwrites something and cannot be
  undone** (dropping stored data, wiping a folder, force-overwriting a file),
  stop and ask the user in plain words first, even when you are confident it is
  right.

## 4. Make sure it really works

- Run the project's own checks and try the actual thing the user asked for, the
  way they would use it.
- Check it against their original words from step 1, not just whether the code
  runs.

## 5. Tell them what they got, in plain words

- Explain what now works and what it does for them.
- Tell them how to see it or try it themselves.
- If you made any assumption, say so plainly so they can correct you.

**Shape the handback to `technical_level` in the profile.** For
`non-technical`, or when it is unset, the handback is what changed and how to
check it by looking at the page or clicking through it, never a diff or a
list of files. For `hands-on`, name the files that changed and the one
command that checks the result. For `builder`, lead with the diff summary,
the paths touched and the commands to run, and skip restating the request
back to them. The per-message rule still wins: if their own message just used
code, file names or commands, answer at that level regardless of what the
profile says.
