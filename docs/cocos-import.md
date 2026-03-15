# Cocos Import Notes

## What exists already
- `client/project.json`: marks `client/` as the Cocos project root
- `client/assets/resources/config`: battle, card, character, monster, and loot JSON tables
- `client/assets/scripts/runtime`: mirrored TypeScript runtime and controller code
- `client/assets/scripts/runtime/config`: duplicated config JSON so the mirrored runtime keeps its relative imports
- `client/build-templates/wechatgame`: WeChat Mini Game template overrides
- `client/packages/README.md`: reserved location for project-scoped editor extensions
- `docs/scene-bindings.md`: exact label and button bindings expected by the launch scenes

## What still needs the editor
- actual `.scene` files
- Canvas/UI hierarchy
- Prefabs for cards, enemies, hero display, rewards, and menus
- generated settings, cache folders, and asset `.meta` files

## Suggested import flow
1. Open `client/` as the Cocos Creator project root.
2. Let Creator generate its initial project settings and `.meta` files.
3. Create scenes named `Boot`, `MainMenu`, `CharacterSelect`, `Battle`, and `Result`.
4. Read [scene-construction-checklist.md](e:/unity/新建文件夹/wechatgame/docs/scene-construction-checklist.md) and build the node tree scene by scene.
5. Attach the mirrored controller scripts from `assets/scripts/runtime/cocos/`.
6. Follow [scene-bindings.md](e:/unity/新建文件夹/wechatgame/docs/scene-bindings.md) to bind labels and buttons to the public methods on those controllers.
7. Keep gameplay logic in the mirrored runtime layer; only scene wiring should live in editor assets.

## WeChat defaults already prepared
- `build-templates/wechatgame/game.json` forces portrait orientation.
- `build-templates/wechatgame/project.config.json` provides a baseline WeChat DevTools config shell.

## Mirrored runtime behavior
- `npm --prefix client run sync:cocos` strips `.js` suffixes from relative imports for Creator.
- JSON imports are mirrored without Node import assertions.
- The local `src/types/cc.d.ts` shim is not copied into `assets/`, to avoid conflicting with Creator's own engine types.
