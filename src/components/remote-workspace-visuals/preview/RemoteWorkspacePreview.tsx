'use client';

import { useState } from 'react';
import {
  AvatarPreview,
  DESK_ITEMS,
  DRESS_COLORS,
  DeskTile,
  HAIR_COLORS,
  LABELS,
  OPTIONS_BY_GENDER,
  type AvatarPreference,
  type DeskItem,
  type DressStyle,
  type HairStyle,
  type HeadCovering,
  type VisualState,
} from '../index';

const ALL_STATES: readonly VisualState[] = [
  'active',
  'brb',
  'in_call',
  'prayer',
  'lunch',
  'meeting',
  'dnd',
  'sleeping',
];

const DEFAULT_MALE: AvatarPreference = {
  genderSet: 'male',
  hairStyle: 'medium',
  hairColor: 'black',
  headCovering: 'none',
  dressStyle: 'shirt',
  dressColor: 'navy',
  deskItems: ['coffee_mug', 'clock'],
};

const DEFAULT_FEMALE_HIJAB: AvatarPreference = {
  genderSet: 'female',
  hairStyle: 'female_long',
  hairColor: 'dark_brown',
  headCovering: 'hijab',
  dressStyle: 'abaya',
  dressColor: 'maroon',
  deskItems: ['plant', 'calendar', 'notebook_stack'],
};

const STATE_SIGN_TEXT: Partial<Record<VisualState, string>> = {
  brb: 'Back in 5 min',
  prayer: 'Prayer break',
  lunch: 'Lunch',
  dnd: 'DND',
};

const SAMPLE_OFFICE_ROW: Array<{
  id: string;
  name: string;
  designation: string;
  state: VisualState;
  signText?: string;
  talkText?: string | null;
  noteText?: string | null;
  delay: number;
  highlighted?: boolean;
  pref: AvatarPreference;
}> = [
  {
    id: 'row-1',
    name: 'Saad',
    designation: 'Software Engineer',
    state: 'active',
    talkText: 'Anyone free to review PR #142?',
    noteText: 'Deploying to staging at 4 PM',
    delay: -0.6,
    highlighted: true,
    pref: {
      genderSet: 'male',
      hairStyle: 'big',
      hairColor: 'black',
      headCovering: 'none',
      dressStyle: 'panjabi',
      dressColor: 'green',
      deskItems: ['coffee_mug', 'clock'],
    },
  },
  {
    id: 'row-2',
    name: 'Nadia',
    designation: 'HR Manager',
    state: 'in_call',
    delay: -2.4,
    pref: {
      genderSet: 'female',
      hairStyle: 'female_long',
      hairColor: 'dark_brown',
      headCovering: 'hijab',
      dressStyle: 'kameez',
      dressColor: 'sky',
      deskItems: ['plant', 'calendar', 'notebook_stack'],
    },
  },
  {
    id: 'row-3',
    name: 'Farhan',
    designation: 'Lead Backend',
    state: 'meeting',
    delay: -4.1,
    pref: {
      genderSet: 'male',
      hairStyle: 'small',
      hairColor: 'dark_brown',
      headCovering: 'tupi',
      dressStyle: 'shirt',
      dressColor: 'white',
      deskItems: ['rubiks_cube', 'water_bottle'],
    },
  },
  {
    id: 'row-4',
    name: 'Mehedi',
    designation: 'Frontend Dev',
    state: 'dnd',
    signText: 'DND',
    noteText: 'Heads down on release QA',
    delay: -5.9,
    pref: {
      genderSet: 'male',
      hairStyle: 'medium',
      hairColor: 'brown',
      headCovering: 'cap',
      dressStyle: 'tshirt',
      dressColor: 'black',
      deskItems: ['toy_car'],
    },
  },
  {
    id: 'row-5',
    name: 'Tasfia',
    designation: 'UI Designer',
    state: 'active',
    delay: -7.5,
    pref: {
      genderSet: 'female',
      hairStyle: 'female_bun',
      hairColor: 'black',
      headCovering: 'none',
      dressStyle: 'kurti',
      dressColor: 'mustard',
      deskItems: ['pen_pot', 'notebook_stack'],
    },
  },
  {
    id: 'row-6',
    name: 'Ashik',
    designation: 'Full-Stack Dev',
    state: 'brb',
    signText: 'Back in 4 min',
    delay: -8.9,
    pref: {
      genderSet: 'male',
      hairStyle: 'medium',
      hairColor: 'black',
      headCovering: 'none',
      dressStyle: 'tshirt',
      dressColor: 'navy',
      deskItems: ['table_lamp', 'clock'],
    },
  },
  {
    id: 'row-7',
    name: 'Siam',
    designation: 'Platform Eng',
    state: 'prayer',
    signText: 'Prayer break',
    delay: -10.3,
    pref: {
      genderSet: 'male',
      hairStyle: 'small',
      hairColor: 'grey',
      headCovering: 'tupi',
      dressStyle: 'panjabi',
      dressColor: 'grey',
      deskItems: ['coffee_mug', 'clock'],
    },
  },
  {
    id: 'row-8',
    name: 'Aisha',
    designation: 'QA Engineer',
    state: 'sleeping',
    delay: -11.4,
    pref: {
      genderSet: 'female',
      hairStyle: 'female_long',
      hairColor: 'brown',
      headCovering: 'orna',
      dressStyle: 'abaya',
      dressColor: 'maroon',
      deskItems: ['plant', 'calendar', 'notebook_stack'],
    },
  },
];

