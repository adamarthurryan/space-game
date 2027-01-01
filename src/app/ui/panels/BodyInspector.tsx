import { ASTEROIDS } from '../../../generation/scenarios/data/asteroids';
import {
  getBody,
  type BodyClass,
  type BodyId,
  type BodySystem,
  type StarInfo,
} from '../../../model/system/body';
import { frozenWater } from '../../../model/surface/frozen';
import { surfaceInputOf } from '../../../model/surface/input';
import { interiorHeat, lifeUnderIce, massLost } from '../../../model/system/recordFacts';
import { useSettings } from '../../store/settings';
import { useSystemRecord, type RecordState } from '../../store/systemRecord';
import { sensorShips, viewThroughTelescope } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import {
  formatAngle,
  formatDensity,
  formatDuration,
  formatGravity,
  formatLuminosity,
  formatMass,
  formatScientific,
} from '../format';
import { NO_SHIPS } from '../sensors/sensorText';
import { useFormat } from '../useFormat';
import { bodyDetails } from './bodyDetails';
import styles from './BodyInspector.module.css';
import { beltRows, ringRows } from './beltText';
import { DepositList } from './DepositList';
import { FeatureList } from './FeatureList';
import { DockWithButton, TargetButton } from './TargetSection';
import { Section } from '../layout/Section';
import { HistoryList } from './HistoryList';
import { Rows } from './Rows';
import { massLostText, PHASE_NAME, starRadiusText, starTypeText } from './starText';
import { useInspectorTime } from './useInspectorTime';
import {
  characterKind,
  characterLine,
  crateringRows,
  temperatureRows,
  worldRows,
} from './worldText';

/** Bodies whose orbit comes from the asteroid sample (S8-22). */
const SBDB_IDS = new Set(ASTEROIDS.map((a) => a.id));

const CLASS_NAME: Record<BodyClass, string> = {
  star: 'Star',
  planet: 'Planet',
  'dwarf-planet': 'Dwarf planet',
  moon: 'Moon',
  asteroid: 'Asteroid',
  comet: 'Comet',
};

/**
 * The selected body's star facts (S13-30, stars only), physical data, present-day world (S15-37,
 * generated planets and large moons), orbit and SOI (S2-18), updated at 10 Hz, as collapsible
 * sections (S10-27), all open by default, under a header with Focus, Target and Dock with. With
 * Settings → Developer → Show generator history on, a generated body's History follows, closed at
 * first (S15-37, decision 637), and a body's Deposits after it, closed too (S16-31, decision 646), with a generated world's
 * Features under them (S16d-4).
 */
