# wechatgame-client

This directory now serves as both:

- the tested TypeScript gameplay prototype
- the intended `Cocos Creator 2D` project root

## Current scope
- Engine-agnostic battle core in `src/core/`
- App services in `src/services/`
- Cocos scene controllers in `src/cocos/`
- JSON content tables in `src/config/`
- Mirrored runtime assets in `assets/`
- WeChat Mini Game build templates in `build-templates/wechatgame/`
- Automated validation in `tests/` and `../tools/validate-config.mjs`

## Commands
```bash
npm --prefix client run typecheck
npm --prefix client run validate:config
npm --prefix client run test
npm --prefix client run sync:cocos
```

## Cocos project shell
- `project.json` marks this directory as a Cocos project root
- `packages/` is reserved for project-scoped editor extensions
- `assets/` contains mirrored runtime scripts and config resources
- `build-templates/wechatgame/` preloads portrait-oriented WeChat build defaults
- `../docs/scene-bindings.md` describes the minimum node bindings expected by the 5 launch scenes
- `../docs/creator-scene-workflow.md` is the step-by-step order to create those scenes inside Creator
- `../docs/scene-construction-checklist.md` is the detailed work order for manually building those 5 scenes in Creator

## Still pending from the editor
- actual `.scene` assets for `Boot`, `MainMenu`, `CharacterSelect`, `Battle`, and `Result`
- Canvas/UI hierarchy and node bindings described in `../docs/scene-bindings.md`
- Prefabs for cards, enemies, hero display, rewards, and menus
- generated project settings, cache folders, and asset `.meta` files

## Runtime notes
- `src/` remains the tested TypeScript source of truth.
- `npm --prefix client run sync:cocos` mirrors code into `assets/` and rewrites imports to Cocos-friendly relative paths.
- The mirrored `assets/scripts/runtime/` tree intentionally skips the local `src/types/cc.d.ts` shim because Creator already ships its own `cc` typings.
