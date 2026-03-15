# Cocos asset mirror

This folder is generated from the tested source tree.

- `assets/scripts/runtime/` mirrors `src/cocos`, `src/core`, `src/lib`, `src/services`, and `src/types`
- `assets/resources/config/` mirrors `src/config` for runtime resource access
- `assets/scripts/runtime/config/` mirrors `src/config` again so relative TypeScript imports keep working inside Creator
- `assets/resources/scene-blueprints/` contains manual scene construction blueprints for the 5 launch scenes
- `../project.json` marks the parent folder as the Cocos project root
- `../build-templates/wechatgame/` holds WeChat Mini Game template overrides
- local import suffixes and JSON import assertions are rewritten for Creator during sync

Refresh it with:

```bash
npm --prefix client run sync:cocos
```

The goal is to make the runtime logic easier to wire into a future Cocos Creator project once editor assets are created.