export function BodyInspector() {
  const selected = useView((s) => s.selected);
  const system = useWorld((s) => s.world.system);
  const now = useSimTime();
  // The orbit is shown at the preview time while previewing (S7-9).
  const { t, previewing } = useInspectorTime(now);
  const f = useFormat();
  const made = useSystemRecord();
  const record = made.status === 'ready' ? made.record : null;
  const developer = useSettings((s) => s.developer.generatorHistory);
  if (!selected || selected.kind !== 'body' || !system.bodies[selected.id]) {
    return <p className={styles['empty']}>Nothing selected</p>;
  }

  const body = getBody(system, selected.id);
  const role = body.class === 'moon' ? 'moon' : 'planet';
  const d = bodyDetails(system, body.id, t);
  const p = d.physical;

  // Null for a real body, and for one with no world.
  const surface = surfaceInputOf(system, body.id);

  const physical: [string, string][] = [
    ['Mass', formatMass(p.mass)],
    ['GM', formatScientific(p.mu, 'km³/s²')],
    ['Radius', f.distance(p.radius)],
    // With the inclinations, it tells the kinds of moon apart (S14-27 in planning/sprint-14.md).
    ['Density', formatDensity(p.density)],
    ['Surface gravity', formatGravity(p.surfaceGravity)],
    ['Escape speed', f.speed(p.escapeSpeed)],
  ];
  if (p.siderealDay !== undefined) physical.push(['Sidereal day', formatDuration(p.siderealDay)]);
  if (p.axialTilt !== undefined) physical.push(['Axial tilt', formatAngle(p.axialTilt)]);
  physical.push(...temperatureRows(body.world, p.equilibriumTemperature));
  physical.push(...crateringRows(body.world));
  if (body.rings) physical.push(...ringRows(body.rings, body.radius));

  let orbit: [string, string][] | null = null;
  if (d.orbit) {
    const o = d.orbit;
    const plane = o.referencePlane === 'ecliptic' ? 'ecliptic' : 'Laplace plane';
    orbit = [
      ['Parent', getBody(system, o.parentId).name],
      ['Semi-major axis', f.distance(o.a)],
      ['Eccentricity', o.e.toFixed(4)],
      ['Inclination (ecliptic)', formatAngle(o.inclinationEcliptic)],
    ];
    if (o.inclinationParentEquator !== undefined) {
      orbit.push([
        `Inclination (${getBody(system, o.parentId).name}'s equator)`,
        formatAngle(o.inclinationParentEquator),
      ]);
    }
    if (o.withSpin !== undefined) {
      orbit.push(['Direction', o.withSpin ? 'With the spin' : 'Against the spin']);
    }
    orbit.push(
      [`Ω (${plane})`, formatAngle(o.lan)],
      [`ω (${plane})`, formatAngle(o.argp)],
      ['Period', formatDuration(o.period)],
      ['Periapsis', f.distance(o.periapsis)],
      ['Apoapsis', f.distance(o.apoapsis)],
      ['Distance', f.distance(o.distance)],
      ['Speed', f.speed(o.speed)],
    );
  }

  // A star's own facts (S13-30 in planning/sprint-13.md); its history is under History (S15-37).
  const star: [string, string][] | null = d.star
    ? [
        ['Spectral type', starTypeText(d.star.type, d.star.phase)],
        ['Luminosity', `${formatLuminosity(d.star.luminosity)} L☉`],
        ['Temperature', `${Math.round(d.star.temperature).toLocaleString('en-GB')} K`],
        ['Mass', `${d.star.solarMasses.toFixed(3)} M☉`],
      ]
    : null;
  // An evolved star's size and what it has shed (S16b-25). The body holds only today's mass, so the
  // loss is the record's, and left out for another generator's save, which has none (S16b-53).
  if (star && d.star?.phase) {
    star.push(['Radius', starRadiusText(d.star.solarRadii)]);
    const lost = record && body.id === system.rootId ? massLost(record) : null;
    if (lost !== null) star.push(['Mass lost', massLostText(lost)]);
  }
  const belts = (system.belts ?? []).filter((b) => b.parentId === body.id);

  const soi =
    d.soi.kind === 'radius'
      ? f.distance(d.soi.radius)
      : d.soi.kind === 'minor'
        ? 'none (minor body)'
        : '—';

  return (
    <section aria-label={`${body.name} details`}>
      <h3 className={styles['name']}>{body.name}</h3>
      <p className={styles['subtitle']}>
        {body.star ? starSubtitle(body.star) : CLASS_NAME[body.class]}
        {body.major ? '' : ' · minor'}
      </p>
      <div className={styles['header']}>
        <button
          type="button"
          className={styles['action']}
          title="Centre the map on this body (F)"
          onClick={() => useView.getState().focusOn({ kind: 'body', id: body.id })}
        >
          Focus
        </button>
        <TargetButton target={{ kind: 'body', id: body.id }} />
        <TelescopeButton id={body.id} name={body.name} />
        {!body.major && <DockWithButton target={{ kind: 'body', id: body.id }} />}
      </div>
      {star && (
        <Section id="body.star" title="Star" defaultOpen>
          <Rows rows={star} />
        </Section>
      )}
      <Section id="body.physical" title="Physical" defaultOpen>
        <Rows rows={physical} />
      </Section>
      {belts.length > 0 && (
        <Section id="body.belts" title="Belts" defaultOpen>
          {belts.map((b) => (
            <div key={b.id}>
              <h5 className={styles['belt']}>{b.name}</h5>
              <Rows rows={beltRows(b, f.distance)} label={b.name} />
            </div>
          ))}
        </Section>
      )}
      {body.world && (
        <Section id="body.world" title="World" defaultOpen>
          <p className={styles['character']}>
            {characterLine(body.world, characterKind(body.radius, body.world, role), role)}
          </p>
          <Rows
            rows={worldRows(
              body.world,
              record && interiorHeat(record, body.id),
              record && lifeUnderIce(record, body.id),
              surface && frozenWater(surface),
            )}
            label="World"
          />
        </Section>
      )}
      {orbit && (
        <Section
          id="body.orbit"
          title="Orbit"
          defaultOpen
          previewT={previewing ? t : null}
          now={now}
        >
          <Rows rows={orbit} previewed={previewing} />
          {SBDB_IDS.has(body.id) && (
            <p className={styles['hint']}>
              JPL SBDB osculating elements, propagated as a two-body orbit
            </p>
          )}
        </Section>
      )}
      <Section id="body.soi" title="Sphere of influence" defaultOpen>
        <Rows rows={[['SOI radius', soi]]} />
      </Section>
      {developer && made.status !== 'none' && (
        <Section id="body.history" title="History">
          <BodyHistory made={made} system={system} id={body.id} />
        </Section>
      )}
      {/* Until sprint 17 hides what isn't known, deposits are a developer view (decision 646). */}
      {developer && body.deposits && body.deposits.length > 0 && (
        <Section id="body.deposits" title="Deposits" badge={{ count: body.deposits.length }}>
          <DepositList deposits={body.deposits} label={`Deposits of ${body.name}`} />
          <p className={styles['hint']}>
            Grade, setting, hidden number, estimated tonnes within reach and the rule that placed
            each
          </p>
        </Section>
      )}
      {developer && surface && (
        <Section id="body.features" title="Features">
          <FeatureList input={surface} deposits={surface.deposits} name={body.name} />
          <p className={styles['hint']}>
            Where each deposit lies and what is on the ground there, then the surface’s features
          </p>
        </Section>
      )}
    </section>
  );
}

