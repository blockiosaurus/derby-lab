// Track geometry: a straight incline, a circular transition, then a long flat run.
// Distances are in meters along the track's centerline (arc length s).

export interface TrackSpec {
  inclineAngleDeg: number; // slope of the start section
  inclineLength: number; // length of the straight sloped part (m)
  transitionRadius: number; // radius of the curve into the flat (m)
  totalLength: number; // start pin to finish line, along the track (m)
  flatHeight: number; // height of the flat section above the floor (m)
  lanes: number;
  laneSpacing: number; // center-to-center (m)
}

// About 42 ft long with the start pin about 4 ft above the floor (typical pack track).
export const DEFAULT_TRACK: TrackSpec = {
  inclineAngleDeg: 30,
  inclineLength: 2.2,
  transitionRadius: 2.0,
  totalLength: 12.8,
  flatHeight: 0.1,
  lanes: 4,
  laneSpacing: 0.09,
};

export interface TrackPoint {
  x: number; // horizontal distance from the start
  y: number; // height above the floor
  angle: number; // slope angle, radians, positive = downhill
  curvature: number; // 1 / radius, 0 on straights
}

export class Track {
  readonly spec: TrackSpec;
  readonly theta: number;
  readonly arcLength: number;
  readonly startY: number;
  /** Small extra length behind the start so a car's rear axle has track under it. */
  readonly backExtension = 0.3;

  constructor(spec: TrackSpec = DEFAULT_TRACK) {
    this.spec = spec;
    this.theta = (spec.inclineAngleDeg * Math.PI) / 180;
    this.arcLength = spec.transitionRadius * this.theta;
    const R = spec.transitionRadius;
    this.startY =
      spec.flatHeight + R * (1 - Math.cos(this.theta)) + spec.inclineLength * Math.sin(this.theta);
  }

  get finishS(): number {
    return this.spec.totalLength;
  }

  /** Position along the centerline at arc length s (s may be slightly negative). */
  at(s: number): TrackPoint {
    const { inclineLength: L1, transitionRadius: R } = this.spec;
    const th = this.theta;
    if (s <= L1) {
      return {
        x: s * Math.cos(th),
        y: this.startY - s * Math.sin(th),
        angle: th,
        curvature: 0,
      };
    }
    const x1 = L1 * Math.cos(th);
    const y1 = this.startY - L1 * Math.sin(th);
    if (s <= L1 + this.arcLength) {
      // Arc: center sits above the curve. Angle goes from th down to 0.
      const u = s - L1;
      const phi = th - u / R; // current slope angle
      // Center of the circle relative to the start of the arc.
      const cx = x1 + R * Math.sin(th);
      const cy = y1 + R * Math.cos(th);
      return {
        x: cx - R * Math.sin(phi),
        y: cy - R * Math.cos(phi),
        angle: phi,
        curvature: 1 / R,
      };
    }
    const endArc = this.at(L1 + this.arcLength);
    const u = s - L1 - this.arcLength;
    return { x: endArc.x + u, y: this.spec.flatHeight, angle: 0, curvature: 0 };
  }

  /** Lateral offset of a lane's center from the track centerline (m). */
  laneOffset(lane: number): number {
    return (lane - (this.spec.lanes - 1) / 2) * this.spec.laneSpacing;
  }
}
