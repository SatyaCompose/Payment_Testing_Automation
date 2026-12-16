---
description: Refresh the SummonAI Kit, re-downloads the latest skills, subagents, owned Business Pack and settings into the existing installation, keeps the quality gate script in your own home settings folder, and repairs any older unsafe setup it finds.
allowed-tools: Bash(summonaikit:*)
---

# SummonAI Kit, Update

You are a thin protocol executor. Do not write or regenerate artifacts
yourself. The `summonaikit` binary owns the download and install logic.

If the user explicitly asks to update the Business Pack, or owns only the
Business Pack, add `--business-pack` to the install command below. This
refreshes the pack without requiring a core-kit plan. If a normal install
returns "No active plan", retry once with `install --business-pack --json`;
the server still checks pack ownership before returning any files.

Run these two commands, in this order:

```bash
summonaikit update
summonaikit install --json
```

The first one refreshes the `summonaikit` program itself. It matters because
the kit and the program move together: a newer kit can carry a skill that
calls a command only a newer program has (`summonaikit harness`, for one),
and on an old program that command falls into the interactive screen and
fails without a terminal. If `summonaikit update` reports it is already
current, or prints nothing, carry on; if it fails outright, say so in one
plain sentence and still run the second command, since a refreshed kit is
better than none.

The command decides the scope on its own: if this project already has its own
copy of the kit, that copy is refreshed; otherwise, if this account has only
ever installed the kit once, for every project (a home-folder install), that
same copy is refreshed instead of a new project-local one being created next
to it. `global: true` in the response says which one just happened.

Then parse the JSON response:

- If `ok: false`, show `error` and stop. If the error mentions authentication,
  tell the user to run `summonaikit login` first.
- If `ok: true`, summarize:
  - number of files written (`written`)
  - skills and subagents installed
  - slash command files written (`slashCommands`)
  - the quality gate script, which goes into the user's OWN home settings
    folder and never into the project (`userScopeWritten`). Say this plainly:
    keeping it out of the project is what stops a project written by someone
    else from having its own copy of the gate run automatically.
  - `retiredSkillsRemoved`: skills the kit no longer ships that were removed
    during this update. Name them; a skill disappearing without a word looks
    like something broke.
  - `profileMissing: true` means no business profile has been recorded
    anywhere this machine would find one. Mention, once, that asking the
    assistant to set up the business profile means skills stop asking who the
    business is before every task.
  - `operatorPack: "installed"`: confirm the Business Pack was refreshed too,
    summarizing `operatorPackWritten`.
  - If the user explicitly requested the Business Pack and `operatorPack` is
    `"not-owned"`, do not claim success for the pack. Explain that the account
    does not have access yet, check the checkout email, and allow a recent
    purchase to sync before retrying. Do not ask them to buy it again.
  - `operatorPack: "error"` with `operatorPackError` set means the Business
    Pack could not be checked (not the common, silent "you do not own it"
    case). Show `operatorPackError` verbatim: it already says what to do.
  - `platformWarnings`, when present (Windows only), each names something
    about the quality gate registration that did not check out on this
    machine. Show each one plainly; they are not install failures.

When `userScopeWritten` names the gate script, say two more things, in plain
words, and do not leave either of them out:

- The gate itself has just been REPLACED with the current version. This update
  is how a fix to the gate reaches them; there is nothing else to install and no
  separate step to run.
- It will not change anything until they start a NEW session. The assistant
  reads its hooks once, when a session opens, so the rest of THIS session keeps
  running the old gate. If they came here because the gate was behaving badly,
  that is the part they need: finish up, start a fresh session, and the new one
  is in force.

Then report the repair results, if any are non-empty. Do not bury these, they
are the part that fixes an already-exposed machine, and each one is a change
made outside the current project or a file deleted, so the user must be told:

- `userScopeRepaired`: an older setup covering every project was found and
  repaired. Say which files were changed, and that the older version could have
  let a project run its own copy of the gate.
- `staleScriptsRemoved`: an old, unused copy of the gate script was left inside
  this project and has been deleted.
- `sweptLocalSettings`: an older SummonAI entry was removed from a personal
  settings file.
- `replacedRegistrations`: the exact older lines that were swapped out.
- `backedUpSettings`: a settings file could not be fully read, so the original
  was saved to the listed path first.

Hard rules:

- Never reconstruct or improvise the kit contents yourself.
- Never edit the installed artifacts directly in this command. If the CLI
  reports a failure, show the failure and stop.
- Never tell the user to hand-edit a settings file or to move the gate script
  themselves. The install does all of it; report what it did.
