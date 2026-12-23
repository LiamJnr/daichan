// Each group pairs four answers with four prompts in the same order.
// Pick one prompt per group so a question never gives away another answer.
const groups = {
  'Naruto': [
    ['Naruto|Sasuke|Sakura|Kakashi','Who dreams of becoming Hokage?|Which Team 7 member belongs to the Uchiha clan?|Who has pink hair on Team 7?|Who gives Team 7 the bell test?'],
    ['Shikamaru|Choji|Ino|Kiba','Who uses Shadow Possession?|Who uses the Expansion Jutsu?|Who uses Mind Transfer?|Who fights alongside Akamaru?'],
    ['Rock Lee|Neji|Gaara|Shino','Who wears a green jumpsuit like Might Guy?|Which of these ninja has the Byakugan?|Who carries a large gourd of sand?|Who fights using insects?'],
    ['Ichiraku|Hidden Leaf|Land of Waves|Chunin Exams','Where does Naruto go for his favorite ramen?|Which village is home to Team 7?|Where does Team 7 escort Tazuna?|Which event includes the Forest of Death?']
  ],
  'One Piece': [
    ['Luffy|Zoro|Nami|Usopp','Who wears the crew’s signature straw hat?|Who uses Three Sword Style?|Who navigates for the Straw Hats?|Which Straw Hat tells tall tales in Syrup Village?'],
    ['Sanji|Chopper|Robin|Brook','Who cooks for the Straw Hats?|Who is the crew’s reindeer doctor?|Who studies ancient history for the crew?|Who is the crew’s skeletal musician?'],
    ['Shanks|Buggy|Mihawk|Arlong','Who entrusted Luffy with a straw hat?|Which pirate has a round red clown nose?|Which swordsman is called Hawk Eye?|Which sawshark fish-man leads a crew in the East Blue?'],
    ['Going Merry|Thousand Sunny|Baratie|All Blue','What was the Straw Hats’ first full-sized ship?|Which ship has a lion figurehead?|What is the name of the floating restaurant where Sanji works?|What legendary sea does Sanji want to find?']
  ],
  'Attack on Titan': [
    ['Eren|Mikasa|Armin|Sasha','Who vows to wipe out the Titans after the attack on Shiganshina?|Who wears a scarf given to her by Eren?|Who shows Eren a book about the outside world?|Who gets caught eating a potato during training?'],
    ['Levi|Erwin|Hange|Keith Shadis','Which captain is known for his strict cleaning standards?|Who commands the Scouts when Eren joins?|Who is especially eager to study captured Titans?|Who drills the 104th cadets at the start of training?'],
    ['Wall Maria|Wall Rose|Wall Sina|Shiganshina','Which of the three main walls is outermost?|Which main wall is in the middle?|Which main wall is closest to the capital?|What is Eren’s home district?'],
    ['Scout Regiment|Military Police|Garrison|Cadet Corps','Which regiment wears the Wings of Freedom?|Which branch has a unicorn emblem?|Which branch has a pair of roses on its emblem?|Which corps has crossed swords on its emblem?']
  ],
  'Jujutsu Kaisen': [
    ['Yuji|Megumi|Nobara|Gojo','Who swallows a cursed finger at school?|Who summons Divine Dogs?|Who uses a hammer and nails?|Which teacher often wears a blindfold?'],
    ['Panda|Maki|Toge|Yuta','Which student is a talking cursed corpse?|Which Zenin student wears glasses and uses cursed tools?|Who speaks in rice ball ingredients?|Who is the protagonist of Jujutsu Kaisen 0?'],
    ['Sukuna|Nanami|Todo|Mahito','Who is called the King of Curses?|Who used to work as a salaryman?|Which Kyoto student is a huge fan of Takada?|Which curse uses Idle Transfiguration?'],
    ['Nobara|Yuji|Megumi|Gojo','Who uses Straw Doll Technique?|Who joins the Occult Club before Jujutsu High?|Who uses Ten Shadows Technique?|Who teaches the first-years at Tokyo Jujutsu High?']
  ],
  'Dragon Ball': [
    ['Goku|Bulma|Krillin|Yamcha','Who grows up on Mount Paozu with a monkey tail?|Who builds the Dragon Radar?|Which young monk trains alongside Goku under Master Roshi?|Which desert bandit travels with Puar?'],
    ['Master Roshi|Oolong|Puar|Shenron','Who lives at Kame House with a sea turtle?|Which shapeshifting pig meets Goku early on?|Which floating cat is Yamcha’s companion?|Which dragon appears when the seven Earth Dragon Balls are gathered?'],
    ['Flying Nimbus|Power Pole|Senzu Bean|Dragon Radar','What is Goku’s yellow cloud called?|Which of Goku’s items can extend on command?|What tiny food restores a fighter’s energy?|What device tracks Dragon Balls?'],
    ['Vegeta|Piccolo|Gohan|Trunks','Who calls himself the prince of the Saiyans?|Which green fighter wears a white cape and turban?|Who is Goku and Chi-Chi’s eldest son?|Which sword-carrying fighter comes from the future?']
  ],
  'Demon Slayer': [
    ['Tanjiro|Nezuko|Zenitsu|Inosuke','Who sells charcoal to support his family?|Who travels in a wooden box during the day?|Who practices Thunder Breathing and has yellow hair?|Who wears a boar mask?'],
    ['Giyu|Shinobu|Rengoku|Tengen','Who is the Water Hashira?|Who is the Insect Hashira?|Who is the Flame Hashira?|Who is the Sound Hashira?'],
    ['Water|Thunder|Beast|Flame','Which Breathing style does Urokodaki teach Tanjiro?|Which Breathing style does Zenitsu learn?|Which Breathing style does Inosuke develop?|Which Breathing style does Kyojuro Rengoku use?'],
    ['A fox|A boar|A crow|A sparrow','What animal does Tanjiro’s warding mask resemble?|What animal head does Inosuke wear?|What bird delivers missions to Tanjiro?|What little bird delivers orders to Zenitsu?']
  ],
  'Death Note': [
    ['Light|L|Ryuk|Misa','Who picks up the notebook in the schoolyard?|Which detective usually sits with his knees up?|Which Shinigami loves apples?|Which model is nicknamed Misa-Misa?'],
    ['Ryuk|Rem|Watari|Soichiro','Who drops a Death Note out of boredom?|Which Shinigami watches over Misa?|Who serves as L’s trusted assistant?|What is the first name of Light’s father?'],
    ['Apples|Sweets|Potato chips|Coffee','What fruit does Light use to bargain with Ryuk?|What kind of treats does L pile onto his plates?|What snack does Light famously eat while studying under surveillance?|Which drink does L famously load with sugar cubes?'],
    ['Kira|L|Matsuda|Sayu','What name does the public give the mysterious killer?|Who challenges Kira using a televised broadcast?|Which young task force member shares his name with the episode “Matsuda”?|What is the name of Light’s younger sister?']
  ],
  'Bleach': [
    ['Ichigo|Rukia|Orihime|Uryu','Which orange-haired student becomes a Substitute Soul Reaper?|Who lends Ichigo her Soul Reaper powers?|Which classmate wears flower-shaped hairpins?|Which classmate fights with a Quincy bow?'],
    ['Kon|Chad|Kisuke|Yoruichi','Who often inhabits a stuffed lion?|What nickname does Yasutora Sado go by?|Which shopkeeper wears a striped bucket hat?|Who often appears as a talking black cat?'],
    ['Karakura Town|Soul Society|Hueco Mundo|Urahara Shop','Where does Ichigo go to high school?|Which realm is home to the Soul Reapers?|Which realm is home to the Hollows?|Where does Ichigo train in a huge underground space beneath a store?'],
    ['Byakuya|Renji|Hitsugaya|Kenpachi','Who captains Squad 6 when Ichigo enters Soul Society?|Which red-haired lieutenant has prominent tattoos?|Which white-haired captain leads Squad 10?|Which Squad 11 captain wears an eyepatch?']
  ],
  'Hunter × Hunter': [
    ['Gon|Killua|Kurapika|Leorio','Who grew up on Whale Island?|Which boy comes from the Zoldyck family?|Who is a survivor of the Kurta clan?|Who wants to become a doctor?'],
    ['Hisoka|Netero|Wing|Hanzo','Which magician uses playing cards as weapons?|Who chairs the Hunter Association during Gon’s exam?|Who teaches Gon and Killua Nen at Heavens Arena?|Which bald ninja takes the exam with Gon?'],
    ['Whale Island|Heavens Arena|Yorknew City|Greed Island','Where does Gon live with Mito?|Where do fighters climb floors by winning battles?|Which city hosts a major underground auction?|Which game is linked to Gon’s father?'],
    ['A fishing rod|A skateboard|A briefcase|Playing cards','What does Gon use to catch the Master of the Swamp?|What does Killua ride during the exam?|What does Leorio carry with his suit during the exam?|What does Hisoka throw like blades?']
  ],
  'Solo Leveling': [
    ['Sung Jinwoo|Sung Jinah|Lee Joohee|Yoo Jinho','Which hunter is called the weakest of all mankind?|Who is Jinwoo’s younger sister?|Which healer worries about Jinwoo in the opening raid?|Which young hunter joins Jinwoo wearing expensive armor?'],
    ['E-rank|D-rank|B-rank|S-rank','What is Jinwoo’s initial hunter rank?|What is Yoo Jinho’s hunter rank?|What is Lee Joohee’s hunter rank?|Which standard hunter rank is the highest?'],
    ['A key|A dagger|A sword|A shield','What item gives Jinwoo access to an instant dungeon?|What type of short blade is Kasaka’s Venom Fang?|What weapon does Song Chiyul wield alongside his fire magic?|What defensive item does Jinho carry along with his sword?'],
    ['The System|A gate|A dungeon break|A double dungeon','What gives Jinwoo daily quests?|What portal connects the human world to a dungeon?|What is it called when monsters escape into the human world?|What do hunters call a dungeon hidden inside another dungeon?']
  ],
  'General Anime': [
    ['One Piece|Naruto|Bleach|Dragon Ball','Which show follows the Straw Hat Pirates?|Which series features the Hidden Leaf Village?|Which show features Soul Reapers and Hollows?|Which series features a wish-granting dragon named Shenron?'],
    ['Haikyu!!|Blue Lock|Kuroko’s Basketball|Yuri!!! on Ice','Which series follows Karasuno’s volleyball team?|Which series puts aspiring soccer strikers in a training facility?|Which series features the Generation of Miracles on the court?|Which series follows figure skater Yuri Katsuki?'],
    ['Pikachu|Totoro|Anya|Sailor Moon','Which yellow Pokémon travels with Ash?|Which forest spirit waits at a bus stop with Satsuki?|Which pink-haired child in Spy × Family can read minds?|Which magical heroine transforms from Usagi Tsukino?'],
    ['Fullmetal Alchemist|Death Note|My Hero Academia|Demon Slayer','Which show follows the Elric brothers?|Which show features a deadly notebook and a detective named L?|Which show calls superpowers Quirks?|Which series follows Tanjiro and Nezuko?']
  ]
};

export const topics = Object.keys(groups);
export function bank(topic) {
  return groups[topic].map(([choices, prompts]) => {
    const options = choices.split('|');
    return prompts.split('|').map((prompt, i) => ({ prompt, options, answer: options[i] }));
  });
}
