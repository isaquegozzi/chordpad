import type { SetlistRecord, SongRecord } from './types';

const NOW = 1764950400000;

export const SEED_SONGS: SongRecord[] = [
  {
    id: 'seed-amazing-grace',
    title: 'Amazing Grace',
    artist: 'Traditional (Public Domain)',
    key: 'G',
    capo: 0,
    tempo: 72,
    timeSignature: '3/4',
    tags: ['classic', 'folk', '3/4'],
    createdAt: NOW - 3000,
    updatedAt: NOW - 3000,
    content: `{title: Amazing Grace}
{artist: Traditional (Public Domain)}
{key: G}
{tempo: 72}
{time: 3/4}
{tags: classic, folk, 3/4}

{comment: Intro}
[G]   [G/B]   [C9]   [D]

{start_of_verse: Verse 1}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a [Em7]wretch like [D]me
I [G]once was [G7]lost, but [C]now am [G]found
Was [Em7]blind, but [D]now I [G]see
{end_of_verse}

{start_of_verse: Verse 2}
'Twas [G]grace that [G7]taught my [C]heart to [G]fear
And [G]grace my [Em7]fears re[D]lieved
How [G]precious [G7]did that [C]grace ap[G]pear
The [Em7]hour I [D]first be[G]lieved
{end_of_verse}

{start_of_chorus: Bridge / Final}
{ci: Crescendo suave na última estrofe}
When [G]we've been [G7]there ten [C]thousand [G]years
Bright [G]shining [Em7]as the [D]sun
We've [G]no less [G7]days to [C]sing God's [G]praise
Than [Em7]when we [D]first be[G]gun
{end_of_chorus}
`,
  },
  {
    id: 'seed-luz-da-manha',
    title: 'Luz da Manhã',
    artist: 'ChordPad Demo (Original)',
    key: 'G',
    capo: 0,
    tempo: 84,
    timeSignature: '4/4',
    tags: ['mpb', 'acústico', 'demo'],
    createdAt: NOW - 2000,
    updatedAt: NOW - 2000,
    content: `{title: Luz da Manhã}
{artist: ChordPad Demo (Original)}
{key: G}
{tempo: 84}
{time: 4/4}
{tags: mpb, acústico, demo}

{comment: Intro}
[G7M]   [D/F#]   [Em7]   [C7M(9)]

{start_of_verse: Verso 1}
[G7M]Quando o silêncio [D/F#]abre a janela
[Em7]E o vento traz o [C7M(9)]som da manhã
[Am7]Cada acorde [Bm7]encontra o seu lugar
[C7M]Numa canção que [D7(9)]volta a respirar
{end_of_verse}

{start_of_chorus: Refrão}
[G]Deixa a música [D/F#]guiar o compasso
[Em7]Sem pressa, no [C9]tempo exato
[Am7]Do violão ao [G/B]palco aberto
[C7M(9)]A melodia [D7(9)]fica mais [G]perto
{end_of_chorus}

{start_of_bridge: Ponte}
{ci: Só violão e voz na primeira volta}
[C7M]Mesmo fora da [D/C]rede, o som não [Bm7]cai [Em7]
[Am7]Na palma da [D7(9)]mão o ensaio [G]vai
{end_of_bridge}
`,
  },
  {
    id: 'seed-estrada-aberta',
    title: 'Estrada Aberta',
    artist: 'ChordPad Demo (Original)',
    key: 'Bb',
    capo: 3,
    tempo: 108,
    timeSignature: '4/4',
    tags: ['pop', 'capo', 'banda'],
    createdAt: NOW - 1000,
    updatedAt: NOW - 1000,
    content: `{title: Estrada Aberta}
{artist: ChordPad Demo (Original)}
{key: Bb}
{capo: 3}
{tempo: 108}
{time: 4/4}
{tags: pop, capo, banda}

{comment: Intro (2x)}
[Bb]   [F/A]   [Gm7]   [Eb9]

{start_of_verse: Verso 1}
[Bb]Pé na estrada, o [F/A]dia clareou
[Gm7]Cada passo leva a [Eb9]onde eu vou
[Cm7]O horizonte é [Bb/D]grande pra sonhar
[Eb9]E o coração pron[F]to pra tocar
{end_of_verse}

{start_of_chorus: Refrão}
[Bb]Sobe o som, dei[F/A]xa ecoar
[Gm7]Todo o palco vai [Eb9]vibrar
[Cm7]No mesmo tom, [Bb/D]na mesma voz
[Eb9]A estrada inteira [F]é pra [Bb]nós
{end_of_chorus}
`,
  },
];

export const SEED_SETLISTS: SetlistRecord[] = [
  {
    id: 'seed-setlist-demo',
    name: 'Ensaio Acústico — Demo',
    date: new Date().toISOString().slice(0, 10),
    notes: 'Repertório de exemplo com override de tom e capo por música.',
    createdAt: NOW,
    updatedAt: NOW,
    items: [
      {
        id: 'item-1',
        songId: 'seed-luz-da-manha',
        notes: 'Começar no dedilhado suave.',
      },
      {
        id: 'item-2',
        songId: 'seed-estrada-aberta',
        capoOverride: 3,
        notes: 'Violão com Capo 3 (formas de G); banda no tom real Bb.',
      },
      {
        id: 'item-3',
        songId: 'seed-amazing-grace',
        keyOverride: 'F',
        notes: 'Baixado 1 tom para voz contralto.',
      },
    ],
  },
];
