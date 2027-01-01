// Extra crossings, grouped by the original four regions. All choices use
// the same forward reach test as the campaign. No special input or scoring.
export function buildEarlyExtras(crossing) {
  return [
    [
      // A gentle S with one visible decision and a generous landing after it.
      crossing('Shoal', 36, 'Aim for the lit rim', ({ stride, fork }) => {
        stride(0, .49); stride(-24, .425); stride(24, .43);
        stride(0, .42); fork(1, 1.72, .315);
        stride(0, .42); stride(-14, .445);
      }, 2.85, .38),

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
      }, 2.72, .42),

      // Each bank breaks once. Cross through the middle or stay on the open side.
      crossing('Estuary', 91, 'Cross between banks', ({ stone }) => {
        stone(1, 0, .43);
        for (const x of [1.52, 3.56, 4.58, 5.60, 6.62]) stone(x, -.78, .345);
        for (const x of [1.52, 2.54, 3.56, 4.58, 6.62]) stone(x, .78, .345);
        stone(2.03, 0, .29, true); stone(3.05, 0, .30, true);
        stone(5.09, 0, .30, true); stone(6.11, 0, .29, true);
        stone(7.13, 0, .38);
        stone(8.13, -.23, .36); stone(9.13, 0, .41);
        // Leave one bank early or thread the last gap on the other.
        for (const x of [9.65, 10.67, 11.69]) stone(x, .87, .37);
        for (const x of [10.67, 11.69, 12.71, 13.73]) stone(x, -.80, .36);
        // The direct cut now crosses the seam twice. The high bank
        // avoids the quick return but costs another hop.
        stone(10.16, .08, .31, true).turn = -1;
        stone(11.18, .30, .30, true);
        stone(12.20, -.24, .31, true).turn = -1;
        stone(13.22, .20, .34);
        stone(14.24, 0, .41);
      }, 2.51, .43),
    ],
    [
      // Isolate the ride on the planted foot before a pair moves together.
      crossing('Bobbing', 43, 'Ride the moving pin', ({ stride }) => {
        stride(0, .45); stride(25, .39, .22); stride(-31, .40);
        stride(20, .37, -.24); stride(-20, .38);
        stride(0, .37, .22); stride(0, .36, .22);
        stride(0, .37, -.18); stride(0, .42);
      }, 2.38, .39, 2.22),

      // Mirror the phrase. Two fast reversals feed a moving one-hop
      // shortcut or a broad two-hop shoulder, then both voices reunite.
      crossing('Duet', 106, 'Answer the moving pairs', ({ stone }) => {
        stone(1, 0, .42);
        let x = 1;
        for (const side of [1, -1]) {
          stone(x+.74, side*.67, .36).turn = side;
          stone(x+1.48, 0, .34).turn = -side;
          x += 1.48;
          stone(x+.34, -side*.93, .37).turn = -side;
          stone(x+1.10, -side*.93, .36).turn = -side;
          stone(x+.87, side*.49, .29, true, side*.15).turn = side;
          x += 1.74;
          stone(x, 0, .345).turn = -side;
        }

        // Both voices play at once. Either pair keeps the short line,
        // but the second voice turns back sooner on the way out.
        for (const side of [1, -1]) {
          const voice = stone(x+.8, side*.60, .355);
          voice.turn = side;
          voice.tempo = side === 1 ? 1.49 : 2.08;
          stone(x+1.8, side*.60, .34, false, side*.09).turn = side;
        }
        x += 2.6;
        stone(x, 0, .36);
        for (const side of [1, -1]) {
          stone(x+.74, side*.67, .34).turn = side;
          stone(x+1.48, 0, .34).turn = -side;
          x += 1.48;
        }

        // Link both moving beats in one swing sequence, or take the
        // three solid pads. Finish with the opening pair in reverse.
        for (const dx of [.4, 1.4, 2.4]) stone(x+dx, .91, .35);
        stone(x+.9, -.44, .29, true, -.14).turn = -1;
        const echo = stone(x+1.9, -.44, .29, true, .14);
        echo.turn = -1;
        echo.crumble = true;
        x += 2.8;
        stone(x, 0, .35);
        stone(x+.76, -.65, .34).turn = -1;
        stone(x+1.52, 0, .39);
      }, 2.02, .31, 1.86),

      // Gold carries the pin back and forth while the outer shoulders stay put.
      crossing('Tugboat', 66, 'Cracked gold lasts one pass', ({ stride, fork, zigzag }) => {
        stride(0, .43); fork(1, 1.76, .30, .17, 1).crumble = true;
        stride(0, .37); zigzag(2, 42, .355);
        stride(0, .36, -.17); stride(0, .385);
        fork(-1, 1.72, .29, -.17, 1).crumble = true;
        stride(0, .37); zigzag(2, 45, .35); stride(0, .40);
      }, 2.04, .29, 2.08),
    ],
    [
      // Both banks bob. The larger outside stones move in unison while
      // the two gold targets travel in opposite directions.
      crossing('Eddy', 103, 'Cross between currents', ({ stone }) => {
        stone(1, 0, .43);
        stone(1.4, .91, .35, false, .10);
        stone(2.4, .91, .35, false, .10);
        stone(3.4, .91, .35, false, .10);
        stone(1.9, -.44, .30, true, -.18);
        stone(2.9, -.44, .30, true, .18);
        stone(3.8, 0, .37); stone(4.8, 0, .36, false, -.23);
        stone(5.8, 0, .35);
        stone(6.64, -.54, .34, false, .16).turn = -1;
        stone(6.64, .54, .34, false, .16);
        stone(7.48, 0, .38); stone(8.48, 0, .36, false, -.25);
        stone(9.48, 0, .39);

        // The near bank runs out. Cut into the moving seam now or
        // follow the longer bank around and rejoin at the far end.
        for (const x of [10, 11, 12, 13]) stone(x, -.85, .35, false, .12).turn = -1;
        for (const x of [10, 11]) stone(x, .85, .36, false, -.12);
        stone(10.5, 0, .30, true, .14);
        stone(11.5, 0, .30, true, -.14).turn = -1;
        stone(12.5, 0, .345, false, .13);
        stone(13.5, 0, .36).tempo = 2.09;

        // The current reverses into a fast eddy and opens out again.
        stone(14.23, .68, .35, false, .13);
        const bend = stone(14.96, 0, .34);
        bend.turn = -1;
        bend.tempo = 1.47;
        stone(15.69, .68, .33, false, -.13);
        stone(16.42, 0, .35);
        stone(17.42, 0, .39);
      }, 2.07, .32, 2.38),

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
      // The first two rails pull away from the following turn.
      // Read the rail before snapping back across the centre.
      crossing('Rink', 60, 'Follow the ice rail', ({ stride, rail, fork }) => {
        stride(0, .43); rail(.40, 20); stride(-12, .39);
        rail(-.42, -23); stride(14, .38);
        rail(.41, 23); stride(-19, .39);
        stride(16, .38); rail(-.43, -24); stride(14, .40);
        // First crack: a fixed gold pad with just one broad exit.
        stride(0, .39);
        fork(1, 1.8, .335).crumble = true;
        rail(.38, 12); stride(-18, .39);
      }, 2.07, .32),

      // Both lanes lead to the same island. The short lane slides
      // inward, first from one side of the island, then the other.
      crossing('Floes', 78, 'Gold slides inward', ({ stride, fork, rail, zigzag }) => {
        stride(0, .42); rail(-.38, 12); stride(8, .37);
        fork(1, 1.74, .30).slide = .39;
        stride(0, .36); rail(.43, 28); stride(-15, .35);
        // The second sliding skip also breaks. Recover on fixed ice.
        const thin = fork(-1, 1.74, .30);
        thin.slide = -.39;
        thin.crumble = true;
        stride(0, .36); zigzag(2, 39, .345);
        rail(.40, 15); stride(-21, .37);
        stride(0, .35); rail(-.42, -21); stride(18, .39);
      }, 1.95, .31),

      // Choose a rail that moves across the next swing, or take the
      // stationary detour. A late reversal decides which rung to aim at.
      crossing('Icefall', 76, 'Slide, then skip', ({ stride, rail, fork, zigzag }) => {
        stride(0, .40); rail(.44, 18); stride(-14, .35);
        rail(-.43, -10); stride(0, .355);
        fork(-1, 1.78, .29).slide = -.44;
        stride(0, .36); zigzag(4, 53, .34);
        stride(0, .37); rail(-.45, 20); stride(-12, .34);
        const ledge = fork(1, 1.78, .29);
        ledge.slide = .44;
        ledge.crumble = true;
        stride(0, .35); rail(.42, 23); rail(-.42, -17); stride(23, .39);
      }, 1.87, .32),
    ],
  ];
}
