# Topline plugins

The Topline plugin for Claude Code and Codex: build and deploy Topline apps, and use your workspaces, chats and company knowledge.

## Claude Code

```sh
claude plugin marketplace add topline-build/topline-plugins
claude plugin install topline@topline --config topline_url=https://<your-account>.topline.build
```

Or in a session: `/plugin marketplace add topline-build/topline-plugins`, then install `topline` from `/plugin` and enter your Topline address when asked. Your address is in Topline Developer Access.

Node.js and npm are required. Start a new Claude Code session: your browser opens to sign in to Topline, and the Topline tools load after you choose Allow. On a computer with no browser, open the address the Topline server prints.

Turn on auto-update for this marketplace in `/plugin` > Marketplaces to get new versions.

## Codex

```sh
codex plugin marketplace add topline-build/topline-plugins
codex plugin add topline@topline
npx -y @topline-build/harness-mcp@0.9.45 login --url https://<your-account>.topline.build
```

Codex doesn't ask for an address when it installs a plugin, so sign in once with the last command, using your Topline address from Developer Access. The plugin uses the address in `~/.topline/account` when that file exists (the Developer Access setup writes it), else the one Topline account this computer is signed in to. When it can't tell which account you mean, it stops and prints the command that picks one. Start a new Codex chat afterwards. The plugin runs the newest Topline helper by itself. Run `codex plugin marketplace upgrade` to get new skills. Don't also keep a hand-added `[mcp_servers.topline]` in `~/.codex/config.toml`: it replaces the plugin's server, and setting `enabled = false` on it switches the plugin's server off too. Delete it instead.

## Company memory check

The plugin has one hook. After a turn where you state a decision, rule, owner or correction ("remember…", "going forward…", "no, actually…"), it asks the agent to search Topline memory and save what you asked it to remember, in your words, or to ask you first. It stores only whether a check is due, never what you typed. Node.js is required. Codex runs plugin hooks only after you review and trust them in `/hooks`; Claude Code runs them when the plugin is enabled.

This repository is generated from Topline's source. It holds public setup files and skills only: no account addresses, tokens or user content.