/** View through telescope (S16e-10 in planning/sprint-16e.md): the sensors view, on the active ship if there is one. */
function TelescopeButton({ id, name }: { id: BodyId; name: string }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const none = sensorShips(world).length === 0;
  return (
    <button
      type="button"
      className={styles['action']}
      disabled={none}
      title={none ? NO_SHIPS : `See ${name} through a telescope on a ship, in the sensors view`}
      onClick={() => viewThroughTelescope(id)}
    >
      View through telescope
    </button>
  );
}

/** The developer view's words while the current game has no record to read a history from. */
const NO_HISTORY: Readonly<Record<'changed' | 'making' | 'failed', string>> = {
  // What is made again from its seed would be another system's (S15-5).
  changed: "The generator has changed since this save, so its history can't be shown",
  making: 'Working out the history…',
  failed: "The history couldn't be worked out",
};

/** "G-type star", or "G-type star · red giant" (S16b-25). */
const starSubtitle = ({ type, phase }: StarInfo) =>
  `${type}-type star${phase ? ` · ${PHASE_NAME[phase]}` : ''}`;

/** A generated body's history (S15-37), or why it can't be shown (S15-5). */
function BodyHistory({
  made,
  system,
  id,
}: {
  made: Exclude<RecordState, { status: 'none' }>;
  system: BodySystem;
  id: BodyId;
}) {
  if (made.status !== 'ready') return <p className={styles['hint']}>{NO_HISTORY[made.status]}</p>;
  return (
    <HistoryList
      entries={made.record.history[id] ?? []}
      nameOf={(other) => system.bodies[other]?.name}
      label={`History of ${getBody(system, id).name}`}
    />
  );
}
