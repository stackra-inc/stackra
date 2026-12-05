/**
 * Stackra file contract:
 * Purpose: `BAKEOFF_SAMPLES`, the fixed set of the Arabic speech bake-off: two clips for each of Gulf, Egyptian,
 *          Levantine, Modern Standard Arabic and mixed speech, each a short booking or support sentence written for
 *          the harness, so every provider hears the same words.
 * Boundary: a constant of references and file names only. The clips are synthetic (text to speech of these sentences)
 *           and are made and kept outside every repository, under the directory the run is given; no audio is
 *           committed. A team adding clips of a person's voice uses the `consented` source with the consent record
 *           (ADR 0538 decision 27).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 5 and 27); STA-3330.
 */
import type { BakeoffSample } from "#core/types/bakeoff-sample.type";

/** How every clip of the set is made. */
const SYNTHETIC = {
  kind: "synthetic",
  note: "text to speech of the reference, made outside the repository",
} as const;

/** The bake-off's clips. */
export const BAKEOFF_SAMPLES: readonly BakeoffSample[] = Object.freeze([
  {
    id: "gulf-1",
    dialect: "gulf",
    reference: "ابي احجز موعد بكرة الصبح",
    audio: "gulf-1.wav",
    source: SYNTHETIC,
  },
  {
    id: "gulf-2",
    dialect: "gulf",
    reference: "وش اخر موعد عندكم اليوم",
    audio: "gulf-2.wav",
    source: SYNTHETIC,
  },
  {
    id: "egy-1",
    dialect: "egyptian",
    reference: "عايز احجز ترابيزة لاتنين بكره",
    audio: "egy-1.wav",
    source: SYNTHETIC,
  },
  {
    id: "egy-2",
    dialect: "egyptian",
    reference: "الاوردر بتاعي اتأخر ليه",
    audio: "egy-2.wav",
    source: SYNTHETIC,
  },
  {
    id: "lev-1",
    dialect: "levantine",
    reference: "بدي غير موعدي لبعد بكرا",
    audio: "lev-1.wav",
    source: SYNTHETIC,
  },
  {
    id: "lev-2",
    dialect: "levantine",
    reference: "قديش بتكلف التوصيلة",
    audio: "lev-2.wav",
    source: SYNTHETIC,
  },
  {
    id: "msa-1",
    dialect: "msa",
    reference: "أريد حجز طاولة لشخصين غدا",
    audio: "msa-1.wav",
    source: SYNTHETIC,
  },
  {
    id: "msa-2",
    dialect: "msa",
    reference: "ما حالة طلبي رقم ألف واثنين",
    audio: "msa-2.wav",
    source: SYNTHETIC,
  },
  {
    id: "mix-1",
    dialect: "mixed",
    reference: "ابغى اغير الpassword حقي",
    audio: "mix-1.wav",
    source: SYNTHETIC,
  },
  {
    id: "mix-2",
    dialect: "mixed",
    reference: "ابعتلي الinvoice على الايميل",
    audio: "mix-2.wav",
    source: SYNTHETIC,
  },
]);
