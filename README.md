# Derby Lab

A 3D derby car designer and race simulator for kids in grades K-8. Kids cut a car from a 7 in block of pine, add weights, paint it, tune the axles and wheels, then race it down a 42 ft, 4-lane track against computer cars. The race is decided by real physics, so a better design really wins, and the results screen explains what would make the car faster.

Runs in any modern browser on tablets and laptops (touch and mouse). Names and designs are stored only in the browser.

## Pack 678

Derby Lab gives a friendly shout-out to Pack 678, the pack we race with: a Pack 678 sticker in the Design Lab, "Go Pack 678!" banners along the track, and a note on the welcome card. The name lives in `src/pack.ts`. All of the art is original; no official logos are used.

## Design Lab

The Design Lab (`src/labUi.ts`) lets kids draw their own side and top outlines, pick stripes, and place stickers, then print real-size templates (`src/print.ts`): a cutting guide to trace onto the kit block, a paint guide, and a sticker sheet. Every page has an inch and centimeter ruler and a 1 inch square to check that the printer did not scale the page. Drawn shapes change the car's weight, balance and air drag in the simulation, and they travel in share links.

## Rules

The simulator follows the general Pinewood Derby car rules (5 oz max, 7 in long, 2-3/4 in wide, kit wheels and axles, dry lubricant only). Common local pack rules, such as "all four wheels touch the track" or "no lightened wheels", are individual toggles on the Rules tab and are off by default.

## Physics

`src/physics.ts` treats the car as a rigid body riding on two axles along the track profile (`src/track.ts`: incline, curved transition, flat run). Gravity acts on the car's real center of mass, so weight placed toward the tail falls further and gives more speed. Energy is lost to axle friction, rolling resistance, guide-rail rubbing and air drag, and spinning the wheels adds effective mass.

## Development

```sh
npm install
npm run dev     # local dev server
npm test        # physics tests
npm run build   # single-file build in dist/index.html
```

Built with [three.js](https://threejs.org/) and [Vite](https://vite.dev/).
