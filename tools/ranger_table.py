"""Data for pack_rangers.py: teams in order, which template each ranger title uses, and the palettes of the extra templates."""

# folder name -> short name on the player card (up to 8 letters), in the order of the team picker
TEAMS = [
    ('Mighty Morphin', 'MIGHTY MORPHIN'), ('Alien Rangers', 'ALIEN'), ('Zeo', 'ZEO'), ('Turbo', 'TURBO'), ('In Space', 'IN SPACE'),
    ('Lost Galaxy', 'GALAXY'), ('Lightspeed Rescue', 'RESCUE'), ('Time Force', 'TIME F.'), ('Wild Force', 'WILD F.'),
    ('Ninja Storm', 'N.STORM'), ('Dino Thunder', 'D.THUND.'), ('SPD', 'SPD'), ('Mystic Force', 'MYSTIC'),
    ('Operation Overdrive', 'OVERDR.'), ('Jungle Fury', 'JUNGLE'), ('RPM', 'RPM'), ('Samurai', 'SAMURAI'),
    ('Super Samurai', 'S.SAMUR.'), ('Megaforce', 'MEGAF.'), ('Super Megaforce', 'S.MEGAF.'), ('Dino Charge', 'D.CHARGE'),
    ('Dino Super Charge', 'D.S.CHAR'), ('Ninja Steel', 'N.STEEL'), ('Super Ninja Steel', 'SN.STEEL'),
    ('Beast Morphers', 'BEAST M.'), ('Dino Fury', 'D.FURY'), ('Cosmic Fury', 'COSMIC'),
]

# the six drawn rangers: template colour -> folder in Mighty Morphin
BODIES = {'Red': 'Jason _ Red Ranger', 'Blue': 'Billy _ Blue Ranger', 'Yellow': 'Trini _ Yellow Ranger',
          'Pink': 'Kimberly _ Pink Ranger', 'Black': 'Zack _ Black Ranger', 'Green': 'Tommy _ Green Ranger'}

# templates made from the red one: new colour for each of its 5 reds (outline, dark, base, light, pale)
RAMPS = {
    'White': ['#2c3350', '#868eb0', '#d6dcec', '#f6f8ff', '#ffffff'],
    'Silver': ['#1c2230', '#4e5a6e', '#98a6ba', '#cdd8e6', '#f4f8ff'],
    'Gold': ['#3c1c00', '#8a5406', '#d89a18', '#f8d060', '#fff2b0'],
    'Orange': ['#4a1400', '#a83c00', '#f47a10', '#ffb060', '#ffe4c0'],
    'Purple': ['#1e0a44', '#4a1e90', '#8040d0', '#b888f4', '#e8d8ff'],
    'Graphite': ['#121418', '#30353c', '#5c646e', '#949ca6', '#d0d6dc'],
    'Aqua': ['#04303a', '#0a7480', '#18c0c4', '#7ce8e4', '#d4fffa'],
    'Navy': ['#060a24', '#101c50', '#20347c', '#5068b4', '#b4c4ec'],
    'Crimson': ['#28000c', '#5c0418', '#981028', '#d04c60', '#f4b8c0'],
}

# titles that are not a template colour -> template (by the main colour of the suit). Changing a line only affects rangers
# whose sheet was not edited yet.
TITLES = {
    'Titanium Ranger': 'Silver', 'Mercury Ranger': 'Silver', 'Lunar Wolf Ranger': 'Silver',
    'Quantum Ranger': 'Red', 'Green Samurai Ranger': 'Green', 'Elephant Ranger': 'Green', 'Shark Ranger': 'Aqua',
    'Wolf Ranger': 'Purple', 'Wolf Warrior': 'Purple', 'Solaris Knight': 'Gold',
    'Rhino Ranger': 'White', 'Omega Ranger': 'White', 'Nova Ranger': 'White', 'Kat Ranger': 'White', 'Zenith Ranger': 'White',
    'Bat Ranger': 'Black', 'Shadow Ranger': 'Black', 'Dark Ranger': 'Black', 'Magna Defender': 'Black',
}


def template_of(title):
    color = title[:-7] if title.endswith(' Ranger') else title
    return color if color in BODIES or color in RAMPS else TITLES.get(title)
