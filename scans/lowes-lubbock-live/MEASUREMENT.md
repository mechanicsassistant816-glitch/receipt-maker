# Lowe's Lubbock #0271 — measurement spec (scan.png)

## Paper & grid
| Token | Value |
|-------|--------|
| `--receipt-width` | `576px` |
| Column count | **40** (widest lines: return policy / feedback rules) |
| `--pad-top` | `8px` (~1.4% of width) |
| `--pad-x` | `14px` (~2.4% each side) |
| `--pad-bottom` | `18px` |
| Paper tone | `#fffdf6` |

## Typography
| Token | Value |
|-------|--------|
| Family | **Share Tech Mono** (plain `0`, fixed-width glyphs) |
| `--font-size` | `22.5px` (app preview ≈ `12.25px` @ 340px) |
| `--line-height` | `25px` |
| `--scale-x` | `0.97` |
| `--letter-spacing` | `0.33px` |
| React `scaleX` | `0.978` (baked in `scanCalibrate.ts`) |
| Bold blocks | Logo raster; **LEARN MORE…** line `font-weight: 700` |

## Section map (vertical rhythm)
| Block | Align | Gap after |
|-------|--------|-----------|
| Logo | center | `4px` |
| QR | center | `4px` |
| MYLOWES caption | center bold | `8px` |
| Store (3 lines) | center | `6px` |
| `- SALE -` | center | `4px` |
| SALE# line | left | `6px` |
| Items | space-between | `2px` between rows |
| Totals | space-between | `2px` |
| Store stamp | left | `6px` |
| Item count | space-between + 2 small lines | `10px` |
| Barcode | center | `8px` |
| Return policy | center | `6px` |
| Rewards blurb | center bold | `8px` |
| Feedback `*` box | center | `6px` |
| Footer stamp | left | — |

## Source transcript
Slip text matches `sampleLowesLubbockLive()` in `src/lowes.ts` (5022 West Loop, items 668983 / 121306, cash tender).