import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  ANCHORS,
  AvatarPreview,
  DESK_ITEMS,
  DRESS_COLORS,
  DeskTile,
  HAIR_COLORS,
  LABELS,
  OPTIONS_BY_GENDER,
  STICKY_NOTE_PALETTES,
  resolveStickyPalette,
  type AvatarPreference,
  type VisualState,
} from '@/components/remote-workspace-visuals';
import { RemoteWorkspacePreview } from '@/components/remote-workspace-visuals/preview/RemoteWorkspacePreview';

const MALE_PREF: AvatarPreference = {
  genderSet: 'male',
  hairStyle: 'big',
  hairColor: 'black',
  headCovering: 'tupi',
  dressStyle: 'panjabi',
  dressColor: 'green',
  deskItems: ['coffee_mug', 'clock'],
};

const FEMALE_HIJAB_PREF: AvatarPreference = {
  genderSet: 'female',
  hairStyle: 'female_long',
  hairColor: 'dark_brown',
  headCovering: 'hijab',
  dressStyle: 'abaya',
  dressColor: 'maroon',
  deskItems: ['plant', 'calendar', 'notebook_stack', 'water_bottle'],
};

describe('Remote Workspace SVG Visuals', () => {
  it('exports option catalogs, anchors, swatches, and labels matching the spec', () => {
    expect(OPTIONS_BY_GENDER.male.hairStyle).toEqual([
      'small',
      'medium',
      'big',
    ]);
    expect(OPTIONS_BY_GENDER.female.hairStyle).toEqual(['female_long', 'female_bun']);
    expect(OPTIONS_BY_GENDER.male.headCovering).toEqual(['none', 'tupi', 'cap']);
    expect(OPTIONS_BY_GENDER.female.headCovering).toEqual(['none', 'hijab', 'orna']);
    expect(OPTIONS_BY_GENDER.male.dressStyle).toEqual(['shirt', 'tshirt', 'panjabi']);
    expect(OPTIONS_BY_GENDER.female.dressStyle).toEqual(['kameez', 'kurti', 'abaya']);
    expect(HAIR_COLORS).toHaveLength(4);
    expect(DRESS_COLORS).toHaveLength(8);
    expect(DESK_ITEMS).toHaveLength(10);
    expect(LABELS.big).toBe('Big');
    expect(LABELS.notebook_stack).toBe('Pile of notebooks');
    expect(LABELS.rubiks_cube).toBe("Rubik's cube");
    expect(ANCHORS.talk).toEqual({ x: 120, y: 47 });
    expect(ANCHORS.talkEmpty).toBeDefined();
  });

  it('renders every visual state with exact laptop mode, props, audio accessory, and chair sign', () => {
    const expectations: Array<{
      state: VisualState;
      laptopMode: string;
      hasAvatar: boolean;
      audio?: 'headset' | 'headphones';
      signKind?: string;
      hasLunch?: boolean;
      hasPrayer?: boolean;
      hasZzz?: boolean;
    }> = [
      { state: 'active', laptopMode: 'open', hasAvatar: true },
      { state: 'brb', laptopMode: 'open', hasAvatar: false, signKind: 'brb' },
      { state: 'in_call', laptopMode: 'open', hasAvatar: true, audio: 'headset' },
      { state: 'prayer', laptopMode: 'open', hasAvatar: false, signKind: 'prayer', hasPrayer: true },
      { state: 'lunch', laptopMode: 'closed', hasAvatar: false, signKind: 'lunch', hasLunch: true },
      { state: 'meeting', laptopMode: 'video', hasAvatar: true, audio: 'headphones' },
      { state: 'dnd', laptopMode: 'open', hasAvatar: true, audio: 'headphones', signKind: 'dnd' },
      { state: 'sleeping', laptopMode: 'dimmed', hasAvatar: true, hasZzz: true },
    ];

    for (const item of expectations) {
      const { container, unmount } = render(
        <DeskTile
          state={item.state}
          pref={MALE_PREF}
          name="Saad"
          designation="Software Engineer"
          signText={item.signKind === 'brb' ? 'Back in 5 min' : undefined}
          animationDelaySec={-3.5}
        />,
      );

      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('viewBox')).toBe('0 0 240 264');
      expect(svg?.getAttribute('overflow')).toBe('visible');
      expect(svg?.getAttribute('role')).toBe('img');

      expect(container.querySelector(`[data-part="laptop"][data-mode="${item.laptopMode}"]`)).not.toBeNull();
      expect(Boolean(container.querySelector('[data-part="avatar"]'))).toBe(item.hasAvatar);

      if (item.audio) {
        expect(
          container.querySelector(`[data-part="avatar-audio"][data-audio="${item.audio}"]`),
        ).not.toBeNull();
      } else {
        expect(container.querySelector('[data-part="avatar-audio"]')).toBeNull();
      }

      if (item.signKind) {
        expect(
          container.querySelector(`[data-part="chair-sign"][data-kind="${item.signKind}"]`),
        ).not.toBeNull();
      } else {
        expect(container.querySelector('[data-part="chair-sign"]')).toBeNull();
      }

      expect(Boolean(container.querySelector('[data-part="lunch-set"]'))).toBe(Boolean(item.hasLunch));
      expect(Boolean(container.querySelector('[data-part="prayer-items"]'))).toBe(Boolean(item.hasPrayer));
      expect(Boolean(container.querySelector('[data-part="zzz"]'))).toBe(Boolean(item.hasZzz));

      // Performance & safety budget: no SVG filters/raster images, < 150 SVG elements
      expect(container.querySelectorAll('filter, image').length).toBe(0);
      expect(svg!.querySelectorAll('*').length).toBeLessThan(150);

      unmount();
    }
  });

  it('hides hair under hijab and orna while preserving hair under tupi and cap', () => {
    const { container: hijabContainer } = render(
      <DeskTile
        state="active"
        pref={FEMALE_HIJAB_PREF}
        name="Nadia"
        designation="HR Manager"
        animationDelaySec={-1}
      />,
    );
    expect(hijabContainer.querySelector('[data-part="avatar-hair"]')).toBeNull();
    expect(hijabContainer.querySelector('[data-covering="hijab"]')).not.toBeNull();

    const { container: ornaContainer } = render(
      <DeskTile
        state="active"
        pref={{ ...FEMALE_HIJAB_PREF, headCovering: 'orna' }}
        name="Aisha"
        designation="QA Engineer"
        animationDelaySec={-2}
      />,
    );
    expect(ornaContainer.querySelector('[data-part="avatar-hair"]')).toBeNull();
    expect(ornaContainer.querySelector('[data-covering="orna"]')).not.toBeNull();

    const { container: tupiContainer } = render(
      <DeskTile
        state="active"
        pref={MALE_PREF}
        name="Saad"
        designation="Engineer"
        animationDelaySec={-2}
      />,
    );
    expect(tupiContainer.querySelector('[data-part="avatar-hair"]')).not.toBeNull();
    expect(tupiContainer.querySelector('[data-covering="tupi"]')).not.toBeNull();
  });

  it('renders plain text safely in TalkBubble, StickyNote, and Nameplate and sets rw-talking class', () => {
    const { container } = render(
      <DeskTile
        state="active"
        pref={MALE_PREF}
        name="Saad Ferozee"
        designation="Senior Software Engineer"
        talkText="<script>alert(1)</script> Anyone free?"
        noteText="<b>Deploying</b> to staging"
        animationDelaySec={-4.2}
        highlighted
        ariaLabel="Saad, Senior Software Engineer, Active"
      />,
    );

    const svg = container.querySelector('svg');
    expect(svg?.classList.contains('rw-talking')).toBe(true);
    expect(svg?.getAttribute('aria-label')).toBe('Saad, Senior Software Engineer, Active');
    expect(svg?.style.getPropertyValue('--rw-delay')).toBe('-4.2s');
    expect(svg?.classList.contains('rw-own-desk')).toBe(true);
    expect(container.querySelector('[data-part="desk-highlight"]')).toBeNull();
    expect(container.querySelector('[data-part="nameplate"][data-own="true"]')).not.toBeNull();
    expect(container.querySelector('.rw-laptop-scroll')).not.toBeNull();
    expect(
      container.querySelector('[data-part="sticky-note"] foreignObject')?.getAttribute('height'),
    ).toBe('21.2');
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script> Anyone free?');
    expect(container.textContent).toContain('<b>Deploying</b> to staging');

    const distinctPalettes = new Set(
      ['Alice:Note A', 'Bob:Note B', 'Clara:Note C', 'Danish:Note D', 'Eva:Note E', 'Farhan:Note F'].map(
        (seed) => resolveStickyPalette(seed).bg,
      ),
    );
    expect(STICKY_NOTE_PALETTES).toHaveLength(6);
    expect(distinctPalettes.size).toBeGreaterThan(1);
    expect(resolveStickyPalette('Saad:Check PR')).toEqual(resolveStickyPalette('Saad:Check PR'));
  });

  it('places prayer break phone, wallet, and watch cleanly on the right side of the desk', () => {
    const { container } = render(
      <DeskTile
        state="prayer"
        pref={MALE_PREF}
        name="Saad Ferozee"
        designation="Engineer"
        animationDelaySec={0}
      />,
    );

    const prayerGroup = container.querySelector('[data-part="prayer-items"]');
    expect(prayerGroup).not.toBeNull();
    const xCoords = Array.from(prayerGroup!.querySelectorAll('rect, circle'))
      .map((el) => Number(el.getAttribute('x') ?? el.getAttribute('cx')))
      .filter((n) => !Number.isNaN(n));
    expect(Math.min(...xCoords)).toBeGreaterThanOrEqual(164);
  });

  it('renders AvatarPreview with only avatar and chair', () => {
    const { container } = render(<AvatarPreview pref={FEMALE_HIJAB_PREF} state="in_call" />);
    expect(container.querySelector('[data-part="avatar"]')).not.toBeNull();
    expect(container.querySelector('[data-part="chair"]')).not.toBeNull();
    expect(container.querySelector('[data-part="desk"]')).toBeNull();
    expect(container.querySelector('[data-part="laptop"]')).toBeNull();
  });

  it('renders dev preview page with working pause, reduced-motion, and theme toggles', () => {
    const { container } = render(<RemoteWorkspacePreview />);
    expect(screen.getByText(/Remote Workspace SVG Components/i)).toBeInTheDocument();

    const pauseBtn = screen.getByRole('button', { name: /Pause animations/i });
    fireEvent.click(pauseBtn);
    expect(container.querySelector('.rw-paused')).not.toBeNull();

    const reducedBtn = screen.getByRole('button', { name: /Reduced motion: OFF/i });
    fireEvent.click(reducedBtn);
    expect(container.querySelector('.rw-reduced-motion')).not.toBeNull();

    const themeBtn = screen.getByRole('button', { name: /Theme: Dark/i });
    fireEvent.click(themeBtn);
    expect(container.querySelector('[data-rw-theme="light"]')).not.toBeNull();
  });
});
