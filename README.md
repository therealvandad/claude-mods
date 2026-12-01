# claude-mods

51 mods for the Claude desktop app's Code tab and Claude Code. This is an unofficial hobby project, not affiliated with or endorsed by Anthropic.

**Read before installing.** A mod is code that runs inside your session with your permissions: it can see tool calls and prompts, and some run commands such as `git`. Read a mod's code before you install it. These mods were written with Claude and have had little real-world use.

## Install

Run in a Claude Code session:

```
/plugin install cockpit --marketplace therealvandad/claude-mods
```

Start with the set below. `cockpit` needs `motion` and `settings`; install those too if they are not added for you.

## The set in daily use

| Mod | What it does | Tests |
| --- | --- | --- |
| `cockpit` | One tabbed cockpit pane (overview, tool timeline, files, todo, history, errors, links, palette) plus a git/spend band, forecasts, shelves and pins | 112 |
| `helpers` | Quiet helpers: plain-words approvals, delete preview, secret, commit and upload guards, changes and steps panels, time and cost under replies, welcome-back summary, right-click extras, notes and /quietmode | 33 |
| `sidekick` | Claim checker, loose ends, standing rules, prompt queue, daily summary, project card, running servers, file rewind, sensitive-file and branch warnings, right-click teach and prove | 8 |
| `studio` | A whiteboard Claude can draw on, a creature above the message box, a task board, before and after views, a note of installs, deletes and websites, a morning briefing and optional reply summaries | 88 |
| `motion` | Calm motion for the interface: eased gauges, number tickers, status typing and pulse, tool-row shimmer and check pops, spring timer ring, idle breathing, test celebration, and a /motion on\|off switch | 26 |
| `settings` | Shared look-and-feel settings (accent, density, icons, preset) that other mods can read; /cfg to change them | 46 |
| `mod-manager` | Front door for a collection of mods and other Claude plugins: catalog, installed list, bundles, remote update check, and install/enable/disable/update/uninstall command lines you can copy or run after a two-step confirm | 108 |
| `tool-guard` | Blocks risky tool calls, badges commands by risk, and shows a pass/fail card under test runs | 3 |
| `safety-pro` | Safety and power workflow: dry-run, allowlist, hard budget, loop breaker, protected paths, opt-in checkpoints with confirmed rollback, pre-commit check, auto-compact, handoff note and a block log | 11 |
| `controls` | Trust and transparency: what every mod can do, outbound-host and folder ledgers, rule tester, temporary allow, per-project profiles, incident mode and a guard self-test, around tool-guard and safety-pro | 33 |
| `control-kit` | Control surface for the other mods: one master quiet switch with exact restore, panic and safe mode, pause or snooze a mod for a while, previews and two-step confirms for bulk changes, undo, a read-only lock, a command palette, a permission summary, an audit log, a Bash block list, row pinning and ordering (/kc) | 79 |

### What `cockpit` adds

- A chat look: `/bar chat roomy|clean|off`
- Premium looks with an animated backdrop, frosted glass, message cards and a step bar: Aurora Glass, Midnight Pro, Editorial, Obsidian Gold, Abyss, Ember Dusk, Liquid Chrome, Deep Space, Neon City, Forest Mist, Liquid Glass, Amber Terminal, Candy Pastel (`/bar colors aurora`)
- Plain color themes: paper, midnight, contrast, nord, forest, ocean, rose, mocha, sunset, lavender, graphite, mint, berry, sand, solar. `/bar colors app` brings back the app's own
- The backdrop of a premium look reacts: it lights up while Claude works and turns green or red with test results (`/bar living on|off`)
- A shooting star when a task finishes and confetti when failing tests start passing (`/bar star|confetti on|off`)
- Colors that follow the time of day, a theme for each project, or a different look each day (`/bar daytime|perproject|daily on|off`)
- A **Surprise me** button and `/bar surprise` that pick a random premium look
- More soundscapes while Claude works: `/bar sound lofi`, `thunder`, `space` or `train`, beside hum, rain, ocean, forest and cafe
- `/bar atmosphere` adds a layer over a premium look: northern lights, a starfield that speeds up while Claude works, seasons (snow, petals, fireflies, leaves), weather that follows your tests, a constellation that grows with each action, a grid floor that pulses on tool calls, a lava lamp, faint code rain, a sky that follows your clock, a city at night, underwater light and bubbles, drifting mountains, a planet whose ring fills as the task's steps finish, or a campfire that grows with your days in a row


