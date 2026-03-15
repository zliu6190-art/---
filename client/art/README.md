# Offline Art Pipeline

This folder holds the local ComfyUI art pipeline configuration and outputs.

## Commands

```bash
npm --prefix client run art:prepare -- --scope all
npm --prefix client run art:render -- --all
npm --prefix client run art:publish -- --approve ranger:1
```

## Layout

- `style-presets/`: shared art direction and alpha cleanup settings
- `workflows/`: versioned ComfyUI API workflow templates
- `jobs/`: generated prompt jobs, one file per entity candidate
- `renders/`: raw render outputs, processed transparent PNGs, workflow snapshots, history
- `manifests/`: approved asset manifest used by the pipeline

## Defaults

- The pipeline targets Cocos assets first.
- Output size is `1024x1024` RGBA PNG.
- Each entity gets 4 candidates by default.
- `art:render` expects a local ComfyUI server on `http://127.0.0.1:8188`.
- Override the checkpoint with `COMFYUI_CHECKPOINT=<name>` or `--checkpoint <name>`.
- The workflow renders against a chroma backdrop and converts it into alpha in Node, so no custom ComfyUI nodes are required for v1.

## Cocos Import Note

- After approval, the published sprite lands in `assets/sprites/generated/`.
- In Cocos Creator, set the imported texture type to `sprite-frame`.
- If you still see dark or green edge bleed, enable the alpha transparency fix in the image import settings.
