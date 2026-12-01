# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This is a personal workstation configuration repository based on Pivotal's workstation project. It automates the setup of a macOS development environment with custom configurations, scripts, and tooling.

## Installation & Setup

```bash
# Full installation
make install

# Individual components
make homebrew          # Install Homebrew packages
make git              # Configure git settings
make git-aliases      # Setup git aliases
make configurations   # Link configuration files
make osx-configurations # Setup macOS preferences
make nix              # Setup Nix package manager
make claude-code      # Install the Claude Code CLI (official installer)

# Optional flags
NO_BREW=true make install  # Skip homebrew installation
DEBUG=true make install    # Enable debug output
```

## Repository Structure

### Core Components

- **`lib/`** - Installation scripts that configure the development environment
  - `homebrew.sh` - Installs Homebrew and packages from Brewfiles
  - `git.sh` - Configures git global settings and aliases
  - `configurations.sh` - Sets up dotfiles, shell configs, PATH, and symlinks configuration files
  - `osx-configurations.sh` - Configures macOS system preferences
  - `nix.sh` - Sets up Nix package manager
  - `claude-code.sh` - Installs the Claude Code CLI with `curl -fsSL https://claude.ai/install.sh | bash`; skips when `claude` is already installed
  - `claude-configs.sh` - Links Claude settings, global CLAUDE.md, hooks and statusline; runs `skills-bundle`. Auto-memory is off (`autoMemoryEnabled: false`)

- **`bin/`** - Custom utility scripts (50+ scripts) added to PATH
  - Git workflow: `cleanup-branches`, `cleanup-worktrees`, `delete-branch`, `worktrees`, `new-worktree`
  - AI-powered: `autodiff`, `autorefactor`, `claude-cost`
  - Development: `bosh-*`, `cf-*` scripts

- **`assets/`** - Configuration files and dotfiles
  - `aliases.bash` - Custom bash aliases loaded globally
  - `tmux.conf` - tmux configuration
  - `gitignore_global` - Global git ignore patterns
  - `config/nvim/` - Neovim configuration
  - `config/ghostty/` - Ghostty terminal configuration
  - `work/Brewfile` - Work-specific Homebrew packages
  - `personal/Brewfile` - Personal Homebrew packages

## Key Architecture Patterns

### Installation Flow

1. **Makefile** orchestrates the installation by calling scripts in `lib/`
2. Each `lib/*.sh` script is independent and can be run separately
3. Scripts use `lib/common.sh` for shared functions like `add_to_profile`
4. Configuration is split between work and personal profiles via separate Brewfiles

### Shell Configuration

The setup configures both bash and zsh:
- Links `~/.zshenv -> ~/.bash_profile`; `add_to_profile` appends to `~/.zprofile` (read by zsh login shells), skipping any line whose text already appears in the file
- Default shell uses vi mode keybindings
- On macOS, interactive zsh login shells outside tmux open `bin/terminal-start`, a gum picker: `local` attaches tmux session `base`; each literal `Host` alias in `~/.ssh/config` (no patterns, no dotted names) sshes there and attaches its tmux `main`, or a login shell if it has no tmux. Esc gives a plain shell. Without gum or any host it goes straight to local tmux
- PATH includes: `~/workstation/bin`, `~/bin`, `~/.local/bin`, coreutils

### tmux Session Restore

tmux-resurrect and tmux-continuum save the tmux layout periodically
(`@continuum-save-interval` in `assets/tmux.conf`) and restore it when the
tmux server starts, so a reboot plus picking `local` in a new terminal brings back every session,
window and pane. Panes that were running `claude` reopen their conversation:
- The `tmux-pane-session` hook (`assets/claude/hooks/`) tags the pane with `@claude_session` and `@claude_cwd` on SessionStart and clears them on SessionEnd. Only the claude that is the pane shell's direct child (or the pane's own process, as with `exec claude`) tags it, so a nested `claude -p` or a background session cannot. peon-ping also uses the tag: only the tagged claude rings the terminal bell when a turn finishes.
- `bin/claude-tmux-session save` (resurrect post-save hook) snapshots the tags to `${XDG_DATA_HOME:-~/.local/share}/tmux/resurrect/claude-sessions`
- `bin/claude-tmux-session resume` runs in each restored claude pane: `cd <cwd> && claude --resume <id>`, or the `claude --resume` picker when the pane has no saved conversation. Original CLI flags (`--model` etc.) are not restored.

### Claude Session Search (Ctrl+Shift+R)

Ctrl-R for Claude conversations. Ghostty sends Ctrl+Shift+R as `M-R` (terminals otherwise send it as plain Ctrl-R); tmux binds `M-R` to a popup running `bin/claude-search`:
- The list is every transcript in `~/.claude/projects/*/*.jsonl`, listed newest first. fzf filters it in `--exact` mode (every space-separated word must appear as typed; case-insensitive unless the query has an uppercase letter) and ranks matches by score, ties newest first. It searches the date, project and title shown plus every user prompt and the first 300 characters of each assistant reply. The index is a per-transcript cache in `${XDG_CACHE_HOME:-~/.cache}/claude-search`, rebuilt only for transcripts newer than their entry; the first run reads everything (~20s), later runs take under a second.
- Running sessions (`~/.claude/sessions/<pid>.json` whose pid is still a claude or node process) are marked ●; enter jumps to their tmux pane, or, for one running outside tmux, says to fork it with ctrl-f instead. Enter on a finished one resumes it (`cd <first cwd> && claude --resume <id>`), typed into the pane Ctrl+Shift+R came from when it sits at a shell prompt, else in a new window. ctrl-f resumes a copy with `--fork-session`.

