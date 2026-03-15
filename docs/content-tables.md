# Content Tables

## Launch characters
- `游侠`：单体连射，中等射程。
- `符文师`：直线穿透，最长射程。
- `爆破师`：范围爆炸，攻击最高，射速最慢。

All three share:
- `baseHp = 120`
- `baseDefense = 8`

## Launch monster set
- 普通怪：`骨卒`、`墓蝠`、`持盾骷髅`、`骨弓手`
- 精英怪：`墓穴祭司`、`缝合屠夫`
- Boss：`亡语领主`

## Card pools
- 辅助牌：10
- 攻击牌：8
- 能力牌：8

## Config validation
Run:

```bash
npm --prefix client run validate:config
```

This checks:
- character hp/def parity
- wave count
- card pool sizes
