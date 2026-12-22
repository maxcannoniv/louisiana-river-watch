# Phone check · 2026-12-21 (run 2, step 2.3)

**Device:** iPhone 13 emulation (390 px), live site.
**Task:** "I searched *dow plaquemine* (1,600 searches a month in Louisiana). Within 5 seconds, can I tell what the plant makes and whether anything was reported this year?"

| Page | No sideways scroll | First screen answers | Missing |
| --- | --- | --- | --- |
| `/facilities/70765THDWCHIGHW-the-dow-chemical-co-louisiana-operations` | yes | Address, parent (Dow Inc.), industry "Chemicals", 2025 releases (2,019,612 lb, 44 chemicals), and that these figures are the plant's own | What it makes, in plain words. Whether there was any NRC call, LDEQ incident document or ECHO action **this year** |
| `/sites/110043264623-old-galvez-town-mobile-home-estates` | yes | Address, Clean Water Act program, "0 formal actions and 2 notices" | Whether this is a drinking-water or a sewer system. There's no link to its water grade |

**Verdict:** the layout works on a phone. The gap is content. The first screen answers "how much did it release in 2025" but not the two questions people are searching for. This supports the facility "This year" box and the plain-words product line (D17, W15 in `STATUS.md`).
