// Extra crossings, grouped by the original four regions. All choices use
// the same forward reach test as the campaign. No special input or scoring.
export function buildEarlyExtras(crossing) {
  return [
    [
      // A slow S with one visible decision and a generous landing after it.
      crossing('Shoal', 36, 'Aim for the lit rim', ({ stride, fork }) => {
        stride(0, .49); stride(-24, .425); stride(24, .43);
        stride(0, .42); fork(1, 1.72, .315);
        stride(0, .42); stride(-14, .445);
      }, 3.23, .35),

      // A high, short reach and a low, long reach both fit the same sweep.
      // The second pair swaps sides. The player can follow either arc.
      crossing('Buoys', 48, 'Choose either buoy', ({ stone }) => {
        stone(1, 0, .44);
        stone(1.85, -.40, .37); stone(1.85, .77, .32);
        stone(2.7, 0, .39);
        stone(3.7, 0, .365);
        stone(4.55, -.77, .32); stone(4.55, .40, .37);
        stone(5.4, 0, .38);
        stone(6.55, .20, .34); stone(7.38, -.09, .355);
        stone(8.38, 0, .41);
      }, 3.08, .38),

      // Each bank breaks once. Cross through the middle or stay on the open side.
      crossing('Estuary', 62, 'Cross between banks', ({ stone }) => {
        stone(1, 0, .43);
        for (const x of [1.52, 3.56, 4.58, 5.60, 6.62]) stone(x, -.78, .345);
        for (const x of [1.52, 2.54, 3.56, 4.58, 6.62]) stone(x, .78, .345);
        stone(2.03, 0, .29, true); stone(3.05, 0, .30, true);
        stone(5.09, 0, .30, true); stone(6.11, 0, .29, true);
        stone(7.13, 0, .38);
        stone(8.13, -.23, .36); stone(9.13, 0, .41);
      }, 2.86, .43),
    ],
    [
      // Isolate the ride on the planted foot before a pair moves together.
      crossing('Bobbing', 43, 'Ride the moving pin', ({ stride }) => {
        stride(0, .45); stride(0, .39, .22); stride(-10, .40);
        stride(10, .37, -.24); stride(0, .38);
        stride(0, .37, .22); stride(0, .36, .22);
        stride(0, .37, -.18); stride(0, .42);
      }, 2.85, .42, 2.55),

      // Two different rhythms. The second pair reverses both exits,
      // exchanging the quick and slow side of the first fork.
      crossing('Duet', 54, 'Read the turn arrows', ({ stone }) => {
        stone(1, 0, .43);
        stone(1.84, -.54, .37);
        stone(1.84, .54, .37);
        stone(2.68, 0, .39);
        stone(3.51, .56, .395); stone(4.34, 0, .395);
        stone(5.34, 0, .37);
        stone(6.18, -.54, .36).turn = -1; stone(6.18, .54, .36).turn = -1;
        stone(7.02, 0, .38);
        stone(7.79, .64, .38); stone(8.56, 0, .38);
        stone(9.56, 0, .40);
      }, 2.34, .32),

      // Gold carries the pin back and forth while the outer shoulders stay put.
      crossing('Tugboat', 66, 'Ride gold or go wide', ({ stride, fork, zigzag }) => {
        stride(0, .43); fork(1, 1.76, .30, .17, 1);
        stride(0, .37); zigzag(2, 32, .385);
        stride(0, .36, -.17); stride(0, .385);
        fork(-1, 1.72, .29, -.17, 1);
        stride(0, .37); zigzag(2, 38, .38); stride(0, .40);
      }, 2.28, .34, 2.25),
    ],
    [
      // Both banks bob. The larger outside stones move in unison while
      // the two gold targets travel in opposite directions.
      crossing('Eddy', 57, 'Watch both currents', ({ stone }) => {
        stone(1, 0, .43);
        stone(1.4, .91, .35, false, .10);
        stone(2.4, .91, .35, false, .10);
        stone(3.4, .91, .35, false, .10);
        stone(1.9, -.44, .30, true, -.18);
        stone(2.9, -.44, .30, true, .18);
        stone(3.8, 0, .37); stone(4.8, 0, .36, false, -.23);
        stone(5.8, 0, .35);
        stone(6.64, -.54, .34, false, .16);
        stone(6.64, .54, .34, false, .16);
        stone(7.48, 0, .38); stone(8.48, 0, .36, false, -.25);
        stone(9.48, 0, .39);
      }, 2.16, .29, 2.38),

      // A straight skip retains the current spin. A diagonal changes it.
      // The middle landing moves, so the two ladders have distinct exits.
      crossing('Cairns', 54, 'Skip or reverse', ({ stride, zigzag }) => {
        stride(0, .41); zigzag(5, 53, .33);
        stride(17, .37, .19); stride(0, .36);
        zigzag(6, 54, .32); stride(0, .37);
        zigzag(2, 36, .365); stride(0, .39);
      }, 2.13, .28, 2.25),

      // Skips around the cloud banks bookend a moving approach and two forks.
      crossing('Tailwind', 71, 'Pick your turn', ({ stride, fork, zigzag }) => {
        stride(0, .41); zigzag(4, 52, .335);
        stride(0, .35); fork(1, 1.79, .29, .15);
        stride(0, .37); zigzag(2, 29, .36);
        stride(0, .35, -.21); stride(0, .35);
        fork(-1, 1.79, .29, -.15);
        stride(0, .36); zigzag(4, 53, .335); stride(0, .39);
      }, 1.97, .31, 2.12),
    ],
    [
      // The first two rails carry the player toward the next landing.
      // The third carries them away, with a wide catch after it.
      crossing('Rink', 42, 'Follow the ice rail', ({ stride, rail }) => {
        stride(0, .43); rail(.40); stride(21, .39);
        rail(-.42); stride(-22, .38);
        rail(.41); stride(-9, .39);
        stride(0, .38); rail(-.43); stride(10, .40);
      }, 2.22, .31),

      // Both lanes lead to the same island. The short lane slides
      // inward, first from one side of the island, then the other.
      crossing('Floes', 60, 'Gold slides inward', ({ stride, fork, rail }) => {
        stride(0, .42); rail(-.38); stride(-10, .37);
        fork(1, 1.74, .30).slide = .39;
        stride(0, .36); rail(.43); stride(23, .35);
        fork(-1, 1.74, .30).slide = -.39;
        stride(0, .35); rail(-.42); stride(-14, .39);
      }, 1.95, .31),

      // Choose a rail that moves across the next swing, or take the
      // stationary detour. A late reversal decides which rung to aim at.
      crossing('Icefall', 76, 'Slide, then skip', ({ stride, rail, fork, zigzag }) => {
        stride(0, .40); rail(.44); stride(22, .35);
        rail(-.43, -10); stride(0, .355);
        fork(-1, 1.78, .29).slide = -.44;
        stride(0, .36); zigzag(4, 53, .34);
        stride(0, .37); rail(-.45); stride(-16, .34);
        fork(1, 1.78, .29).slide = .44;
        stride(0, .35); rail(.42); rail(-.42, 9); stride(0, .39);
      }, 1.87, .32),
    ],
  ];
}
