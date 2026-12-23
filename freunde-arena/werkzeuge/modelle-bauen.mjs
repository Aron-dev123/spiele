// Baut aus den KayKit-Originalpaketen die schlanken Modelldateien in src/modelle/.
//
// Aufruf:  npm run modelle -- /pfad/zu/den/kaykit-paketen
//
// - Jede Figur wird ohne Animationen gespeichert.
// - Die Animationen liegen nur einmal in animationen.glb (alle Figuren haben dasselbe Skelett).
// - Alle Kulissenteile landen gemeinsam in kulisse.glb und teilen sich ihre Texturen.
import fs from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, prune, resample, unpartition } from '@gltf-transform/functions';

const quelle = process.argv[2] ?? '/home/user/kaykit-game-assets';
const ziel = path.resolve(import.meta.dirname, '../src/modelle');
const figurenOrdner = `${quelle}/kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf`;
const kerker = `${quelle}/kaykit-dungeon-remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`;
const herbst = `${quelle}/kaykit-halloween-bits-1.0/addons/kaykit_halloween_bits/Assets/gltf`;
const natur = `${quelle}/kaykit-medieval-hexagon-pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/nature`;

const FIGUREN = { ritter: 'Knight', barbar: 'Barbarian', magier: 'Mage', schurke: 'Rogue', kapuze: 'Rogue_Hooded' };

// Nur was das Spiel wirklich benutzt. Weitere Namen stehen im Original bereit (76 Stück).
const ANIMATIONEN = [
  'Idle', '2H_Melee_Idle', 'Running_A', 'Cheer', 'Hit_A', 'Death_A', 'Lie_StandUp', 'Interact',
  '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spinning',
  '2H_Ranged_Shoot', '2H_Ranged_Aiming', 'Spellcast_Shoot', 'Spellcast_Raise', 'Spellcast_Long', 'Throw', 'Block', 'Dodge_Forward', 'Jump_Full_Short',
  '1H_Ranged_Shoot', 'Unarmed_Melee_Attack_Punch_A', 'Use_Item', 'Sit_Chair_Idle', 'Sit_Floor_Down', 'Sit_Floor_Idle', 'Running_B', 'Hit_B', 'Death_B',
  'Unarmed_Idle', 'Unarmed_Melee_Attack_Punch_B', 'Unarmed_Melee_Attack_Kick',
];

const KULISSE = [
  ...['wall', 'wall_half', 'wall_cracked', 'wall_half_endcap_sloped', 'barrier', 'column', 'pillar', 'pillar_decorated',
    'rubble_large', 'rubble_half', 'torch_lit', 'banner_patternA_blue', 'banner_patternA_red', 'banner_patternA_green',
    'banner_patternA_yellow', 'barrel_large', 'crates_stacked'].map((n) => [n, `${kerker}/${n}.gltf.glb`]),
  ...['tree_pine_orange_large', 'tree_pine_orange_medium', 'tree_pine_yellow_large', 'tree_pine_yellow_medium',
    'tree_dead_large', 'post_lantern'].map((n) => [n, `${herbst}/${n}.gltf`]),
  ...['tree_single_A', 'tree_single_B', 'rock_single_A', 'rock_single_C', 'rock_single_D', 'rock_single_E']
    .map((n) => [n, `${natur}/${n}.gltf`]),
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(ziel, { recursive: true });

// Kanäle und Kurven einzeln löschen, sonst bleiben ihre Daten in der Datei.
function animationLoeschen(a) {
  for (const k of a.listChannels()) k.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}

async function schreiben(name, doc) {
  const datei = path.join(ziel, name);
  await io.write(datei, doc);
  console.log(name.padEnd(22), Math.round(fs.statSync(datei).size / 1024), 'KB');
}

for (const [name, original] of Object.entries(FIGUREN)) {
  const doc = await io.read(`${figurenOrdner}/${original}.glb`);
  for (const a of doc.getRoot().listAnimations()) animationLoeschen(a);
  await doc.transform(prune({ keepLeaves: true }), dedup());
  await schreiben(`figur-${name}.glb`, doc);
}

{
  const doc = await io.read(`${figurenOrdner}/Knight.glb`);
  const root = doc.getRoot();
  const vorhanden = new Set(root.listAnimations().map((a) => a.getName()));
  for (const n of ANIMATIONEN) if (!vorhanden.has(n)) throw new Error(`Animation fehlt: ${n}`);
  for (const a of root.listAnimations()) if (!ANIMATIONEN.includes(a.getName())) animationLoeschen(a);
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  await doc.transform(resample(), prune({ keepLeaves: true }), dedup());
  await schreiben('animationen.glb', doc);
}

{
  const ziel = new Document();
  const szene = ziel.createScene('kulisse');
  for (const [name, datei] of KULISSE) {
    const doc = await io.read(datei);
    const karte = mergeDocuments(ziel, doc);
    const alteSzene = karte.get(doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]);
    const huelle = ziel.createNode(name);
    for (const kind of alteSzene.listChildren()) huelle.addChild(kind);
    alteSzene.dispose();
    szene.addChild(huelle);
  }
  ziel.getRoot().setDefaultScene(szene);
  await ziel.transform(dedup(), prune(), unpartition());
  for (const t of ziel.getRoot().listTextures()) console.log('  Textur', t.getName(), t.getSize());
  await schreiben('kulisse.glb', ziel);
}
