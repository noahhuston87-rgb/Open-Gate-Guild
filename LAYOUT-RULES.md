# Room layout rules

These are the rules the map generator (`public/js/decor.js`) follows. `tests/layout-rules.test.mjs` checks them
in 1,440 test rooms (every room type, 9 sizes, 4 door sides), and the build stops if any of them breaks.
When you add a rule, add a check for it in the test too.

Scale: 1 square = 5 ft.

## Every room
- Nothing sticks out of the room, and solid furniture never overlaps.
- The doorway and a walkway in front of it stay clear.
- Wall furniture stands with its back to the wall. Pieces drawn sideways in the packs (wardrobes) are turned to match.
- Statues, lamps, candle stands, barrels, plants, pots and globes always stand upright.
- One-of-a-kind pieces (fireplace, bar, piano, altar, shrine, billiards table, grand bed) appear once.
- Wings: no wall where a wing joins, the opening stays clear, and wings get no second bar or hearth.

## Seating (restaurant guides)
- Chairs face their table. The chair back sits 18" (0.3 sq) from the table edge, with the front tucked under.
- Tables drawn with their own benches or chairs (bench tables, dining tables) get no extra seats.
- 42-60" between table edges with seats on both sides; a bit more around round tables (54").
- Two-tops get 2 chairs, four-tops 4, long tables a chair about every 30".
- Booths (bench tables) line the side walls; free-standing tables fill the middle.
- Rows of benches or chairs (chapel, stage, shrine) face the altar or stage.

## Main hall
- A 48-60" walkway runs from the door into the room, and a 54" cross aisle serves the tables.
- The L-shaped bar sits in a back corner, never on the door's wall, with 30" of customer space beyond its stools.
- No rugs.
- The hearth goes on the longest wall without the door (sight lines from most tables), centred in the stretch the bar leaves free.
- A protected zone in front of the fire stays clear; two armchairs face the fire and dining tables keep back.

## Kitchen (zone layout)
- Going round the walls from the door: cooking line (oven, stove, cauldron side by side) → prep tables → storage → washing by the entrance.
- Zones touch so the work triangle stays short; a centre island with a 48" work aisle in kitchens big enough.
