-- used by tools/aseprite.py: sheet + locked guide -> .aseprite
local p = app.params
local sheet, guide = Image{ fromFile = p.sheet }, Image{ fromFile = p.guide }
assert(sheet and guide, "could not read the sheet or the guide")
local s = Sprite(sheet.width, sheet.height, ColorMode.RGB)
local g = s.layers[1]
g.name = "Guia"
s:newCel(g, 1, guide, Point(0, 0))
local l = s:newLayer()
l.name = "Folha"
s:newCel(l, 1, sheet, Point(0, 0))
g.isEditable = false
app.activeLayer = l
s:saveAs(p.out)
