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

## Facilities (each from a real-world guide for that kind of room)
- Chapel, shrine, stage: the focus on the wall facing the door, seats in two blocks either side of a 5 ft centre aisle, 36" pew to pew, 3 ft side aisles, every seat facing the focus.
- Infirmary: beds head-first along both long walls with a table between each pair, the middle kept open (Nightingale ward).
- Stables, menagerie, kennel: stalls along both long walls with low dividers and a wide middle aisle (12 ft stalls, 12 ft aisle for horses).
- Garden, greenhouse: planting benches run out from the side walls, narrow work aisles between them and a wide centre aisle.
- Library: back-to-back shelf ranges with 36-42" aisles in the half away from the door, reading tables near the door.
- Smithy: the forge 3 ft off the back wall, the anvil one pace from the fire, the quench bucket beside the anvil, a grindstone within two paces.
- Showpieces (billiards, council table, orrery, waystone): kept in the middle with clear space round them (5 ft for a cue).
- Training rooms: equipment along the walls 36" apart, a row of practice dummies across the far side, the middle open for sparring.
- Vault: treasure heaped in the middle with a walkway round it.
- Workshops (bakery, butchery, alchemist, tailor and the rest): storage → workbench → finishing round the walls from the door, the wall line continuing until the walls are full, and work benches in the middle with a work aisle round each.

## Bedrooms (RoomSketcher, dimensions.com and Censo hotel room guides)
- The headboard is centred on the wall facing the door (the longest wall in a narrow room), with a bedside table touching each side and room to reach it.
- Twin rooms get two matching beds sharing the table between them.
- You come in past the wardrobe; the dresser faces the foot of the bed across a 3 ft walk; a trunk sits at the foot for luggage.
- A desk and chair form the work zone, a step away from the bed so the chair can be pulled out.
- A rug anchors the bed (rugs only in bedrooms).
- Suites: the bed further in, a lounge by the door (sofa, side chair and low table round the fire) and a tub in the sleeping zone.

## Guild hall (adventurers' guild battle maps and setting guides)
- Reception counter beside the entrance with the clerks behind it and room to queue in front.
- The job board on the opposite wall with standing room in front.
- A great round map table in the middle as the heart of the room, chairs all round and a walk round it.
- The fire on the back wall flanked by trophies; the guildmaster's desk, strongbox and records in a back corner.
- Tavern-style tables for members fill the rest.