- Soundscapes: `/bar sound hum|rain|ocean|forest|cafe`
- Your own look from two colors: `/bar mylook #ff8800 #00aa88`. Soft sound, off by default: `/bar sound on`, then press the speaker in the title bar
- Options for the premium looks: `/bar size small|medium|large`, `/bar glass clear|frosted|solid`, `/bar corners soft|sharp`
- Right-click a reply or selected text: explain simpler, shorter, how to test it, pin it
- Notes under rows (tested or not tested edits, why a command failed, how long a slow one has run): `/bar rows on|off`
- A step line under the working row while Claude has a task list
- A one-line row above the message box, and a Home panel: `/cockpit`
- Hide its row and pop-ups: `/clean`

### What `helpers` adds

- Sounds: done, Claude is waiting for you (a question, a plan, or stopped until you answer; permission pop-ups make none), failed tests or build, and tests passed. `/helpers sounds` plays them all, and the settings panel has a test button for each. A tick for each finished task step rises in pitch, and a whoosh plays when a push goes through

- Volume in four steps and quiet hours (`/helpers volume low`, `/helpers quiet 22-8`)
- A plain-words line under permission prompts, and what a delete would remove
- Holds a prompt that looks like it contains a key, and a commit that would include `.env` or key files
- Checks what an upload would send (`git push`, release and gist files, `curl`, `scp`, `rsync`) and holds it if it finds a key, a secret file, your home folder path or your email; `/helpers allow-upload` lets one through. It only sees commands Claude runs
- `/changes` (diffs, commit message request, your test command), `/steps`, `/mynotes`
- Under replies: time and cost, a summary after long tasks, and Claude's closing question
- Buttons under the newest reply: Simpler, Shorter, Translate and Good / Not good. They only put a request in the message box; ratings stay on your computer
- Right-click extras and your own actions: `/shortcut add <name> = <what to ask>`
- `/helpers` switches parts on and off; `/quietmode` hides the extras

### One settings panel

`/mmsettings` (from `mod-manager`) shows the switches of the mods above in one place. Each mod draws its own section. It has one-press presets (Calm, Careful, Everything), a search box, a picture of each premium look and dropdowns for theme, text size, glass and corners.

`/mmstore` is a store front for the collection: an animated banner, search, categories, featured bundles and a picture card for each mod. Its buttons only put a command in the message box; nothing is installed until you confirm it, and the guard mods have no off button.

### What `sidekick` adds

- Flags "tests pass" claims when no test ran, and collects "not verified" and "for later" sentences
- `/sidekick`: loose ends, standing rules, a prompt queue, today's summary, a project card, running servers
- Right-click: prove it, teach me, quiz me, make a rule, explain an error, put edited files back
- Warnings for sensitive files, the main branch, generated or very large files, long chats and usage limits

### What `studio` adds

- A whiteboard tool Claude can draw diagrams on
- `/go`, or the **All tools** button beside the creature: a searchable launcher for the tools of your switched-on mods, with your most used on top
- `/whatsnew [folder] [7d|30]`: release notes from a project's git history, sorted into new, fixed and changed, with a chart of commits per day for the last 14 days
- Animated banners, cards and creature (switch: "Animations: banners, cards and creature" in `/mmsettings`)
- A small creature above the message box: pick a cat, fox, axolotl, robot, dragon or blob with `/creature`
- The creature walks while Claude works, can be petted and named (`/creature pet`, `/creature name Biscuit`), and unlocks hats as you finish tasks
- A progress strip above the message box while Claude works: a slim line normally, a big card on hover (click keeps it open) with the step ring, time so far, a time-left guess and a colored timeline of the task
- `/trophies`: six tabs. Profile (a card with your creature, a title that grows with your level and a trophy shelf of up to five badges you choose), Quests (three daily quests and a weekly challenge for extra XP), Records (personal bests), Badges (a wall of thirteen badges, levels and streaks), Stats (your busiest hours, words written by you and by Claude, the languages Claude edited, your favourite tool this month and files created) and Year (five slides of your year so far). Rename any rank with `/trophies rank 3 Code Wizard`
, with a confetti card at your 100th task (switch: "Badges, levels, streaks and quests"). Counts are kept on your computer; only word counts are kept, never the text

