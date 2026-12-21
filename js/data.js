'use strict';
// Story and boss lines. Rangers live in rangers.js, enemies and the boss in enemies.js

// Main team of each season (names as in the folders). On the select screen the slots nobody takes are filled with
// these rangers, as bots. A season missing here uses its first five rangers.
G.CORE = {
  'Mighty Morphin': ['JASON', 'BILLY', 'TRINI', 'KIMBERLY', 'ZACK'],
  'Alien Rangers': ['AURICO', 'CESTRO', 'TIDEUS', 'CORCUS', 'DELPHINE'],
  'Zeo': ['TOMMY', 'ROCKY', 'TANYA', 'KATHERINE', 'ADAM'],
  'Turbo': ['TOMMY', 'JUSTIN', 'TANYA', 'KATHERINE', 'ADAM'],
  'In Space': ['ANDROS', 'TJ', 'ASHLEY', 'CASSIE', 'CARLOS'],
  'Lost Galaxy': ['LEO', 'KAI', 'MAYA', 'KENDRIX', 'DAMON'],
  'Lightspeed Rescue': ['CARTER', 'CHAD', 'KELSEY', 'DANA', 'JOEL'],
  'Time Force': ['WES', 'LUCAS', 'KATIE', 'JEN', 'TRIP'],
  'Wild Force': ['COLE', 'MAX', 'TAYLOR', 'DANNY', 'ALYSSA'],
  'Ninja Storm': ['SHANE', 'TORI', 'DUSTIN'],
  'Dino Thunder': ['CONNER', 'ETHAN', 'KIRA'],
  'SPD': ['JACK', 'SKY', 'Z', 'SYD', 'BRIDGE'],
  'Mystic Force': ['NICK', 'MADISON', 'CHIP', 'VIDA', 'XANDER'],
  'Operation Overdrive': ['MACK', 'DAX', 'RONNY', 'ROSE', 'WILL'],
  'Jungle Fury': ['CASEY', 'THEO', 'LILY'],
  'RPM': ['SCOTT', 'FLYNN', 'SUMMER'],
  'Samurai': ['JAYDEN', 'KEVIN', 'EMILY', 'MIA', 'MIKE'],
  'Super Samurai': ['JAYDEN', 'KEVIN', 'EMILY', 'MIA', 'MIKE'],
  'Megaforce': ['TROY', 'NOAH', 'GIA', 'EMMA', 'JAKE'],
  'Super Megaforce': ['TROY', 'NOAH', 'GIA', 'EMMA', 'JAKE'],
  'Dino Charge': ['TYLER', 'KODA', 'SHELBY', 'CHASE', 'RILEY'],
  'Dino Super Charge': ['TYLER', 'KODA', 'SHELBY', 'CHASE', 'RILEY'],
  'Ninja Steel': ['BRODY', 'PRESTON', 'CALVIN', 'SARAH', 'HAYLEY'],
  'Super Ninja Steel': ['BRODY', 'PRESTON', 'CALVIN', 'SARAH', 'HAYLEY'],
  'Beast Morphers': ['DEVON', 'RAVI', 'ZOEY'],
  'Dino Fury': ['ZAYTO', 'OLLIE', 'AMELIA', 'JAVI', 'IZZY'],
  'Cosmic Fury': ['AMELIA', 'OLLIE', 'JAVI', 'IZZY', 'FERN'],
};
G.TEXT = {
  story: ['NAS SOMBRAS DO NEON HARBOR, O CAOS SURGE.', 'A FENDA SE ABRIU E GOLDAR CHEGOU', 'COM SEU EXERCITO DE PUTTIES.', 'RANGERS... E HORA DE MORFAR!'],
  bossIntro: ['EU SOU GOLDAR! AJOELHEM-SE, RANGERS!', 'PUTTIES, ESMAGUEM ESSES HEROIS!'],
  bossRage: 'AGORA VOCES VAO SENTIR MINHA IRA!',
  bossDefeat: 'ISSO... NAO ACABOU...',
  victory: ['A FENDA FOI SELADA!', 'NEON HARBOR ESTA A SALVO.', 'OBRIGADO POR JOGAR!'],
};
