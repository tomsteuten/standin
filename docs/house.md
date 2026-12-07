# No. 17: the house map

Built by `tools/blender/kitchen.py` (the kitchen, baked) and `tools/blender/house.py` (everything else, greybox). Blender metres: X east, Y north, Z up. In three.js, x = X and z = −Y. North is the back yard; the street is south.

```
 Y                VAL'S HOUSE (and her gums)
  5 +-----------------------------------------------------------+  Val's fence: LOW (1.2 m), her sunhat
    |  ......... her beans .........             tomatoes   tap   |  bobs along it; the tomatoes poke over
  4 |              +-------------+                     ##  hose   |
    |              |  LAUNDRY    | ladder, gutter   BACK YARD     |
    |              |  tub  radio  ] back door                     |
  2 +--------------+--+    +-----+-------------+                  |
    |                 |    |     window (north) |   Hills hoist   |
    |    BEDROOM      ]    |      KITCHEN      |                  | east fence (palings)
    |  bed  lamp      |HALL|  fridge, photo,   |                  |
  0 |  (yours at 17)  |    ]  mug, list,       |                  |
    +-----------------+    |  calendar, card   |                  |
 -2 |                 |    +-------------------+------------------+
    |    LOUNGE       ]    |
    |  couch          |    |  front yard
    |  shelf, photo   |    |  (garden)
 -5 |  telly          |  phone, letter
    +-----------------+-][-+       ][ = front door + flyscreen
    |   VERANDAH (Dad sits on the step at dusk)
 -7 +----------------------+
    |      front yard   path
-10 +----------- gate -----+---------------  front fence; the street beyond
   -7.5      -3.5  -2.2       2.2                                   8   X
```

Phase 3 moved Val next door to the **north**, over a low back fence 3.2 m from the kitchen window, so the window frames her sunhat in the first minute (phase 2's scene) and the same fence carries her tomatoes. In PR #3 she was over the east fence, out of the window's view.

| Place | Blender extent (X, Y) | Reached | Story things |
| --- | --- | --- | --- |
| Kitchen | −2.1..2.1, −1.8..1.8 | Start | The card, the photo on the fridge, the shopping list, the mug, the calendar, the top cupboard (good plates), the hall door |
| Hall | −3.5..−2.2, −5.2..1.8 | Once the card is read | The phone, the letter, the front door |
| Lounge | −7.4..−3.6, −5.2..−1.5 | With the hall | The couch, the photo on the shelf |
| Bedroom | −7.4..−3.6, −1.4..1.8 | With the hall | The lamp (the room was yours at seventeen) |
| Laundry | −5.6..−2.2, 1.8..4.2 | With the hall | The radio; the back door (east wall) |
| Back yard | −7.5..8, −1.9..5 | Out the back door | The gutter and ladder, the Hills hoist, the tap and hose, Val's tomatoes over the back fence, and Val (in the morning) |
| Verandah, front yard, gate | −7.5..2.2, −10..−5.3 | Evening, when Dad comes (the front door is deadlocked before then: "Front key: Dad") | Dad, the front gate |
| Your own front gate | X 192..208 (far away) | The "Come home" ending | Your door |

Doors: the hall door opens when the card is read (it swings into the kitchen). The front door and flyscreen open at dusk and close again at night. The back door has no door, just the opening.