- Every panel shares one look: the same ground, cards, accent stripe, type sizes and width
- Moments under tool rows that play once: a stamp on a commit, a paper plane on a push, a squashed bug when failing tests go green, floating +1s with the count when tests pass, a checkmark for a finished step, sparkles on a new file, a file breaking apart when deleted and a lightning flash when a command fails; plus a level-up card above the message box (switch: "Moments under tool rows")
- `/goodbye`: a card with your creature waving and today's tasks, files, passing test runs and streak
- Each creature makes its own noise when you pet it (switch: "A noise from the creature when you pet it")
- Reply extras: long replies show their reading time with Star (`/starred` lists them), Collapse, Contents and Present (`/present`: one section at a time in large text); bold choices in a closing question become buttons that fill the message box (switch: "Reply extras")

- `/games`: Snake and 2048 played with the arrow keys, a bug shooter whose enemies are commands that failed, an idle farm that grows with every tool call Claude makes (harvest for coins, buy more plots), a hidden secret for those who know the famous code,
 a spin wheel that picks from your open to-dos or `/spin a, b, c`, coin and dice (`/flip`, `/roll 2d6`), and guess how long a task takes from buttons on the progress strip, scored when it ends (switch: "Guess how long a task takes")




- After a long or busy task, a finish card opens with time, files edited, actions and the last test result, with fireworks (switch them off in `/mmsettings`)
- `/board`, `/compare`, `/changed`, `/brief`: task board, before and after, installs and deletes and websites, where a project was left
- Warnings boxed above replies, a failing-test checklist (`/failing`), a chart tool for Claude (`/chart`), a code city (`/city`)
- A focus timer with breaks (`/pomodoro`), a stretch reminder (`/breaks`, off by default), a task garden (`/garden`)
- Collected links (`/links`) and commands that worked (`/ran`); a to-do list you and Claude share (`/mytodo`)
- An optional one-line summary above long replies (off by default; it calls a model, which costs extra)

## Everything else

These are extras. Many overlap, and installing them all at once makes the app cluttered.

