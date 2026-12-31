import type { DressStyle, GenderSet } from '../types';

export interface ArmPoseProps {
  dressStyle?: DressStyle;
  genderSet?: GenderSet;
}

interface ArmCoordinates {
  lx: number;
  rx: number;
  isShortSleeve: boolean;
  isMidSleeve: boolean;
  isAbaya: boolean;
}

function getArmCoordinates(dressStyle: DressStyle, genderSet: GenderSet): ArmCoordinates {
  const isFemale = genderSet === 'female';
  return {
    lx: isFemale ? 90 : 83,
    rx: isFemale ? 150 : 157,
    isShortSleeve: dressStyle === 'tshirt',
    isMidSleeve: dressStyle === 'kameez' || dressStyle === 'kurti',
    isAbaya: dressStyle === 'abaya',
  };
}

function quadPoint(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  t: number,
): [number, number] {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

function Limb({
  shoulder,
  elbow,
  hand,
  sleeveKind,
  isAbaya,
}: {
  shoulder: [number, number];
  elbow: [number, number];
  hand: [number, number];
  sleeveKind: 'short' | 'mid' | 'long';
  isAbaya: boolean;
}) {
  const sleeveWidth = isAbaya ? 11.8 : 10.2;
  const forearmWidth = 7.8;
  const fullPath = `M ${shoulder[0]} ${shoulder[1]} Q ${elbow[0]} ${elbow[1]} ${hand[0]} ${hand[1]}`;

  if (sleeveKind === 'long') {
    const cuffEnd = quadPoint(shoulder, elbow, hand, 0.9);
    const cuffCtrl: [number, number] = [
      shoulder[0] + (elbow[0] - shoulder[0]) * 0.9,
      shoulder[1] + (elbow[1] - shoulder[1]) * 0.9,
    ];
    const sleevePath = `M ${shoulder[0]} ${shoulder[1]} Q ${cuffCtrl[0]} ${cuffCtrl[1]} ${cuffEnd[0]} ${cuffEnd[1]}`;
    return (
      <>
        <path
          d={sleevePath}
          fill="none"
          stroke="var(--rw-ink)"
          strokeWidth={sleeveWidth + 2.3}
          strokeLinecap="round"
        />
        <path
          d={sleevePath}
          fill="none"
          stroke="var(--rw-dress)"
          strokeWidth={sleeveWidth}
          strokeLinecap="round"
        />
        <ellipse
          cx={hand[0]}
          cy={hand[1]}
          rx="4.2"
          ry="3.6"
          fill="var(--rw-skin)"
          stroke="var(--rw-ink)"
          strokeWidth="1.2"
        />
      </>
    );
  }

  const splitT = sleeveKind === 'short' ? 0.34 : 0.68;
  const cuff = quadPoint(shoulder, elbow, hand, splitT);
  const sleeveCtrl: [number, number] = [
    shoulder[0] + (elbow[0] - shoulder[0]) * splitT,
    shoulder[1] + (elbow[1] - shoulder[1]) * splitT,
  ];
  const sleevePath = `M ${shoulder[0]} ${shoulder[1]} Q ${sleeveCtrl[0]} ${sleeveCtrl[1]} ${cuff[0]} ${cuff[1]}`;

  return (
    <>
      <path
        d={fullPath}
        fill="none"
        stroke="var(--rw-ink)"
        strokeWidth={forearmWidth + 2.3}
        strokeLinecap="round"
      />
      <path
        d={fullPath}
        fill="none"
        stroke="var(--rw-skin)"
        strokeWidth={forearmWidth}
        strokeLinecap="round"
      />
      <path
        d={sleevePath}
        fill="none"
        stroke="var(--rw-ink)"
        strokeWidth={sleeveWidth + 2.1}
        strokeLinecap="round"
      />
      <path
        d={sleevePath}
        fill="none"
        stroke="var(--rw-dress)"
        strokeWidth={sleeveWidth - 0.2}
        strokeLinecap="round"
      />
      <ellipse
        cx={hand[0]}
        cy={hand[1]}
        rx="4.2"
        ry="3.6"
        fill="var(--rw-skin)"
        stroke="var(--rw-ink)"
        strokeWidth="1.2"
      />
    </>
  );
}

/** Active typing posture with subtle forearm bob classes matching remote-workspace.css. */
export function TypingArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isMidSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const sleeveKind = isShortSleeve ? 'short' : isMidSleeve ? 'mid' : 'long';

  return (
    <g data-part="arms" data-pose="typing">
      <g className="rw-typing-forearm-left">
        <Limb
          shoulder={[lx, 161]}
          elbow={[lx - 10, 136]}
          hand={[106, 114]}
          sleeveKind={sleeveKind}
          isAbaya={isAbaya}
        />
      </g>
      <g className="rw-typing-forearm-right">
        <Limb
          shoulder={[rx, 161]}
          elbow={[rx + 10, 136]}
          hand={[134, 114]}
          sleeveKind={sleeveKind}
          isAbaya={isAbaya}
        />
      </g>
    </g>
  );
}

