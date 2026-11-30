declare module 'claude-code' {
  interface PluginState {
    studio: {
      panelQuery: string
      off: Shaped<string[]>
      tab: 'board' | 'compare' | 'changed' | 'briefing' | 'failing' | 'city' | 'focus' | 'links' | 'commands' | 'todo' | 'garden'
      links: Shaped<string[]>
      runs: Shaped<string[]>
      todos: Shaped<{ id: number; text: string; isDone: boolean }[]>
      flowers: number
      goQuery: string
      news: Shaped<{ scope: string; subjects: string[]; problem: string; folder: string; asked: string; days: number[] }>
      projects: Shaped<string[]>
      goUses: Shaped<Record<string, number>>
      goNames: Shaped<string[]>
      failing: Shaped<{ name: string; isFixed: boolean }[]>
      chart: Shaped<{ title: string; kind: 'bar' | 'line'; labels: string[]; values: number[] }>
      city: Shaped<{ floors: number; state: 'plain' | 'flag' | 'fire' }[]>
      focus: Shaped<{ phase: 'off' | 'work' | 'break'; left: number }>
      cards: Shaped<{ label: string; status: string }[]>
      compared: Shaped<{ path: string; before: string[]; after: string[]; at: number }[]>
      picked: number
      touched: Shaped<{ installs: string[]; deletes: string[]; sites: string[] }>
      files: Shaped<string[]>
      briefing: Shaped<string[]>
      drawing: Shaped<{ title: string; nodes: { id: string; label: string }[]; edges: { from: string; to: string; label?: string }[]; note: string }>
      mood: 'asleep' | 'watching' | 'happy' | 'sad'
      progress: Shaped<{
        state: 'idle' | 'working' | 'done' | 'stopped'
        startedAt: number
        now: number
        stepAt: number
        actions: number
        isPlanned: boolean
        parts: { kind: 'read' | 'edit' | 'run' | 'test' | 'other'; n: number }[]
        files: number
        tests: 'passed' | 'failed' | 'none'
      }>
      creature: 'pip' | 'cat' | 'fox' | 'axolotl' | 'robot' | 'dragon' | 'pixel'
      friend: Shaped<{ name: string; hat: 'none' | 'party' | 'cap' | 'headphones' | 'tophat' | 'wizard' | 'crown' | 'rainbow'; tasks: number; isPetted: boolean }>
      pinned: boolean
      tally: Shaped<{
        tasks: number
        today: number
        saved: { bonus: number; lastDay: number; run: number; best: number; night: boolean; early: boolean; slayer: boolean; century: boolean; clean: boolean; extra: number }
        quests: {
          day: number
          dayTasks: number
          tests: boolean
          commit: boolean
          docs: boolean
          week: number
          weekTasks: number
          weekPassed: number
          weekDays: number
          weekLastDay: number
          weekPaid: boolean
          dayErrors: number
          dayFiles: number
          dayPassed: number
          bestDay: number
          longestMs: number
          mostFiles: number
        }
      }>
      trophy: boolean
      trophyTab: 'profile' | 'quests' | 'records' | 'badges' | 'stats' | 'year'
      stats: Shaped<{ year: number; tasks: number; hours: number[]; weekdays: number[]; wordsYou: number; wordsClaude: number; bestRun: number; bestFrom: number; bestTo: number; month: number; tools: Record<string, number>; langs: Record<string, number>; created: number }>
      ranks: Shaped<string[]>
      shelf: Shaped<string[]>
      yearSlide: number
      moments: Shaped<Record<string, { kind: 'commit' | 'push' | 'squash' | 'tests' | 'step' | 'created' | 'deleted' | 'crash'; at: number; note: string; n: number }>>
      levelUp: Shaped<{ level: number; title: string; at: number }>
      goodbye: boolean
      collapsed: Shaped<string[]>
      starred: Shaped<{ key: string; title: string; text: string; at: number }[]>
      presenting: Shaped<{ title: string; sections: { title: string; body: string }[]; at: number }>
      lastLong: string
      tocOpen: Shaped<string[]>
      gamesTab: 'snake' | '2048' | 'shooter' | 'farm' | 'wheel' | 'dice' | 'guess'
      bests: Shaped<{ tiles: number; shooter: number }>
      fails: Shaped<string[]>
      farm: Shaped<{ plots: number[]; coins: number; harvested: number }>
      secretFound: boolean
      snakeBest: number
      wheel: Shaped<{ choices: string[]; picked: number; at: number }>
      roll: Shaped<{ kind: 'coin' | 'dice'; faces: number[]; sides: number; at: number }>
      guessNow: '' | 'short' | 'mid' | 'long'
      guessScore: Shaped<{ points: number; streak: number; best: number; played: number; right: number }>
      under: Shaped<{ tail: string; short: string; trail: string }[]>
    }
  }
}
