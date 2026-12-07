# No. 17: the house map

Built by `tools/blender/kitchen.py` (the kitchen, baked) and `tools/blender/house.py` (everything else, greybox). Blender metres: X east, Y north, Z up. In three.js, x = X and z = −Y. North is the back yard; the street is south.

```
 Y
 12 +--------------------------------------------------------------+  back fence
    |                                                              |
    |                         BACK YARD                            |
    |                        (Hills hoist)                    tap  |# Val's tomatoes
  4 |              +-------------+                            hose |#   (over the fence)
    |              |  LAUNDRY    | ladder, gutter                  |
    |              |  tub  radio  ] back door                      | VAL'S
  2 +--------------+--+    +-----+-------------+                   | SIDE
    |                 |    |                   |  window (north)   | FENCE
    |    BEDROOM      ]    |      KITCHEN      |                   | (Val's
    |  bed  lamp      |HALL|  fridge, photo,   |                   |  sunhat
  0 |  (yours at 17)  |    ]  mug, list,       |                   |  moves
    +-----------------+    |  calendar, card   |                   |  along
 -2 |                 |    +-------------------+---------------------+  it)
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

| Place | Blender extent (X, Y) | Reached | Story things |
| --- | --- | --- | --- |
| Kitchen | −2.1..2.1, −1.8..1.8 | Start | The card, the photo on the fridge, the shopping list, the mug, the calendar, the top cupboard (good plates), the hall door |
| Hall | −3.5..−2.2, −5.2..1.8 | Once the card is read | The phone, the letter, the front door |
| Lounge | −7.4..−3.6, −5.2..−1.5 | With the hall | The couch, the photo on the shelf |
| Bedroom | −7.4..−3.6, −1.4..1.8 | With the hall | The lamp (the room was yours at seventeen) |
| Laundry | −5.6..−2.2, 1.8..4.2 | With the hall | The radio; the back door (east wall) |
| Back yard | −7.5..8, −1.9..12 | Out the back door | The gutter and ladder, the tap and hose, Val's tomatoes and Val over the side fence |
| Verandah, front yard, gate | −7.5..2.2, −10..−5.3 | Evening, when Dad comes (the front door is deadlocked before then: "Front key: Dad") | Dad, the front gate |
| Your own front gate | X 192..208 (far away) | The "Come home" ending | Your door |

Doors: the hall door opens when the card is read (it swings into the kitchen). The front door and flyscreen open at dusk and close again at night. The back door has no door, just the opening.
