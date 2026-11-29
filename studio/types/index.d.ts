declare module 'claude-code' {
  interface PluginState {
    studio: {
      panelQuery: string
      off: Shaped<string[]>
      tab: 'board' | 'compare' | 'changed' | 'briefing'
      cards: Shaped<{ label: string; status: string }[]>
      compared: Shaped<{ path: string; before: string[]; after: string[]; at: number }[]>
      picked: number
      touched: Shaped<{ installs: string[]; deletes: string[]; sites: string[] }>
      files: Shaped<string[]>
      briefing: Shaped<string[]>
      drawing: Shaped<{ title: string; nodes: { id: string; label: string }[]; edges: { from: string; to: string; label?: string }[]; note: string }>
      mood: 'asleep' | 'watching' | 'happy' | 'sad'
      under: Shaped<{ tail: string; short: string; trail: string }[]>
    }
  }
}
