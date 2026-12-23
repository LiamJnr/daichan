const catalog = new Map([
  ['Naruto', ['Naruto', 'naruto.jpg']],
  ['One Piece', ['Pirate', 'luffy.jpg']],
  ['Attack on Titan', ['Titan', 'eren.jpg']],
  ['Jujutsu Kaisen', ['Jujutsu', 'gojo.jpg']],
  ['Dragon Ball', ['Saiyan', 'goku.jpg']],
  ['Demon Slayer', ['Demon Slayer', 'tanjiro.jpg']],
  ['Death Note', ['Kira', 'light.jpg']],
  ['Bleach', ['Shinigami', 'ichigo.jpg']],
  ['Hunter × Hunter', ['Hunter', 'gon.jpg']],
  ['Solo Leveling', ['Shadow', 'jinwoo.jpg']],
  ['General Anime', ['Otaku', 'daichan.svg']]
]);

export const badgeCount = catalog.size;
export const badgeName = topic => (catalog.get(topic)?.[0] || 'Otaku') + ' Chan';
export const badgeImage = topic => '<img alt="" src="/art/' + (catalog.get(topic)?.[1] || 'daichan.svg') + '">';
