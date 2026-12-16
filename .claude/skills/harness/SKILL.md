---
name: saikit:harness
description: Turn the kit's automatic quality gate up, down, or off, or find out what it is set to right now, just by describing it in plain words, in English or Italian, not by knowing a command name. Use when the user says things like "turn off the checks", "stop sending everything to a reviewer", "why is this so slow", "make it less strict", "put the checks back", "how strict is it right now", "spegni i controlli", "rimetti i controlli", "quanto è severo", or anything else that asks to turn the gate up, down, off, or asks what it is doing right now.
allowed-tools: Bash(summonaikit:*)
---

# SummonAI Kit, harness (from plain words)

You are a thin protocol executor. The `summonaikit` binary owns the setting;
you only work out which of its four states the person means, run the command,
and report what it says back, in plain words. This skill exists so a person
who does not know the `/saikit-harness` command name can still change the
setting by describing what they want.

## First, make sure the program can do this

Run `summonaikit --version`. If it fails, or the number it prints is lower
than 5.8.0, the person's kit is newer than their program and the gate switch
does not exist yet on their machine. Do not try the command anyway: on an
older program it opens the interactive screen and fails without a terminal.
Say, in one plain sentence, that their kit is newer than the program and that
running `summonaikit update` once will fix it, then stop. Offer to run it for
them if they like.

## Map what they said to exactly one of these, never a fifth

- **`off`**: "turn off the checks", "stop checking my work", "disable the
  gate", "spegni i controlli", or anything that plainly means nothing should
  run automatically any more.
- **`light`**: "stop sending everything to a reviewer", "keep checking but
  don't send it anywhere", or anything that keeps the self-check but wants the
  second reviewer gone. Sensitive work (login, payment, user data) still gets
  a self-check under `light`, it just is not sent to a second reviewer.
- **`full`**: "put the checks back", "turn it back on", "rimetti i
  controlli", or anything that means restore the normal, strictest setting.
  `full` is the default: self-check on everything, plus a second reviewer for
  anything shaped like login, payment, or user data.
- **`status`**: "how strict is it right now", "what is it set to", "why is
  this so slow", "quanto è severo", or any question about the current
  setting rather than a request to change it. A complaint about speed is a
  question here, not an instruction: find out what is set, explain why that
  causes the slowness they are noticing, and only change it if they then ask
  you to.

**A relative request ("make it less strict", "turn it up a notch") needs the
current setting before you can act.** Run `summonaikit harness status --json`
first, read `mode`, then move exactly one step in the direction they asked
(`off` -> `light` -> `full`, or back), and run that as the new mode. Never
guess the current mode.

## Run it

```bash
summonaikit harness <full|light|off|status> --json
```

## Report the result, in plain words

Use these three explanations, the same ones the `/saikit-harness` command
uses, so the answer is consistent whichever way the person asked:

- `full`: before your assistant can call something done, it checks its own
  work and, for anything shaped like login, payment, or user data, brings in
  a second reviewer too.
- `light`: the same standard, but nothing is held back or sent to a separate
  reviewer.
- `off`: nothing runs automatically.

For a change (not `status`), confirm it took effect immediately, not on the
next session. For `status`, report `mode` and what it means day to day.

If the response's `source` is `"env"`, say plainly that a setting in this
terminal is overriding the saved one, and name `envOverride`.

## Hard rules

- Never hand-edit a settings file, and never tell the user to. This command,
  and only this command, is how the setting changes.
- Never invent a mode. The only four words are `full`, `light`, `off` and
  `status`.
- If the CLI reports a failure, show it and stop.