| Mod | What it does | Tests |
| --- | --- | --- |
| `add-kit` | Project and code companion: repo scorecard, test/flaky/coverage/build/error trends, TODO board, command history, snippets, dependency and hygiene checks, ports and processes, log tail, distraction log, meeting and presentation modes. Read-only shell only. Every command starts with ad. | 82 |
| `add-two` | Git graph, release notes and changelog, PR checklist, docs search, disk usage, onboarding and cheatsheets, plus learning tools (paths, flashcards, quiz, glossary), design logs, handoff pack, mod ratings, theme gallery and a sharing guide. Read-only shell, no network. Every command starts with ae. | 89 |
| `alerts` | One quiet notifier for this mod's notices: priority levels, digest, snooze, quiet hours, per-category mute, history, waiting-on-you band, deadline, cost, rate-limit, context, idle, disk and network alerts (all /al commands) | 43 |
| `anim-extra` | Settings hub pane (every mod's help command, presets, enable/disable list, aliases, band order), extra animations (skeleton, ripple, urgent edge glow, day-night strip, reduced-motion previews), and customizing: language, thresholds, file glyphs, alert rule builder, recipes, mod ratings (all /ax commands) | 68 |
| `anim-more` | Twenty more calm, state-driven terminal animations (pop-in hint, breathing glow, underline draw, button squish, staged toast, wave, spinners, typewriter, marquee, pulsing badge, spend drip, growing plant, rain, fireworks, balloons, page flip, dial, pendulum, walking pet, rocket) on one shared ticker, with a lab pane at /aylab and /ay | 69 |
| `animations` | Fourteen state-driven terminal animations (heartbeat, context tank, coin drop, sparkline draw-in, sliding tab underline, error shake, commit confetti, flip clock, badge flash, sky strip, skeleton shimmer, conveyor queue, ink-spread edits, ambient waves) on one shared ticker, with a lab pane and /anim | 42 |
| `assist` | Quiet helpers that fill the prompt box and never send: next-step chips, stuck detector, explain-error chip, retry, context compressor, smart paste label, file finder, command recall, recap, pre/post-flight checklists, bug-report and handoff drafts, reading time, skimmer, question bank, shortcut coach, error museum and fix library (all /as commands) | 54 |
| `assist-more` | More helpers: environment doctor, project card, run-books, time estimates, split and decide helpers, risk and typo nudges, undo guide, plain-language mode, contrast checker, profiles, quiet hours, own sounds, sprite and goals. Every command starts with am (/am lists them). | 35 |
| `band-tidy` | Tidies the area above the prompt: keeps a short list of rows, hides the rest, and lets you choose with /tidy | 5 |
| `charts` | Twenty text charts (donut gauges, 24h clock, treemap, heatmap, Gantt, flame, mini-map, radar, scatter, burndown and more) in one tabbed pane, drawn with block, braille and box characters from this session's recorded tool calls | 74 |
| `charts-more` | More text charts (histogram, box plot, context ring, thermometer, fuel gauge, speedometer, battery, tag cloud, note network, folder tree, area, candlestick, pie bar, before/after slider) in one picker pane, with quiet state-driven animations | 34 |
| `control-two` | Quick controls and diagnostics: toggles for motion, calm, sounds and recording, row visibility rules, backups and restore of your feature switches, a two-step reset, read-only update checks, health lights, error log, hook timing and order, storage meter, command conflicts, dependency graph, changelog, diagnostics text and notes per mod (prefix kx) | 80 |
| `custom-two` | Customizing, part two: colours per file type, a branch accent, event sounds, greetings and tips, empty states and pane titles, date ranges, saved filters and searches, report templates and exports, a hotkey map, a theme from a logo colour, icon sets, easing curves, a look schedule, focus modes, do-not-disturb, row-hiding rules, bundles, a checklist, a glossary and macros | 67 |
| `debug-kit` | Debugging helpers: failing-test focus, bisect guide, stack-trace explainer, repro recorder, flaky/coverage/timing/snapshot test insights, log tail, error clusters, hypothesis board, breadcrumbs, env snapshot, port finder, mock map, crash-loop and regression guards, postmortem draft | 47 |
| `delight` | Small delights, all off by default except the gallery and /dl help: theme and sound of the week, fortune cookies, mini-games, pet wardrobe preview, milestone postcards, rare compliments, mod gallery, tour, changelog and usage heat (/dl lists the commands) | 47 |
| `extras` | Screen-share masking, away digest, smart alerts, prompt linter, session health, per-tool cost, replay scrubber, command cheatsheet, auto-title and a read-only snapshot browser | 31 |
| `finish-kit` | A style studio: live vector previews of finishes (grays, tones, surfaces, type, data palettes, icons) on sample cards, and commands that apply a finish with one theme call. Nothing is applied until you type a command | 62 |
| `git-kit` | Read-only git helpers: commit-style learner, branch names, PR drafts, changelog, status map, merge preview, stash/worktree/submodule views, repo health and merge readiness. Every command starts with gk. | 55 |
| `layout` | How things are drawn: zen mode, split view, floating note, sticky headers, collapsible sections, width and density controls, error and long-output banners, icon packs and a colour legend | 31 |
| `layout-kit` | A customizable dashboard builder: one pane of tiles (calls, errors, files, spend, context, time, todos and your own text, number and formula tiles) with named pages, saved and per-project layouts, snippets, aliases, templates, rules, badges and goals. Affects only its own pane. | 87 |
| `learning` | Learning tools: glossaries, flashcards with spaced repetition, learning log, reading list, architecture map, skill tracker, explainer prompt-fillers and opt-in mentor, rubber-duck and beginner modes (/ln lists the commands) | 25 |
| `look-and-sound` | Sound cues when a turn finishes or fails (the Dusk ink theme is off) | none |
| `looks` | A /look picker: no theme by default, then opt-in palettes (paper, nord, solarized, sepia, high contrast, seasons, time of day, per project, per model) and subtle moving backdrops | 18 |
| `notes` | Searchable notes archive: per-folder notes with tags, links, snippets, command cookbook, daily journal, reminders, recurring tasks, backup and restore (commands start with nt) | 39 |
| `personality` | Quiet, switchable fun: mood status, streaks, badges, a tiny pet, greeting, tip of the day, focus sprints and a weekly report (/fun on\|off) | 37 |
| `prefs` | A second set of shared preferences (formats, language, time zone, toasts, charts, data, per-mod tables) that other mods can read from one atom, with formatting helpers, a Preferences pane, import and export, undo, per-project and per-branch layers, and work/home/demo profiles; /pf | 156 |
| `progress` | Progress and achievement: goals with a daily bar, weekly ring and confetti, milestone ladder, XP, streak calendar with freeze days, projects and checklists, learning, skill tree, habits, personal bests, journal, focus and momentum, backlog, ship log and test metrics (all /pg commands) | 38 |
| `progress-more` | Progress extras in one pane: quality trend, review bar, refactor/migration/upgrade trackers, test debt, docs coverage, cleanup meter, intentions, wrap/plan/win/share cards, season goals, and your own tips, prompt templates, toast rules, retention, tiles and number formats | 39 |
| `prompt-tools` | Right-click prompt shortcuts, /audit, and standing prompt preferences | none |
| `prompting` | Prompt craft: templates, context blocks, macros, queue, A/B, scorecard, diff, reword, clean-up, tone and other standing instructions (all off by default). Commands start with pm; /pm lists them. | 31 |
| `review-kit` | Review helper for code Claude changes: tickable checklist and 19 heuristic detectors (risky paths, test gaps, complexity, TODOs, dead code, naming, import cycles, API/dependency/config changes, error handling, logging, migrations, performance, accessibility, patch size) in one pane | 30 |
| `skins` | A palette and style library you apply on demand with /skuse: 15 named palettes, an accent picker, contrast steps, rounded or square corners, glass cards and a paper grain. Nothing is applied by default | 42 |
| `skins-plus` | More looks, opt-in only: cyber, cozy night, high-visibility, print, weekday, per-project and per-branch tints, a look scheduler, sunrise accent, custom roles, theme import/export, dyslexia and large-type settings, a custom status line template | 32 |
| `sound-pack` | Sound packs (retro, wood, glass) with finish chime, error tones, approval cue, optional ticks, spoken summaries, quiet hours and volume by turn length | 16 |
| `style-gallery` | A design-system gallery: one pane with 30 labelled style samples (radius, elevation, badges, toasts, modes, navigation patterns) drawn as vector images on the desktop and as text elsewhere, with /sgcopy to put a short written spec of any style in the prompt box | 61 |
| `tool-visuals` | Richer tool-call rows: risk edge, file glyphs, mini diffs, duration and size chips, network badges and progress, secret masking, retry counts, failing-test and build-error cards | 17 |
| `ui-kit` | Six views over what this session did (timeline, files treemap, errors, prompts, spend, activity) in one switchable pane: real vector charts on the desktop app, text charts elsewhere, with split view, master-detail, mini and widget modes, breakpoints, accordions, a stepper, optimistic updates and undo | 98 |
| `ui-two` | One pane with a view switcher: command bar, popover menu, activity feed, timeline, kanban, table, cards, calendar, treemap, graph, compare, replay, notices, print and presentation views, budget guard with rollover, forecast, prompt library with stats, model log, digest, goals, pomodoro and focus score | 60 |
| `visuals` | Real vector dashboards for the desktop app: smooth animated rings, sparklines, bars and heat strips drawn as SVG, with a static version for reduced motion | 12 |
| `workbench` | Live session dashboard, changed-files, notes and timer panes, context band with quick replies, and /sessionrecap | 3 |

## Status

- Built and tested on macOS with Claude Code 2.1.330. Other systems are untested.
- 2403 automated tests across 49 mods pass; 2 mods have no tests. Tests do not paint the screen, so a passing mod can still look wrong in the app.
- The safety mods (`tool-guard`, `safety-pro`, `controls`, `control-kit`) and the guards in `helpers` are aids, **not a security boundary**. Do not rely on them to stop a harmful command.
- The marketplace is named `local-mods`.

## Check a mod yourself

```
claude plugin validate <mod folder>
claude plugin test <mod folder>
```

## Third-party files

The `make-colors.js` and `make-colors.d.ts` files inside some mods come from Claude Code's mod kit and keep their original terms.

## License

MIT, see [LICENSE](LICENSE). The third-party files above are not covered by it.
