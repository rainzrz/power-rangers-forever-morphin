-- used by tools/junto.py: paints what arrives in <dir>/pedido.txt on the open drawing, step by step (one undo each),
-- and keeps <dir>/agora.png equal to the drawing, with whatever the user paints
local dir, tag = app.params.dir, app.params.tag
local join = app.fs.joinPath
local spr = app.activeSprite
assert(spr, "open the drawing first")
local dirty, steps, done, note, preview, stamp, busy = true, {}, "", "Ligado", nil, "", false

local function read(p) local f = io.open(p, "rb"); if not f then return nil end; local t = f:read("a"); f:close(); return t end
local function write(p, t) local f = io.open(p .. ".tmp", "wb"); if not f then return end; f:write(t); f:close(); os.remove(p); os.rename(p .. ".tmp", p) end

local function alive() for _, s in ipairs(app.sprites) do if s == spr then return true end end return false end

-- "id N", then "passo name" and its pixels "x y r g b" ; "salvar" saves the file
local function take()
  local p = join(dir, "pedido.txt"); if not app.fs.isFile(p) then return end
  local t = read(p); if not t or not t:find("\nfim") then return end
  os.remove(p); local cur
  for line in t:gmatch("[^\r\n]+") do
    local x, y, r, g, b = line:match("^(%d+) (%d+) (%d+) (%d+) (%d+)$")
    if x then cur[#cur + 1] = { tonumber(x), tonumber(y), Color{ r = tonumber(r), g = tonumber(g), b = tonumber(b) } }
    elseif line:match("^passo ") then cur = { name = line:sub(7) }; steps[#steps + 1] = cur
    elseif line == "salvar" then steps[#steps + 1] = { save = true, name = "salvar" }
    elseif line:match("^id ") then cur = { id = line:sub(4) } ; steps.id = line:sub(4) end
  end
end

local function step()
  local s = table.remove(steps, 1); if not s then return end
  note = "Claude: " .. s.name
  if s.save then spr:saveAs(spr.filename)
  else
    local layer = spr.layers[1]; local cel = layer:cel(1); local im = cel.image:clone(); local o = cel.position
    for _, q in ipairs(s) do im:drawPixel(q[1] - o.x, q[2] - o.y, q[3]) end
    app.transaction("Claude: " .. s.name, function() cel.image = im end)
  end
  if #steps == 0 then done = steps.id or "" end
  dirty = true; app.refresh()
end

local function snapshot()
  local im = Image(spr.width, spr.height, ColorMode.RGB); im:drawSprite(spr, 1)
  im:saveAs(join(dir, "novo.png")); os.remove(join(dir, "agora.png")); os.rename(join(dir, "novo.png"), join(dir, "agora.png")); dirty = false
end

local dlg, timer, n = nil, nil, 0
local function tick()
  if busy then return end
  busy = true
  local ok, err = pcall(function()
    if not alive() then if timer then timer:stop() end; write(join(dir, "estado.txt"), "fechado"); return end
    n = n + 1; take()
    if n % 2 == 0 then step() end
    if dirty then snapshot() end
    if n % 4 == 0 then write(join(dir, "estado.txt"), string.format("%s %d %s", tag, os.time(), done)) end
    local v = read(join(dir, "previa.txt"))
    if v and v ~= stamp then local im = Image{ fromFile = join(dir, "previa.png") }; if im then preview, stamp = im, v end end
    if dlg then dlg:modify{ id = "nota", text = note }; dlg:repaint() end
  end)
  if not ok then note = tostring(err); pcall(write, join(dir, "erro.txt"), note) end
  busy = false
end

spr.events:on("change", function() dirty = true end)
if app.isUIAvailable then
  dlg = Dialog{ title = "Editando junto", onclose = function() if timer then timer:stop() end; write(join(dir, "estado.txt"), "fechado") end }
  dlg:label{ id = "nota", text = note .. string.rep(" ", 40) }
  dlg:canvas{ id = "tela", width = 330, height = 190, onpaint = function(ev)
    local gc = ev.context
    if preview then gc:drawImage(preview, Rectangle(0, 0, preview.width, preview.height), Rectangle(0, 0, preview.width, preview.height)) end
  end }
  dlg:show{ wait = false }
  timer = Timer{ interval = 0.25, ontick = tick }; timer:start()
else for _ = 1, tonumber(app.params.ticks) do tick() end end