const ALL_HAIR_STYLES: readonly HairStyle[] = [
  ...OPTIONS_BY_GENDER.male.hairStyle,
  ...OPTIONS_BY_GENDER.female.hairStyle,
];

const ALL_COVERINGS: readonly HeadCovering[] = ['none', 'tupi', 'cap', 'hijab', 'orna'];

const ALL_DRESS_STYLES: readonly DressStyle[] = [
  ...OPTIONS_BY_GENDER.male.dressStyle,
  ...OPTIONS_BY_GENDER.female.dressStyle,
];

export function RemoteWorkspacePreview() {
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  const stageClass = [
    paused ? 'rw-paused' : '',
    reducedMotion ? 'rw-reduced-motion' : '',
    darkMode ? 'rw-dark bg-[#0B0F0E] text-[#F0F5F2]' : 'rw-light bg-[#F5F2EB] text-[#232421]',
  ]
    .filter(Boolean)
    .join(' ');

  const cardClass = darkMode
    ? 'rounded-2xl border border-[#23302B] bg-[#131A17] p-4'
    : 'rounded-2xl border border-[#E3DED4] bg-[#FBF9F5] p-4';

  const mutedText = darkMode ? 'text-[#A3B3AC]' : 'text-[#49453E]';

  return (
    <div
      data-rw-theme={darkMode ? 'dark' : 'light'}
      className={`min-h-screen px-6 py-8 transition-colors ${stageClass}`}
    >
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Header & §9.5 Global Toggles */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-current/15 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#4CAF7D]">
              Dev Visual Spec Preview
            </p>
            <h1 className="mt-1 text-2xl font-bold">Remote Workspace SVG Components</h1>
            <p className={`mt-1 text-sm ${mutedText}`}>
              Pure inline SVG top-back office tiles, CSS transform/opacity animations, zero filters.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-pressed={paused}
              className="rounded-xl border border-[#2E8B57]/50 bg-[#1F5C3A]/30 px-3.5 py-2 text-xs font-semibold text-[#4CAF7D]"
            >
              {paused ? 'Resume animations (.rw-paused ON)' : 'Pause animations (.rw-paused)'}
            </button>
            <button
              type="button"
              onClick={() => setReducedMotion((v) => !v)}
              aria-pressed={reducedMotion}
              className="rounded-xl border border-[#2E8B57]/50 bg-[#1F5C3A]/30 px-3.5 py-2 text-xs font-semibold text-[#4CAF7D]"
            >
              {reducedMotion ? 'Reduced motion: ON' : 'Reduced motion: OFF'}
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-pressed={darkMode}
              className="rounded-xl border border-[#2E8B57]/50 bg-[#2E8B57] px-3.5 py-2 text-xs font-semibold text-white"
            >
              Theme: {darkMode ? 'Dark' : 'Light'}
            </button>
          </div>
        </header>

        {/* §9.1 Every State (8) for Male & Female with Hijab side by side */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            1. All 8 Visual States — Default Male vs Female with Hijab
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {ALL_STATES.map((state, idx) => (
              <div key={state} className={cardClass}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#4CAF7D]">
                  {LABELS[state]} ({state})
                </p>
                <div className="grid grid-cols-2 gap-3 pt-4">
                  <DeskTile
                    state={state}
                    pref={DEFAULT_MALE}
                    name="Saad"
                    designation="Software Engineer"
                    signText={STATE_SIGN_TEXT[state]}
                    animationDelaySec={-(idx * 1.3)}
                  />
                  <DeskTile
                    state={state}
                    pref={DEFAULT_FEMALE_HIJAB}
                    name="Nadia"
                    designation="Product Manager"
                    signText={STATE_SIGN_TEXT[state]}
                    animationDelaySec={-(idx * 1.3 + 0.7)}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* §9.2 Every Avatar Option */}
        <section className="space-y-6">
          <h2 className="text-lg font-semibold">2. Every Avatar Option</h2>

          {/* Hair styles x Hair colours */}
          <div className={cardClass}>
            <h3 className="mb-3 text-sm font-semibold">Hair Styles × Hair Colours</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {ALL_HAIR_STYLES.flatMap((hairStyle) =>
                HAIR_COLORS.map((hairColor) => (
                  <div
                    key={`${hairStyle}-${hairColor.key}`}
                    className="flex flex-col items-center rounded-xl border border-current/10 p-2"
                  >
                    <div className="w-24">
                      <AvatarPreview
                        state="meeting"
                        pref={{
                          ...DEFAULT_MALE,
                          genderSet: hairStyle.startsWith('female_') ? 'female' : 'male',
                          hairStyle,
                          hairColor: hairColor.key,
                          headCovering: 'none',
                          dressStyle: hairStyle.startsWith('female_') ? 'kameez' : 'tshirt',
                        }}
                      />
                    </div>
                    <span className="mt-1 text-center text-[11px] font-medium">
                      {LABELS[hairStyle]}
                    </span>
                    <span className={`text-[10px] ${mutedText}`}>{hairColor.label}</span>
                  </div>
                )),
              )}
            </div>
          </div>

          {/* Head coverings */}
          <div className={cardClass}>
            <h3 className="mb-3 text-sm font-semibold">Head Coverings</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {ALL_COVERINGS.map((covering) => {
                const isFemale = covering === 'hijab' || covering === 'orna';
                return (
                  <div
                    key={covering}
                    className="flex flex-col items-center rounded-xl border border-current/10 p-2"
                  >
                    <div className="w-28">
                      <AvatarPreview
                        state="active"
                        pref={{
                          ...DEFAULT_MALE,
                          genderSet: isFemale ? 'female' : 'male',
                          hairStyle: isFemale ? 'female_long' : 'big',
                          headCovering: covering,
                          dressStyle: isFemale ? 'abaya' : 'panjabi',
                          dressColor: isFemale ? 'maroon' : 'green',
                        }}
                      />
                    </div>
                    <span className="mt-1 text-xs font-medium">{LABELS[covering]}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dress styles x 2 colours */}
          <div className={cardClass}>
            <h3 className="mb-3 text-sm font-semibold">Dress Styles × 2 Colours</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {ALL_DRESS_STYLES.flatMap((dressStyle, idx) => {
                const isFemale =
                  dressStyle === 'kameez' || dressStyle === 'kurti' || dressStyle === 'abaya';
                const swatches = [
                  DRESS_COLORS[idx % DRESS_COLORS.length]!,
                  DRESS_COLORS[(idx + 3) % DRESS_COLORS.length]!,
                ];
                return swatches.map((swatch) => (
                  <div
                    key={`${dressStyle}-${swatch.key}`}
                    className="flex flex-col items-center rounded-xl border border-current/10 p-2"
                  >
                    <div className="w-24">
                      <AvatarPreview
                        state="active"
                        pref={{
                          genderSet: isFemale ? 'female' : 'male',
                          hairStyle: isFemale ? 'female_bun' : 'small',
                          hairColor: 'black',
                          headCovering: 'none',
                          dressStyle,
                          dressColor: swatch.key,
                          deskItems: [],
                        }}
                      />
                    </div>
                    <span className="mt-1 text-xs font-medium">{LABELS[dressStyle]}</span>
                    <span className={`text-[10px] ${mutedText}`}>{swatch.label}</span>
                  </div>
                ));
              })}
            </div>
          </div>

          {/* Desk items */}
          <div className={cardClass}>
            <h3 className="mb-3 text-sm font-semibold">Desk Items</h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
              {DESK_ITEMS.map((item: DeskItem) => (
                <div
                  key={item}
                  className="flex flex-col items-center rounded-xl border border-current/10 p-2"
                >
                  <DeskTile
                    state="brb"
                    signText="Back in 5 min"
                    pref={{ ...DEFAULT_MALE, deskItems: [item] }}
                    name="Desk"
                    designation={LABELS[item]}
                    animationDelaySec={0}
                  />
                  <span className="mt-1 text-xs font-medium">{LABELS[item]}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* §9.3 Sample Office Row of 8 Mixed Desks */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            3. Sample Office Floor (8 Desks, Out-of-Sync Delays & Subtle Row Overlap)
          </h2>
          <div className={cardClass}>
            <div className="grid grid-cols-2 gap-x-2 pt-10 sm:grid-cols-4">
              {SAMPLE_OFFICE_ROW.map((desk, index) => (
                <div
                  key={desk.id}
                  style={{ zIndex: index + 1 }}
                  className={index >= 4 ? '-mt-4' : ''}
                >
                  <DeskTile
                    state={desk.state}
                    pref={desk.pref}
                    name={desk.name}
                    designation={desk.designation}
                    signText={desk.signText}
                    talkText={desk.talkText}
                    noteText={desk.noteText}
                    animationDelaySec={desk.delay}
                    highlighted={desk.highlighted}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* §9.4 Edge Cases */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">4. Edge Cases</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${cardClass} pt-10`}>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                Very long name & designation
              </p>
              <DeskTile
                state="active"
                pref={DEFAULT_MALE}
                name="Mohammad Abdur Rahman Siddiqui"
                designation="Principal Staff Systems Infrastructure Architect"
                animationDelaySec={-1.5}
              />
            </div>

            <div className={`${cardClass} pt-12`}>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                80-char talk bubble (talking motion active)
              </p>
              <DeskTile
                state="active"
                pref={DEFAULT_FEMALE_HIJAB}
                name="Nadia"
                designation="Engineering Lead"
                talkText="Anyone free for a quick 10-min sync on the Q4 deployment checklist before lunch?"
                animationDelaySec={-3.2}
              />
            </div>

            <div className={`${cardClass} pt-10`}>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                100-char sticky note + longest playful BRB line
              </p>
              <DeskTile
                state="brb"
                pref={{ ...DEFAULT_MALE, deskItems: ['rubiks_cube', 'water_bottle'] }}
                name="Farhan"
                designation="Backend Engineer"
                signText="Be right back… any second now"
                noteText="Deploying database migration to staging right now; please hold merges to dev until 4:30 PM Dhaka!"
                animationDelaySec={-4.7}
              />
            </div>

            <div className={`${cardClass} pt-10`}>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                Talk bubble on empty-chair state (lunch)
              </p>
              <DeskTile
                state="lunch"
                pref={{ ...DEFAULT_MALE, deskItems: ['coffee_mug', 'clock'] }}
                name="Ashik"
                designation="Full-Stack Dev"
                signText="Lunch"
                talkText="Heading downstairs for biryani — back at 2!"
                animationDelaySec={-2.1}
              />
            </div>
          </div>
        </section>

        {/* §9.6 Scale Readability Checks: 1x, 0.75x, 0.5x */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            5. Scale Check — 1×, 0.75×, and 0.5× Readability
          </h2>
          {([1, 0.75, 0.5] as const).map((scale) => (
            <div key={scale} className={cardClass}>
              <p className="mb-3 text-xs font-semibold text-[#4CAF7D]">
                Scale {scale}× (tile width ~{Math.round(240 * scale)}px)
              </p>
              <div className="flex flex-wrap gap-2 pt-8">
                {SAMPLE_OFFICE_ROW.slice(0, 4).map((desk) => (
                  <div key={`${scale}-${desk.id}`} style={{ width: `${Math.round(240 * scale)}px` }}>
                    <DeskTile
                      state={desk.state}
                      pref={desk.pref}
                      name={desk.name}
                      designation={desk.designation}
                      signText={desk.signText}
                      talkText={desk.talkText}
                      noteText={desk.noteText}
                      animationDelaySec={desk.delay}
                      highlighted={desk.highlighted}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
