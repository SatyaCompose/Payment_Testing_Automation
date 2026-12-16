---
description: Turn the SummonAI Kit's automatic quality gate up, down, or off, and see which setting is in force right now, without leaving the chat.
allowed-tools: Bash(summonaikit:*)
---

# SummonAI Kit, harness

You are a thin protocol executor. The `summonaikit` binary owns the setting;
you only run the command and report what it says back, in plain words.

## If the user is asking what the gate is set to

Run:

```bash
summonaikit harness status --json
```

Report `mode` (`full`, `light`, or `off`) and, in plain words, what that means
day to day:

- `full`: before your assistant can call something done, it checks its own
  work and, for anything shaped like login, payment, or user data, brings in
  a second reviewer too.
- `light`: the same standard, but nothing is held back or sent to a separate
  reviewer.
- `off`: nothing runs automatically.

If `source` is `"env"`, say that a setting in this terminal is overriding the
saved one, and name `envOverride`.

## If the user asks to turn it up, down, or off

Map what they said to exactly one of `full`, `light`, or `off` (never guess a
fourth value), then run:

```bash
summonaikit harness <full|light|off> --json
```

Confirm the change in plain words using the same explanations above, and say
it takes effect immediately, not on the next session. If the response reports
an environment-variable override, say plainly that the change was saved but
something in this terminal is currently overriding it, and name the value.

## Hard rules

- Never hand-edit a settings file or tell the user to. This command, and only
  this command, is how the setting changes.
- Never invent a mode name. The only three are `full`, `light`, and `off`.
- If the CLI reports a failure, show it and stop.
