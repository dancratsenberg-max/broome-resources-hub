# Card format and card ID-check (v1 draft, Vinny, Dec 9, 2026)

For the desk to grade. Derived from Otis's "Missing cards draft 1" (Dec 5): 41 cards in five families (A wants 15, G groups 6, V volunteering 7, D business and trades 9, E civic 4). Nothing here is built or published.

## The card, one record
```json
{ "id": "A1",                       // family letter + number; permanent once filed, never reused
  "title": "I want to get outside this weekend",   // resident wording
  "steps": [ { "n": 1, "tier": "Want",             // Must | Need | Should | Want (My List's labels)
               "text": "pick a park or trail",
               "door": "Parks & Outdoor Places",   // an existing shelf name, or null
               "tool": "Weather",                  // an existing tool name from the registry, or null
               "wall": "weather turns: indoor backup (A5)",   // what goes wrong + backup, or null
               "gap": false } ],                   // true = "we don't know listings exist"; stays visible until checked
  "status": "draft" }                // draft | graded | live. Only the desk changes it
```
Rules: no organization is named in a card; steps point at shelves and tools. Anything about elections (E4) takes dates and rules from the election office only. Crisis numbers never appear on a card.

## The ID-check (read-only, tools/card_match.mjs)
1. **Doors:** every `door` must equal a shelf lane or sub name in the build's `shelf-map.json`, or be flagged.
2. **Tools:** every `tool` must be in the tools registry or drawer, or be flagged (design-only tools such as "Share to Group" flag by design).
3. **Repeats:** card title vs the Real-Life Situations titles (word overlap 0.6+ = "check", 0.5 to 0.6 shown as nearest).
4. **Listings:** matched ONLY against the masters or a live listings file, which the build does not carry. Not run.
5. Output is a review CSV under `out/`. Nothing edits a master, an id, a source link or a card's status.
