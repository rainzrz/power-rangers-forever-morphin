-- used by tools/aseprite.py: .aseprite without the guide -> png
local p = app.params
local s = app.open(p.work)
assert(s, "could not open the drawing")
assert(#s.frames == 1, "the drawing must have a single frame")
for _, l in ipairs(s.layers) do
  if l.name == "Guia" then l.isVisible = false end
end
local img = Image(s.width, s.height, ColorMode.RGB)
if s.colorMode ~= ColorMode.RGB then app.command.ChangePixelFormat{ format = "rgb" } end
img:drawSprite(s, 1)
img:saveAs(p.out)
