# Architecture

## Layout
- `client/`: TypeScript client code, Cocos-facing controllers, config tables, tests.
- `cloudfunctions/`: WeChat Cloud Function skeletons for login and profile sync.
- `tools/`: Local validation tooling.
- `wechatgame/`: legacy Unity prototype, kept as visual reference only.

## Runtime split
- `src/core/`: deterministic gameplay logic. This layer is engine-agnostic and is what the tests exercise.
- `src/services/`: app orchestration, auth, profile persistence, cloud sync, scene flow.
- `src/cocos/`: Cocos controller skeletons that call the shared services.

## Battle loop
1. `BattleService.startRun(characterId)` creates a `BattleEngine`.
2. `BattleEngine.advance(dt)` updates spawns, buffs, movement, auto attacks, drops, and wave status.
3. Cleared waves transition into `awaiting_wave_finish`; wave 8 transitions into `awaiting_ability_choice`.
4. `ProfileService` applies wave rewards on `finishWave()` and syncs on `flushPendingDelta()`.

## Platform boundary
- `AuthService` and `CloudSyncService` use `wx` when available.
- Local development falls back to in-memory/local storage behaviour.
- MCP is intentionally absent from runtime code. It remains a development workflow tool only.