/** DND / thinking posture: left forearm on desk, right hand thoughtfully raised near cheek/chin. */
export function ThinkingArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isMidSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const sleeveKind = isShortSleeve ? 'short' : isMidSleeve ? 'mid' : 'long';

  return (
    <g data-part="arms" data-pose="thinking">
      <Limb
        shoulder={[lx, 161]}
        elbow={[lx - 8, 139]}
        hand={[95, 122]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
      <Limb
        shoulder={[rx, 161]}
        elbow={[rx + 11, 148]}
        hand={[134, 136]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
    </g>
  );
}

/** Meeting posture: both arms calm beside laptop. */
export function StillArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isMidSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const sleeveKind = isShortSleeve ? 'short' : isMidSleeve ? 'mid' : 'long';

  return (
    <g data-part="arms" data-pose="still">
      <Limb
        shoulder={[lx, 161]}
        elbow={[lx - 8, 138]}
        hand={[100, 122]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
      <Limb
        shoulder={[rx, 161]}
        elbow={[rx + 8, 138]}
        hand={[140, 122]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
    </g>
  );
}

/** Notes posture: left arm steady near laptop, right hand gently writing on desk notebook. */
export function NotesArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isMidSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const sleeveKind = isShortSleeve ? 'short' : isMidSleeve ? 'mid' : 'long';

  return (
    <g data-part="arms" data-pose="notes">
      <Limb
        shoulder={[lx, 161]}
        elbow={[lx - 8, 138]}
        hand={[104, 118]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
      <g className="rw-notes-hand">
        <Limb
          shoulder={[rx, 161]}
          elbow={[rx + 12, 134]}
          hand={[166, 106]}
          sleeveKind={sleeveKind}
          isAbaya={isAbaya}
        />
        <line
          x1="165"
          y1="106"
          x2="173"
          y2="98"
          stroke="var(--rw-brass)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

/** Call posture: left hand near desk, right hand resting lightly by headset. */
export function CallArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isMidSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const sleeveKind = isShortSleeve ? 'short' : isMidSleeve ? 'mid' : 'long';

  return (
    <g data-part="arms" data-pose="call">
      <Limb
        shoulder={[lx, 161]}
        elbow={[lx - 8, 138]}
        hand={[98, 122]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
      <Limb
        shoulder={[rx, 161]}
        elbow={[rx + 12, 146]}
        hand={[139, 133]}
        sleeveKind={sleeveKind}
        isAbaya={isAbaya}
      />
    </g>
  );
}

/** Sleeping posture: arms folded neatly on desk top as a cushion under head. */
export function SleepingArms({ dressStyle = 'shirt', genderSet = 'male' }: ArmPoseProps) {
  const { lx, rx, isShortSleeve, isAbaya } = getArmCoordinates(dressStyle, genderSet);
  const fill = isShortSleeve ? 'var(--rw-skin)' : 'var(--rw-dress)';

  return (
    <g data-part="arms" data-pose="sleeping">
      <path
        d={`M ${lx} 161 Q ${lx - 9} 142 97 132 L 136 128`}
        fill="none"
        stroke="var(--rw-ink)"
        strokeWidth={isAbaya ? 13.5 : 11.8}
        strokeLinecap="round"
      />
      <path
        d={`M ${lx} 161 Q ${lx - 9} 142 97 132 L 136 128`}
        fill="none"
        stroke={fill}
        strokeWidth={isAbaya ? 11.2 : 9.6}
        strokeLinecap="round"
      />
      <path
        d={`M ${rx} 161 Q ${rx + 9} 142 143 132 L 104 128`}
        fill="none"
        stroke="var(--rw-ink)"
        strokeWidth={isAbaya ? 13.5 : 11.8}
        strokeLinecap="round"
      />
      <path
        d={`M ${rx} 161 Q ${rx + 9} 142 143 132 L 104 128`}
        fill="none"
        stroke={fill}
        strokeWidth={isAbaya ? 11.2 : 9.6}
        strokeLinecap="round"
      />
    </g>
  );
}