### Git Configuration

- **Default branch**: `main`
- **Git duet** enabled globally for pair programming
- **Extensive aliases** defined in `lib/git.sh`:
  - `git st` - status
  - `git di` - diff with color-words
  - `git br` - branches sorted by commit date
  - `git lg` - pretty log graph
  - `git up` - pull with rebase and autostash
  - `git amend` - amend without editing message
- **Git-authors file**: `~/.git-authors` for git-duet configuration

### Worktree Management

**Standing rule: never edit a tracked file in the main checkout. Use
`EnterWorktree` before the first such edit, always.** This applies to file
edits, not just branch creation, and there is no size exception — a one-line
fix needs a worktree too. The `worktree-guard` PreToolUse hook enforces a
narrow slice of this (it blocks branch-creating `git` commands outside a
worktree), but the rule is broader than what the hook can detect.

Untracked and local-only files are the only things safe to edit in place, and
still warrant a heads-up to the user.

Why there is no "trivial fix" carve-out: edits stranded on `main` block
`git pull` and collide with incoming merges. A conflict resolved in favour of
the upstream side silently discards the local edit, which is how a settings
block was lost once already.

The repo uses git worktrees extensively with dedicated scripts:
- `worktrees` - Interactive worktree selector with tmux integration (changes all panes)
- `new-worktree` - Creates new worktree in `../worktrees/` directory
- `cleanup-worktrees` - Removes worktrees for merged/gone branches
- `cleanup-branches` - Deletes merged or gone local branches

### AI Integration

The workstation includes simple AI-powered scripts:

**AI Scripts** (use `sgpt` or OpenAI API):
- `autodiff` - Generates PR descriptions from diffs
- `autorefactor` - Refactors code using clean code principles
- `autocommit` - Auto-generates commit messages (alias in `aliases.bash`)
- `autoreset` - Soft resets and re-commits with new AI message

### Claude Code: three repos

This repo is public, so it holds only public-safe tooling. Claude Code content
is split across three repos:

| Repo | Visibility | Holds | Local clone |
|---|---|---|---|
| `bonzofenix/workstation` (this) | public | `bin/`, `lib/`, dotfiles, `assets/claude/` settings, global CLAUDE.md, hooks, statusline | `~/workstation` |
| `bonzofenix/skills` | public | general-purpose skills + the `Skillfile` | `$SKILLS_DIR` (`~/workspace/skills`) |
| `bonzofenix/memory` | private | memory, work skills, `Skillfile.local`, anything private | `$MEMORY_DIR` (`~/workspace/memory`) |

**Never add private content here**: memory, hostnames/IPs, employer-specific
details, private repo names. They go in the memory repo. Two guards back this
up:
- `bin/leak-check` runs as the pre-commit hook (`make git` sets
  `core.hooksPath .githooks`) and blocks added lines matching the private
  `leak-denylist.txt` in the memory repo.
- `bin/lint` (CI) fails if `assets/claude/settings.json` gains an
  `autoMode.environment` block or `assets/claude/memory` reappears. Auto-mode
  environment context is per project: it belongs in that project's
  `.claude/settings.local.json`.

**Skills and plugins are declarative.** The `Skillfile` in `bonzofenix/skills`
(Brewfile-style: `marketplace`, `plugin`, `collection`, `skill` lines) lists
everything in use; `Skillfile.local` in the memory repo adds private entries.
`bin/skills-bundle`:
- `install` - clone missing repos, link skills un-namespaced into
  `~/.claude/skills`, fetch pinned third-party skills into
  `~/.claude/skills-vendor/`, install plugins, prune stale links it owns
- `check` - report drift (exit 1 if anything listed is missing)
- `dump` - print a Skillfile of what is installed now

To add a skill or plugin, edit the Skillfile, not `~/.claude`, then run
`skills-bundle install`. Runs automatically in `make claude-configs` (part of
`make install` and `make install-linux`, run last); if anything could not be
installed it lists the failures and exits non-zero, which fails `make` too.

## Common Development Patterns

### Working with Scripts in bin/

When modifying scripts in `bin/`:
- Scripts use `#!/usr/bin/env bash` or `#!/bin/zsh` shebangs
- Many scripts use `set -euo pipefail` for strict error handling
- Interactive scripts use `gum` for user prompts and confirmations
- Some scripts source `~/workstation/bin/common.sh` for shared functions

### Modifying Configuration

1. **Shell aliases**: Edit `assets/aliases.bash`
2. **Git config**: Modify `lib/git.sh` or run git config commands directly
3. **TMUX**: Edit `assets/tmux.conf`
4. **Neovim**: Edit files in `assets/config/nvim/`
5. **Homebrew packages**: Edit `assets/work/Brewfile` or `assets/personal/Brewfile`

After changes to assets, re-run `make configurations` to apply.

### Environment Variables

Key environment variables set by the installation:
- `EDITOR=nvim` - Default editor
- `GIT_DUET_GLOBAL=true` - Git duet works globally
- `GIT_DUET_SET_GIT_USER_CONFIG=1` - Duet sets git user config
- `HISTCONTROL=ignoredups` - Only ignore duplicate commands in history
- Infinite bash history saved to `~/.bash_eternal_history`

## Important Notes

- The workstation uses **`main`** as the default branch
- Git workflow scripts filter out `main`/`master` as protected branches
- New terminals ask where to open (local tmux or an ssh host) when gum and ssh hosts are available
- Direnv and devbox are configured for per-project environments
- GitHub Copilot is installed for Neovim
- The setup creates a symlink `~/icloud` to iCloud Drive folder
